import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const MAX_PENDING_MUTATIONS = 500;

export class ClinicalOfflineUnavailableError extends Error {
  constructor() {
    super("Sincronização offline de notas clínicas ainda não está disponível neste dispositivo");
    this.name = "ClinicalOfflineUnavailableError";
  }
}

export function isClinicalMutation(endpoint: string): boolean {
  return /^\/api\/notes(?:\/|$)/.test(endpoint);
}

export interface MutationRequest {
  id: string;
  endpoint: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  data?: Record<string, unknown>;
  params?: Record<string, string | number | boolean>;
  timestamp: number;
  attempts: number;
}

export interface SyncConflict {
  id: string;
  mutation: MutationRequest;
  serverData: Record<string, unknown>;
  localData: Record<string, unknown>;
}

interface SyncState {
  queue: MutationRequest[];
  isSyncing: boolean;
  conflict: SyncConflict | null;
  addMutation: (
    mutation: Omit<MutationRequest, "id" | "timestamp" | "attempts"> & { id?: string },
  ) => string;
  removeMutation: (id: string) => void;
  setSyncing: (isSyncing: boolean) => void;
  setConflict: (conflict: SyncConflict | null) => void;
  clearQueue: () => void;
  resolveConflict: (resolution: "local" | "server" | "both") => void;
}

const generateUUID = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      queue: [],
      isSyncing: false,
      conflict: null,

      addMutation: (mutation) => {
        if (isClinicalMutation(mutation.endpoint)) {
          throw new ClinicalOfflineUnavailableError();
        }
        const id = mutation.id || generateUUID();
        const newMutation: MutationRequest = {
          ...mutation,
          id,
          timestamp: Date.now(),
          attempts: 0,
        };

        set((state) => {
          // Idempotency is client-side as well: retries must not create a
          // second pending operation for the same operation id.
          if (state.queue.some((item) => item.id === id)) return state;
          const queue = [...state.queue, newMutation];
          return { queue: queue.slice(-MAX_PENDING_MUTATIONS) };
        });

        return id;
      },

      removeMutation: (id) => {
        set((state) => ({
          queue: state.queue.filter((m) => m.id !== id),
        }));
      },

      setSyncing: (isSyncing) => set({ isSyncing }),
      setConflict: (conflict) => set({ conflict }),
      clearQueue: () => set({ queue: [] }),

      resolveConflict: (resolution) => {
        const conflict = get().conflict;
        if (!conflict) return;

        if (resolution === "server") {
          // Discard local mutation
          get().removeMutation(conflict.mutation.id);
        } else if (resolution === "local" || resolution === "both") {
          // For 'local', we keep it to retry. The actual merge logic would be handled by the sync process.
          // For 'both', same. This just clears the modal so sync can resume/retry.
        }

        set({ conflict: null });
      },
    }),
    {
      name: "sync-storage",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
