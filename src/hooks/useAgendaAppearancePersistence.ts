/**
 * useAgendaAppearancePersistence
 *
 * Wraps `useAgendaAppearance` and adds cloud persistence via
 * GET/PUT /api/v1/user/agenda-appearance (Cloudflare Workers + Neon PostgreSQL).
 *
 * Features:
 * - Loads appearance profile from server on mount (TanStack Query 5)
 * - Merges server data with local state (server wins)
 * - Removes legacy localStorage keys after first successful sync
 * - Debounces writes to server (800ms) to avoid excessive requests during slider adjustments
 * - Optimistic update: updates local state before server response
 * - Rollback on failure + error toast via sonner
 * - Falls back to localStorage when server is unavailable
 *
 * Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { debounce } from "lodash-es";
import { toast } from "sonner";
import {
  useAgendaAppearance,
  type AgendaView,
  type UseAgendaAppearanceResult,
  type AgendaViewAppearance,
} from "@/hooks/useAgendaAppearance";
import type { AgendaDisplayOptions } from "@/types/agenda";
import { request } from "@/api/v2/base";

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgendaAppearanceState {
  global: AgendaViewAppearance;
  day?: Partial<AgendaViewAppearance>;
  week?: Partial<AgendaViewAppearance>;
  month?: Partial<AgendaViewAppearance>;
  display?: Partial<AgendaDisplayOptions>;
}

interface GetAppearanceResponse {
  data: AgendaAppearanceState | null;
}

interface PutAppearanceResponse {
  data: { updatedAt: string };
}

export interface UseAgendaAppearancePersistenceResult extends UseAgendaAppearanceResult {
  isSyncing: boolean;
  isOffline: boolean;
  lastSyncedAt: Date | null;
  syncError: Error | null;
  save: () => Promise<void>;
}

export interface AgendaAppearancePersistenceOptions {
  autoSave?: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────

export const AGENDA_APPEARANCE_QUERY_KEY = ["agenda-appearance"] as const;

const LEGACY_KEYS_TO_REMOVE = [
  "agenda_card_size",
  "agenda_card_height_multiplier",
  "agenda_card_font_scale",
  "agenda_card_opacity",
] as const;

const DEBOUNCE_MS = 800;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Merges server profile with local state, server wins.
 *
 * For every field present in serverProfile, the server value takes priority.
 * Local-only fields (not present in server) are preserved.
 *
 * Requirements 3.3 — server data takes priority over local state.
 */
export function mergeAppearanceState(
  serverProfile: AgendaAppearanceState,
  localState: AgendaAppearanceState,
): AgendaAppearanceState {
  const safeServer = serverProfile || { global: {} as any };
  const safeLocal = localState || { global: {} as any };

  return {
    global: { ...safeLocal.global, ...safeServer.global },
    day: safeServer.day !== undefined ? { ...safeLocal.day, ...safeServer.day } : safeLocal.day,
    week:
      safeServer.week !== undefined ? { ...safeLocal.week, ...safeServer.week } : safeLocal.week,
    month:
      safeServer.month !== undefined
        ? { ...safeLocal.month, ...safeServer.month }
        : safeLocal.month,
    display:
      safeServer.display !== undefined
        ? { ...safeLocal.display, ...safeServer.display }
        : safeLocal.display,
  };
}

function removeLegacyKeys(): void {
  if (typeof window === "undefined") return;
  for (const key of LEGACY_KEYS_TO_REMOVE) {
    localStorage.removeItem(key);
  }
}

/**
 * Writes state directly to localStorage and dispatches a storage event
 * so that useAgendaAppearance (which listens to storage events) picks it up.
 */
function applyStateViaStorage(state: AgendaAppearanceState): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(state);
  localStorage.setItem("agenda_appearance_v2", serialized);
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "agenda_appearance_v2",
      newValue: serialized,
    }),
  );
}

// ─── API functions ────────────────────────────────────────────────────────────

async function fetchAppearance(): Promise<AgendaAppearanceState | null> {
  const res = await request<GetAppearanceResponse>("/api/v1/user/agenda-appearance");
  return res.data;
}

async function putAppearance(state: AgendaAppearanceState): Promise<PutAppearanceResponse> {
  return request<PutAppearanceResponse>("/api/v1/user/agenda-appearance", {
    method: "PUT",
    body: JSON.stringify(state),
  });
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Hook signature: `useAgendaAppearancePersistence(view: AgendaView = "day")`
 *
 * Extends `useAgendaAppearance` with cloud persistence.
 */
export function useAgendaAppearancePersistence(
  view: AgendaView = "day",
  { autoSave = true }: AgendaAppearancePersistenceOptions = {},
): UseAgendaAppearancePersistenceResult {
  const queryClient = useQueryClient();
  const baseHook = useAgendaAppearance(view);

  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<Error | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const legacyRemovedRef = useRef(false);

  // Keep a ref to the latest raw state so the debounced save always uses fresh data
  const rawRef = useRef<AgendaAppearanceState>(baseHook.raw);
  useEffect(() => {
    rawRef.current = baseHook.raw;
  }, [baseHook.raw]);

  // ─── GET on mount ──────────────────────────────────────────────────────────
  const {
    data: serverData,
    isLoading: isQueryLoading,
    isError: isQueryError,
  } = useQuery({
    queryKey: AGENDA_APPEARANCE_QUERY_KEY,
    queryFn: fetchAppearance,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
    staleTime: 5 * 60 * 1000,
  });

  // When server data arrives, merge with local state (server wins)
  useEffect(() => {
    if (serverData === undefined) return; // still loading

    if (serverData === null) {
      // New user — no server data yet; mark as online
      setIsOffline(false);
      setLastSyncedAt(new Date());
      // Remove legacy keys even for new users (first sync)
      if (!legacyRemovedRef.current) {
        removeLegacyKeys();
        legacyRemovedRef.current = true;
      }
      return;
    }

    // Merge server data into local state (server wins)
    const localRaw = rawRef.current;
    const merged = mergeAppearanceState(serverData, localRaw);

    // Apply merged state via localStorage + storage event
    // This triggers useAgendaAppearance's storage listener to re-read state
    applyStateViaStorage(merged);

    setIsOffline(false);
    setLastSyncedAt(new Date());

    // Remove legacy keys after first successful sync
    if (!legacyRemovedRef.current) {
      removeLegacyKeys();
      legacyRemovedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverData]);

  // Handle query error (server unavailable → offline mode)
  useEffect(() => {
    if (isQueryError) {
      setIsOffline(true);
    }
  }, [isQueryError]);

  // ─── PUT mutation with optimistic update ──────────────────────────────────
  const mutation = useMutation({
    mutationFn: putAppearance,
    onMutate: async (newState: AgendaAppearanceState) => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: AGENDA_APPEARANCE_QUERY_KEY });

      // Snapshot previous server state for rollback
      const previousState = queryClient.getQueryData<AgendaAppearanceState | null>(
        AGENDA_APPEARANCE_QUERY_KEY,
      );

      // Optimistically update the query cache
      queryClient.setQueryData(AGENDA_APPEARANCE_QUERY_KEY, newState);

      return { previousState };
    },
    onError: (err, _newState, context) => {
      // Rollback: restore previous server state in cache
      if (context?.previousState !== undefined) {
        queryClient.setQueryData(AGENDA_APPEARANCE_QUERY_KEY, context.previousState);

        // Restore localStorage to previous state so the UI reverts
        if (autoSave && context.previousState) {
          applyStateViaStorage(context.previousState);
        }
      }

      const error = err instanceof Error ? err : new Error(String(err));
      setSyncError(error);

      toast.error("Não foi possível salvar as configurações. Tente novamente.");
    },
    onSuccess: (data) => {
      setSyncError(null);
      setLastSyncedAt(new Date(data.data.updatedAt));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: AGENDA_APPEARANCE_QUERY_KEY });
    },
  });

  // ─── Debounced save ────────────────────────────────────────────────────────
  // Uses rawRef so it always captures the latest state at fire time
  const debouncedSave = useMemo(
    () =>
      debounce(() => {
        mutation.mutate(rawRef.current);
      }, DEBOUNCE_MS),
    // mutation.mutate is stable; rawRef is a ref (stable)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      debouncedSave.cancel();
    };
  }, [debouncedSave]);

  // ─── Wrapped setters ──────────────────────────────────────────────────────
  // Each setter calls the base hook setter and then schedules a debounced save.

  const setCardSize = useCallback(
    (cardSize: Parameters<UseAgendaAppearanceResult["setCardSize"]>[0]) => {
      baseHook.setCardSize(cardSize);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setHeightScale = useCallback(
    (scale: number) => {
      baseHook.setHeightScale(scale);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setFontScale = useCallback(
    (scale: number) => {
      baseHook.setFontScale(scale);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setOpacity = useCallback(
    (value: number) => {
      baseHook.setOpacity(value);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setTimeFontScale = useCallback(
    (scale: number) => {
      baseHook.setTimeFontScale?.(scale);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setTypeFontScale = useCallback(
    (scale: number) => {
      baseHook.setTypeFontScale?.(scale);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setPaddingScale = useCallback(
    (scale: number) => {
      baseHook.setPaddingScale?.(scale);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setColorTheme = useCallback(
    (theme: any) => {
      baseHook.setColorTheme?.(theme);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setBorderRadius = useCallback(
    (radius: any) => {
      baseHook.setBorderRadius?.(radius);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setBorderStyle = useCallback(
    (style: any) => {
      baseHook.setBorderStyle?.(style);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const setFontWeight = useCallback(
    (weight: AgendaViewAppearance["fontWeight"]) => {
      baseHook.setFontWeight(weight);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const replaceState = useCallback(
    (newState: AgendaAppearanceState) => {
      baseHook.replaceState(newState);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const save = useCallback(async () => {
    debouncedSave.cancel();
    await mutation.mutateAsync(rawRef.current);
  }, [debouncedSave, mutation]);

  const setAll = useCallback(
    (next: Partial<AgendaViewAppearance>) => {
      baseHook.setAll(next);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const applyToAllViews = useCallback(
    (values: Partial<AgendaViewAppearance>) => {
      baseHook.applyToAllViews(values);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const resetView = useCallback(() => {
    baseHook.resetView();
    if (autoSave) debouncedSave();
  }, [autoSave, baseHook, debouncedSave]);

  const resetAll = useCallback(() => {
    baseHook.resetAll();
    if (autoSave) debouncedSave();
  }, [autoSave, baseHook, debouncedSave]);

  const setDisplay = useCallback(
    (patch: Parameters<UseAgendaAppearanceResult["setDisplay"]>[0]) => {
      baseHook.setDisplay(patch);
      if (autoSave) debouncedSave();
    },
    [autoSave, baseHook, debouncedSave],
  );

  const isSyncing = isQueryLoading || mutation.isPending;

  return {
    // Spread base hook values
    view: baseHook.view,
    appearance: baseHook.appearance,
    fontPercentage: baseHook.fontPercentage,
    slotHeightPx: baseHook.slotHeightPx,
    cssVariables: baseHook.cssVariables,
    hasOverrideForView: baseHook.hasOverrideForView,
    raw: baseHook.raw,

    // Wrapped setters (trigger debounced save)
    setCardSize,
    setHeightScale,
    setFontScale,
    setOpacity,
    setTimeFontScale,
    setTypeFontScale,
    setPaddingScale,
    setColorTheme,
    setBorderRadius,
    setBorderStyle,
    setFontWeight,
    replaceState,
    save,
    setAll,
    applyToAllViews,
    resetView,
    resetAll,
    display: baseHook.display,
    setDisplay,

    // Persistence state
    isSyncing,
    isOffline,
    lastSyncedAt,
    syncError,
  };
}
