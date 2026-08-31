/**
 * Offline Sync Service - Migrated to Neon/Cloudflare
 */

import { getDB, type FisioFlowDB } from "@/hooks/useOfflineStorage";
// Imports diretos dos arquivos (não do barrel @/api/v2, cujo `export *` de 39
// módulos derrota o tree-shaking e arrastava ~93 KB para o entry eager via
// OfflineBanner → offlineSync).
import { appointmentsApi } from "@/api/v2/appointments";
import { exercisesApi } from "@/api/v2/exercises";
import { patientsApi } from "@/api/v2/patients";
import { evolutionApi, goalsApi, sessionsApi } from "@/api/v2/clinical";
import { toast } from "sonner";
import type { IDBPDatabase } from "idb";
import { fisioLogger as logger } from "@/lib/errors/logger";

let _loggedOfflineSyncStart = false;
let _loggedOfflineSyncComplete = false;

// const db = getDb(); // Moved inside functions

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

// Type for payloads that include an id property
interface PayloadWithId {
  id: string | number;
  [key: string]: unknown;
}

export interface SyncConfig {
  /** Milliseconds between sync attempts when online (default: 60000 = 1 minute) */
  syncInterval?: number;
  /** Milliseconds between retry attempts for failed actions (default: 300000 = 5 minutes) */
  retryInterval?: number;
  /** Maximum concurrent sync operations (default: 5) */
  maxConcurrent?: number;
  /** Master switch for sync (default: true) */
  enabled?: boolean;
  /** Maximum number of retry attempts per action (default: 3) */
  maxRetries?: number;
  /** Whether to show toast notifications (default: true) */
  showNotifications?: boolean;
}

export interface QueuedAction {
  /** Unique action identifier */
  id: string;
  /** Action type (e.g., 'CREATE_SESSION_METRICS') */
  action: string;
  /** Action payload */
  payload: unknown;
  /** Creation timestamp */
  timestamp: number;
  /** Flag numérica de sincronização (0 = pendente, 1 = sincronizado).
   *  NÃO usar boolean: chaves booleanas são inválidas no IndexedDB e o índice
   *  `by-synced` quebra (`getAll(false)` lança DataError → a fila nunca drena). */
  synced: number;
  /** Current retry count */
  retryCount: number;
  /** Quando 409 do servidor — aguarda resolução manual do usuário */
  conflictedAt?: number;
  /** Última mensagem de erro (para diagnóstico do conflito) */
  lastError?: string;
  /** URL para requisição direta (opcional, para Background Sync genérico no SW) */
  url?: string;
  /** Método HTTP (opcional) */
  method?: string;
}

export interface SyncStats {
  /** Total actions in storage */
  totalActions: number;
  /** Actions pending sync */
  pendingActions: number;
  /** Successfully synced actions */
  syncedActions: number;
  /** Actions that failed after max retries */
  failedActions: number;
  /** Ações com conflito 409 aguardando resolução manual */
  conflictedActions: number;
  /** Last sync timestamp */
  lastSyncTime?: number;
  /** Whether last sync was successful */
  lastSyncSuccess?: boolean;
}

export type SyncEventType =
  | "sync_start"
  | "sync_complete"
  | "sync_error"
  | "sync_conflict"
  | "action_success"
  | "action_failure";

export interface SyncEvent {
  /** Event type */
  type: SyncEventType;
  /** Event timestamp */
  timestamp: number;
  /** Event data */
  data?: {
    actionId?: string;
    actionType?: string;
    error?: Error;
    stats?: SyncStats;
  };
}

export type SyncEventListener = (event: SyncEvent) => void;

// ============================================================================
// CONSTANTS
// ============================================================================

/** Default sync interval: 1 minute */
const DEFAULT_SYNC_INTERVAL = 60000;

/** Default retry interval: 5 minutes */
const DEFAULT_RETRY_INTERVAL = 300000;

/** Default max concurrent operations */
const DEFAULT_MAX_CONCURRENT = 5;

/** Default max retry attempts */
const DEFAULT_MAX_RETRIES = 3;

/** Minimum sync interval: 10 seconds */
const MIN_SYNC_INTERVAL = 10000;

/** Maximum sync interval: 10 minutes */
const MAX_SYNC_INTERVAL = 600000;

/** Action type constants */
export const ACTION_TYPES = {
  CREATE_SESSION_METRICS: "CREATE_SESSION_METRICS",
  UPDATE_GOAL: "UPDATE_GOAL",
  CREATE_EVOLUTION: "CREATE_EVOLUTION",
  AUTOSAVE_EVOLUTION: "AUTOSAVE_EVOLUTION",
  UPDATE_RISK_SCORE: "UPDATE_RISK_SCORE",
  UPDATE_PATIENT: "UPDATE_PATIENT",
  CREATE_APPOINTMENT: "CREATE_APPOINTMENT",
  UPDATE_APPOINTMENT: "UPDATE_APPOINTMENT",
  DELETE_APPOINTMENT: "DELETE_APPOINTMENT",
  API_REQUEST: "API_REQUEST",
} as const;

// ============================================================================
// SERVICE CLASS
// ============================================================================

class OfflineSyncService {
  private config: SyncConfig;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private isSyncing = false;
  private listeners: Set<SyncEventListener> = new Set();
  private swRegistration: ServiceWorkerRegistration | null = null;
  private lastSyncStats: SyncStats | null = null;

  constructor(config: SyncConfig = {}) {
    this.config = {
      syncInterval: DEFAULT_SYNC_INTERVAL,
      retryInterval: DEFAULT_RETRY_INTERVAL,
      maxConcurrent: DEFAULT_MAX_CONCURRENT,
      maxRetries: DEFAULT_MAX_RETRIES,
      enabled: true,
      showNotifications: true,
      ...config,
    };

    this.init();
  }

  // ========================================================================
  // INITIALIZATION
  // ========================================================================

  private async init(): Promise<void> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      this.startPeriodicSync();
      return;
    }

    try {
      // Register for background sync if supported
      this.swRegistration = await navigator.serviceWorker.ready;

      // Listen for sync completion messages from SW
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data.type === "SYNC_COMPLETE") {
          this.emit({
            type: "sync_complete",
            timestamp: Date.now(),
            data: event.data.stats,
          });
          this.notifyListeners();
        }
      });

      // Listen for sync error messages from SW
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data.type === "SYNC_ERROR") {
          this.emit({
            type: "sync_error",
            timestamp: Date.now(),
            data: { error: event.data.error },
          });
        }
      });

      // Start periodic sync as fallback
      this.startPeriodicSync();

      // Listen for online events to trigger immediate sync
      window.addEventListener("online", () => {
        if (this.config.enabled) {
          this.syncNow();
        }
      });

      this.emit({ type: "sync_start", timestamp: Date.now() });
    } catch (error) {
      logger.warn("Background sync not available, using polling fallback", error, "offlineSync");
      this.startPeriodicSync();
    }
  }

  // ========================================================================
  // QUEUE METHODS
  // ========================================================================

  /**
   * Enqueues an action for offline synchronization
   */
  public async enqueueAction(
    actionType: string,
    payload: unknown,
    options: { url?: string; method?: string } = {},
  ): Promise<string> {
    const db = await getDB();
    const id = crypto.randomUUID();

    const action: QueuedAction = {
      id,
      action: actionType,
      payload,
      timestamp: Date.now(),
      synced: 0,
      retryCount: 0,
      url: options.url,
      method: options.method,
    };

    await db.add("offline_actions", action);

    logger.info(`Action ${actionType} enqueued for sync`, { id }, "offlineSync");
    this.notifyListeners();

    // Tenta registrar Background Sync para que o browser tente enviar
    // mesmo se o usuário fechar a aba/app.
    void this.registerBackgroundSync();

    return id;
  }

  // ========================================================================
  // SYNC METHODS
  // ========================================================================

  /**
   * Starts periodic sync interval
   */
  private startPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    const interval = Math.max(
      MIN_SYNC_INTERVAL,
      Math.min(MAX_SYNC_INTERVAL, this.config.syncInterval!),
    );

    this.syncTimer = setInterval(() => {
      if (this.config.enabled && navigator.onLine && !this.isSyncing) {
        this.syncNow().catch((err) => logger.error("Periodic sync failed", err, "offlineSync"));
      }
    }, interval);
  }

  /**
   * Registers a background sync with the Service Worker
   */
  private async registerBackgroundSync(): Promise<boolean> {
    if (!this.swRegistration || !("sync" in this.swRegistration)) {
      return false;
    }

    try {
      // Service Worker Background Sync API is experimental
      const swReg = this.swRegistration as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      };
      if (swReg.sync) {
        await swReg.sync.register("fisioflow-sync");
      }
      return true;
    } catch (error) {
      logger.warn("Background sync registration failed", error, "offlineSync");
      return false;
    }
  }

  /**
   * Triggers immediate synchronization
   * @returns Sync statistics
   */
  public async syncNow(): Promise<SyncStats> {
    if (this.isSyncing || !navigator.onLine) {
      return this.getStats();
    }

    this.isSyncing = true;
    this.emit({ type: "sync_start", timestamp: Date.now() });

    try {
      const db = await getDB();
      const tx = db.transaction("offline_actions", "readonly");
      const index = tx.store.index("by-synced");
      const pendingActions = await index.getAll(0);

      if (pendingActions.length === 0) {
        this.lastSyncStats = await this.getStats();
        return this.lastSyncStats;
      }

      // Filter actions that haven't exceeded max retries E que não estão
      // marcadas como conflito (essas exigem resolução manual)
      const validActions = pendingActions.filter(
        (a) => a.retryCount < (this.config.maxRetries || DEFAULT_MAX_RETRIES) && !a.conflictedAt,
      );

      if (validActions.length === 0) {
        this.lastSyncStats = await this.getStats();
        return this.lastSyncStats;
      }

      // Process actions in batches
      const batchSize = this.config.maxConcurrent || DEFAULT_MAX_CONCURRENT;
      const results = { successful: 0, failed: 0 };

      for (let i = 0; i < validActions.length; i += batchSize) {
        const batch = validActions.slice(i, i + batchSize);
        const batchResults = await Promise.allSettled(
          batch.map((action) => this.processAction(action, db)),
        );

        batchResults.forEach((result) => {
          if (result.status === "fulfilled") {
            results.successful++;
          } else {
            results.failed++;
          }
        });
      }

      this.lastSyncStats = await this.getStats();

      // Show notifications if enabled
      if (this.config.showNotifications) {
        if (results.successful > 0) {
          toast.success(`${results.successful} ações sincronizadas`);
        }
        if (results.failed > 0) {
          toast.warning(`${results.failed} ações falharam`, {
            description: "Elas serão tentadas novamente.",
          });
        }
      }

      this.emit({
        type: "sync_complete",
        timestamp: Date.now(),
        data: { stats: this.lastSyncStats },
      });
      this.notifyListeners();

      return this.lastSyncStats;
    } catch (error) {
      logger.error("Sync error", error, "offlineSync");
      this.emit({
        type: "sync_error",
        timestamp: Date.now(),
        data: { error: error as Error },
      });
      return this.getStats();
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Processes a single offline action
   * @param action - Action to process
   * @param db - Database instance
   */
  private async processAction(action: QueuedAction, db: IDBPDatabase<FisioFlowDB>): Promise<void> {
    try {
      // Execute the action
      await this.executeAction(action);

      // Remove from queue
      await db.delete("offline_actions", action.id);

      this.emit({
        type: "action_success",
        timestamp: Date.now(),
        data: { actionId: action.id, actionType: action.action },
      });
    } catch (error) {
      const status = (error as { status?: number })?.status ?? 0;
      const isConflict = status === 409;
      const isTerminalError = status >= 400 && status < 500 && !isConflict;

      // Increment retry count or handle as terminal
      const maxRetries = this.config.maxRetries || DEFAULT_MAX_RETRIES;
      const updatedAction = {
        ...action,
        retryCount: action.retryCount + 1,
      };

      if (isConflict) {
        // 409: o servidor tem versão mais nova. Marca como conflito,
        // NÃO remove — aguarda resolução manual via UI.
        const conflictedAction: QueuedAction = {
          ...action,
          conflictedAt: Date.now(),
          lastError: (error as Error)?.message?.slice(0, 240) ?? "conflict",
        };
        await db.put("offline_actions", conflictedAction);
        logger.warn(
          `Conflict (409) for action ${action.id} — awaiting manual resolution.`,
          { action: action.action },
          "offlineSync",
        );
        this.emit({
          type: "sync_conflict",
          timestamp: Date.now(),
          data: {
            actionId: action.id,
            actionType: action.action,
            error: error as Error,
          },
        });
        if (this.config.showNotifications) {
          toast.warning("Conflito de sincronização", {
            description:
              "Uma alteração offline conflita com a versão atual no servidor. Revise manualmente.",
            duration: 8000,
          });
        }
        throw error;
      }

      if (isTerminalError) {
        logger.error(
          `Terminal sync error (${status}) for action ${action.id}. Removing from queue.`,
          { action: action.action, error },
          "offlineSync",
        );
        await db.delete("offline_actions", action.id);
      } else if (updatedAction.retryCount < maxRetries) {
        logger.warn(
          `Transient sync error for action ${action.id}. Retrying (${updatedAction.retryCount}/${maxRetries}).`,
          { action: action.action, error },
          "offlineSync",
        );
        await db.put("offline_actions", updatedAction);
      } else {
        // Max retries reached - remove from queue
        logger.error(
          `Max retries reached for action ${action.id}. Removing from queue.`,
          { action: action.action, error },
          "offlineSync",
        );
        await db.delete("offline_actions", action.id);
      }

      this.emit({
        type: "action_failure",
        timestamp: Date.now(),
        data: {
          actionId: action.id,
          actionType: action.action,
          error: error as Error,
        },
      });

      throw error;
    }
  }

  /**
   * Executes an action using production API clients
   * @param action - Action to execute
   */
  private async executeAction(action: QueuedAction): Promise<void> {
    const { action: actionType, payload } = action;

    switch (actionType) {
      case ACTION_TYPES.API_REQUEST: {
        const { url, method, body } = payload as { url: string; method: string; body: string };
        const { request } = await import("@/api/v2/base");
        await request(url, {
          method,
          body,
        });
        break;
      }
      case ACTION_TYPES.CREATE_SESSION_METRICS:
        await evolutionApi.measurements.create(payload as any);
        break;
      case ACTION_TYPES.UPDATE_GOAL:
        await goalsApi.update(String((payload as PayloadWithId).id), payload as any);
        break;
      case ACTION_TYPES.CREATE_EVOLUTION:
        await evolutionApi.treatmentSessions.upsert(payload as any);
        break;
      case ACTION_TYPES.AUTOSAVE_EVOLUTION:
        await sessionsApi.autosave(payload as any);
        break;
      case ACTION_TYPES.UPDATE_RISK_SCORE:
        // Map to evolution measurements as a standardized clinical metric
        await evolutionApi.measurements.create({
          ...(payload as any),
          measurement_type: "risk_score",
        });
        break;
      case ACTION_TYPES.UPDATE_PATIENT:
        await patientsApi.update(String((payload as PayloadWithId).id), payload as any);
        break;
      case ACTION_TYPES.CREATE_APPOINTMENT:
        await appointmentsApi.create(payload as any);
        break;
      case ACTION_TYPES.UPDATE_APPOINTMENT:
        await appointmentsApi.update(String((payload as PayloadWithId).id), payload as any);
        break;
      case ACTION_TYPES.DELETE_APPOINTMENT:
        await appointmentsApi.cancel(String((payload as PayloadWithId).id));
        break;
      default:
        logger.warn("Unknown action type", { actionType }, "offlineSync");
    }
  }

  /**
   * Generic API POST request wrapper (Maintained for backward compatibility or simple direct calls)
   */
  private async apiPost(endpoint: string, payload: unknown): Promise<void> {
    const { request } = await import("@/api/v2/base");
    await request(endpoint, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  /**
   * Generic API PATCH request wrapper
   */
  private async apiPatch(endpoint: string, payload: unknown): Promise<void> {
    const { request } = await import("@/api/v2/base");
    await request(endpoint, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  }

  /**
   * Generic API DELETE request wrapper
   */
  private async apiDelete(endpoint: string): Promise<void> {
    const { request } = await import("@/api/v2/base");
    await request(endpoint, {
      method: "DELETE",
    });
  }

  // ========================================================================
  // CACHING
  // ========================================================================

  /**
   * Caches critical data for offline use
   * Fetches upcoming appointments, related patients, and common exercises
   */
  public async cacheCriticalData(): Promise<void> {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      logger.warn("[OfflineSyncService] Cannot cache data while offline", undefined, "offlineSync");
      return;
    }

    try {
      if (!_loggedOfflineSyncStart) {
        _loggedOfflineSyncStart = true;
        logger.info(
          "[OfflineSyncService] Starting critical data caching",
          undefined,
          "offlineSync",
        );
      }
      // Initialize both databases correctly
      const localDb = await getDB();

      // 1. Cache upcoming and past appointments (15 dias anteriores e 15 dias posteriores)
      // para garantir consulta e atendimento offline de todo o ciclo de sessões
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const pastHorizon = new Date(today);
      pastHorizon.setDate(pastHorizon.getDate() - 15);
      const futureHorizon = new Date(today);
      futureHorizon.setDate(futureHorizon.getDate() + 15);

      // Format as YYYY-MM-DD for date comparison
      const pastStr = pastHorizon.toISOString().split("T")[0];
      const futureStr = futureHorizon.toISOString().split("T")[0];

      let appointments: unknown[] = [];
      let apptError: Error | null = null;

      try {
        const appointmentsRes = await appointmentsApi.list({
          dateFrom: pastStr,
          dateTo: futureStr,
          limit: 1000,
        });
        appointments = appointmentsRes.data ?? [];
      } catch (error) {
        if ((error as { code?: string })?.code === "permission-denied") {
          logger.debug(
            "[OfflineSyncService] Permission denied for appointments (User might be patient/estagiario). Skipping.",
            undefined,
            "offlineSync",
          );
          appointments = [];
        } else {
          apptError = error as Error;
          logger.warn(
            "[OfflineSyncService] Error fetching appointments",
            { error: apptError.message },
            "offlineSync",
          );
          appointments = [];
        }
      }

      if (appointments && appointments.length > 0) {
        const tx = localDb.transaction(["appointments", "patients"], "readwrite");
        const apptStore = tx.objectStore("appointments");

        for (const appt of appointments) {
          await apptStore.put(appt);
          // Note: The database does not auto-join, so patients would need separate query
          // For now, we just store the appointment data
        }
        await tx.done;
        logger.debug(
          `[OfflineSyncService] Cached ${appointments.length} appointments`,
          { count: appointments.length },
          "offlineSync",
        );
      } else {
        logger.debug(
          "[OfflineSyncService] No appointments to cache for today",
          undefined,
          "offlineSync",
        );
      }

      // 2. Cache all exercises via Workers API (Neon)
      let exercises: unknown[] = [];
      try {
        const exercisesRes = await exercisesApi.list({ limit: 500 });
        exercises = exercisesRes.data ?? [];
      } catch (error) {
        logger.warn(
          "[OfflineSyncService] Error fetching exercises from Workers API",
          { error },
          "offlineSync",
        );
        exercises = [];
      }

      if (exercises && exercises.length > 0) {
        const tx = localDb.transaction("exercises", "readwrite");
        const store = tx.store;
        for (const ex of exercises) {
          await store.put(ex);
        }
        await tx.done;
        logger.debug(
          `[OfflineSyncService] Cached ${exercises.length} exercises`,
          { count: exercises.length },
          "offlineSync",
        );
      }

      // 3. Cache pacientes ativos (até 500) — necessário para que a agenda
      // e a busca de paciente funcionem offline.
      try {
        const patientsRes = await patientsApi.list({
          status: "ativo",
          limit: 500,
          minimal: true,
        });
        const patientsData = (patientsRes.data ?? []) as Array<{ id?: string }>;
        if (patientsData.length > 0) {
          const tx = localDb.transaction("patients", "readwrite");
          for (const p of patientsData) {
            if (p?.id) await tx.store.put(p as never);
          }
          await tx.done;
          logger.debug(
            `[OfflineSyncService] Cached ${patientsData.length} patients`,
            { count: patientsData.length },
            "offlineSync",
          );
        }
      } catch (error) {
        if ((error as { code?: string })?.code === "permission-denied") {
          logger.debug(
            "[OfflineSyncService] Permission denied for patients. Skipping.",
            undefined,
            "offlineSync",
          );
        } else {
          logger.warn(
            "[OfflineSyncService] Error fetching patients",
            { error: (error as Error).message },
            "offlineSync",
          );
        }
      }

      if (!_loggedOfflineSyncComplete) {
        _loggedOfflineSyncComplete = true;
        logger.debug(
          "[OfflineSyncService] Critical data caching complete",
          undefined,
          "offlineSync",
        );
      }
    } catch (error) {
      logger.error("[OfflineSyncService] Error caching critical data", error, "offlineSync");
    }
  }

  // ========================================================================
  // STATS & LISTENERS
  // ========================================================================

  /**
   * Gets current sync statistics
   * @returns Sync statistics
   */
  public async getStats(): Promise<SyncStats> {
    try {
      const db = await getDB();
      const allActions = await db.getAll("offline_actions");

      let total = 0;
      let pending = 0;
      let synced = 0;
      let failed = 0;
      let conflicted = 0;

      for (const action of allActions) {
        total++;
        if (action.synced) {
          synced++;
        } else if (action.conflictedAt) {
          conflicted++;
        } else if (action.retryCount >= (this.config.maxRetries || DEFAULT_MAX_RETRIES)) {
          failed++;
        } else {
          pending++;
        }
      }

      return {
        totalActions: total,
        pendingActions: pending,
        syncedActions: synced,
        failedActions: failed,
        conflictedActions: conflicted,
        lastSyncTime: this.lastSyncStats?.lastSyncTime,
        lastSyncSuccess: this.lastSyncStats?.lastSyncSuccess,
      };
    } catch (error) {
      logger.error("[OfflineSyncService] Error getting sync stats", error, "offlineSync");
      return {
        totalActions: 0,
        pendingActions: 0,
        syncedActions: 0,
        failedActions: 0,
        conflictedActions: 0,
        lastSyncSuccess: false,
      };
    }
  }

  /**
   * Resolução manual de conflito: descarta a ação local (servidor venceu)
   */
  public async resolveConflictKeepServer(actionId: string): Promise<void> {
    const db = await getDB();
    await db.delete("offline_actions", actionId);
    this.notifyListeners();
  }

  /**
   * Resolução manual de conflito: tenta reaplicar a ação local forçadamente
   * (limpa o flag de conflito). Use com cuidado — sobrescreverá o servidor.
   */
  public async resolveConflictKeepLocal(actionId: string): Promise<void> {
    const db = await getDB();
    const action = await db.get("offline_actions", actionId);
    if (!action) return;
    const next: QueuedAction = {
      ...action,
      conflictedAt: undefined,
      retryCount: 0,
      lastError: undefined,
    };
    await db.put("offline_actions", next);
    this.notifyListeners();
    void this.syncNow();
  }

  /**
   * Lista ações em conflito para exibir em um modal de resolução.
   */
  public async listConflicts(): Promise<QueuedAction[]> {
    const db = await getDB();
    const all = await db.getAll("offline_actions");
    return (all as any[]).filter((a) => Boolean(a.conflictedAt));
  }

  /**
   * Subscribes to sync events
   * @param callback - Event listener callback
   * @returns Unsubscribe function
   */
  public subscribe(callback: SyncEventListener): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Emits a sync event to all listeners
   * @param event - Event to emit
   */
  private emit(event: SyncEvent): void {
    this.listeners.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        logger.error("[OfflineSyncService] Listener error", error, "offlineSync");
      }
    });
  }

  /**
   * Notifies listeners with current stats
   */
  private async notifyListeners(): Promise<void> {
    const stats = await this.getStats();
    this.listeners.forEach((callback) => {
      try {
        callback({
          type: "sync_complete",
          timestamp: Date.now(),
          data: { stats },
        });
      } catch (error) {
        logger.error("[OfflineSyncService] Listener error", error, "offlineSync");
      }
    });
  }

  // ========================================================================
  // LIFECYCLE
  // ========================================================================

  /**
   * Starts the sync service
   */
  public start(): void {
    this.config.enabled = true;
    this.startPeriodicSync();
  }

  /**
   * Stops the sync service
   */
  public stop(): void {
    this.config.enabled = false;
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Updates service configuration
   * @param config - Partial config to update
   */
  public updateConfig(config: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...config };
    if (this.syncTimer) {
      this.startPeriodicSync();
    }
  }

  /**
   * Gets current configuration
   * @returns Current config
   */
  public getConfig(): SyncConfig {
    return { ...this.config };
  }

  /**
   * Cleans up the service
   */
  public destroy(): void {
    this.stop();
    this.listeners.clear();
    this.swRegistration = null;
    this.lastSyncStats = null;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let syncServiceInstance: OfflineSyncService | null = null;

/**
 * Gets or creates the singleton sync service instance
 * @param config - Optional config (only used on first call)
 * @returns Sync service instance
 */
export function getOfflineSyncService(config?: SyncConfig): OfflineSyncService {
  if (!syncServiceInstance) {
    syncServiceInstance = new OfflineSyncService(config);
  }
  return syncServiceInstance;
}

/**
 * Destroys the singleton sync service instance
 */
export function destroyOfflineSyncService(): void {
  if (syncServiceInstance) {
    syncServiceInstance.destroy();
    syncServiceInstance = null;
  }
}

/**
 * Resets the singleton instance (useful for testing)
 */
export function resetOfflineSyncService(): void {
  destroyOfflineSyncService();
}

// ============================================================================
// REACT HOOK
// ============================================================================

import { useEffect, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * React hook for offline sync
 *
 * @example
 * ```tsx
 * const { stats, syncNow, isOnline } = useOfflineSync({
 *   syncInterval: 30000, // 30 seconds
 * });
 * ```
 */
export function useOfflineSync(config?: SyncConfig) {
  const [stats, setStats] = useState<SyncStats>({
    totalActions: 0,
    pendingActions: 0,
    syncedActions: 0,
    failedActions: 0,
    conflictedActions: 0,
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const queryClient = useQueryClient();

  useEffect(() => {
    const service = getOfflineSyncService(config);

    // Subscribe to sync events
    const unsubscribe = service.subscribe((event) => {
      if (event.data?.stats) {
        setStats(event.data.stats);
      }

      // Invalidate relevant queries when sync completes
      if (event.type === "sync_complete" && event.data?.stats?.pendingActions === 0) {
        queryClient.invalidateQueries({ queryKey: ["patient-analytics"] });
        queryClient.invalidateQueries({ queryKey: ["patients"] });

        import("@/utils/cacheInvalidation").then(({ invalidateAppointmentsComprehensive }) => {
          invalidateAppointmentsComprehensive(queryClient);
        });
      }
    });

    // Load initial stats
    service.getStats().then(setStats);

    // Monitor online status
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      unsubscribe();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [config, queryClient]);

  const syncNow = useCallback(() => {
    const service = getOfflineSyncService();
    return service.syncNow();
  }, []);

  const startSync = useCallback(() => {
    const service = getOfflineSyncService();
    service.start();
  }, []);

  const stopSync = useCallback(() => {
    const service = getOfflineSyncService();
    service.stop();
  }, []);

  const updateConfig = useCallback((newConfig: Partial<SyncConfig>) => {
    const service = getOfflineSyncService();
    service.updateConfig(newConfig);
  }, []);

  const cacheCriticalData = useCallback(async () => {
    const service = getOfflineSyncService();
    return service.cacheCriticalData();
  }, []);

  const listConflicts = useCallback(() => getOfflineSyncService().listConflicts(), []);
  const resolveConflictKeepServer = useCallback(
    (actionId: string) => getOfflineSyncService().resolveConflictKeepServer(actionId),
    [],
  );
  const resolveConflictKeepLocal = useCallback(
    (actionId: string) => getOfflineSyncService().resolveConflictKeepLocal(actionId),
    [],
  );

  return {
    stats,
    syncNow,
    startSync,
    stopSync,
    updateConfig,
    isOnline,
    cacheCriticalData,
    listConflicts,
    resolveConflictKeepServer,
    resolveConflictKeepLocal,
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

/**
 * Helper function to enqueue an action for offline sync
 */
export async function enqueueAction(
  actionType: string,
  payload: unknown,
  options: { url?: string; method?: string } = {},
): Promise<string> {
  const service = getOfflineSyncService();
  return service.enqueueAction(actionType, payload, options);
}

export { OfflineSyncService };
