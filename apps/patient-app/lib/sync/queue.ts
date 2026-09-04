/**
 * R8.4 — Offline-First Mobile: Persistent Operation Queue
 *
 * Fila persistente de operações enfileiradas offline no patient-app.
 * Coexiste com `offlineManager.ts` (que é usado por outras features
 * como cached data, health connect, etc.) — este módulo é dedicado
 * ao batch sync com o servidor via `/api/sync/upload-batch`.
 *
 * Decisões de design:
 *   - Persistência em AsyncStorage (Expo). `clientId` é gerado via
 *     `crypto.randomUUID()` (compatível com Expo SDK 50+).
 *   - Backoff exponencial: 1s, 2s, 4s, 8s, max 60s.
 *   - Conflict resolution: last-write-wins com `serverTimestamp` como
 *     tiebreaker — implementado no `drain()` que envia um batch por vez
 *     e o servidor arbitra a ordem de aplicação.
 *   - maxQueueSize: 1000 operações (evita crescimento descontrolado em
 *     cenários de longa desconexão).
 *   - Listeners pub/sub: `useOnlineStatus` e `SyncStatusBadge` se inscrevem
 *     para reagir a mudanças no estado da fila.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { log } from "../logger";

export type SyncOperationType =
  | "markAppointmentDone"
  | "uploadMedia"
  | "submitForm"
  | "cancelAppointment";

export interface SyncOperation {
  type: SyncOperationType;
  payload: unknown;
  /** UUID v4 gerado no momento do enqueue. Identifica a op para o servidor. */
  clientId: string;
  /** Epoch ms — usado pelo servidor como tiebreaker em conflito LWW. */
  timestamp: number;
}

export interface DrainEnv {
  /** URL absoluta do endpoint, ex.: `https://api-pro.moocafisio.com.br/api/sync/upload-batch`. */
  apiBaseUrl: string;
  /** Token de auth (Neon Auth JWT). */
  authToken: string;
  /** fetch opcional (default: globalThis.fetch) — útil para testes. */
  fetchImpl?: typeof fetch;
}

export interface DrainResult {
  clientId: string;
  success: boolean;
  serverId?: string;
  error?: string;
}

const QUEUE_KEY = "@fisioflow_sync_queue_v1";
const MAX_QUEUE_SIZE = 1000;
const MAX_BACKOFF_MS = 60_000;

/** Compatível com Expo SDK 50+ e Node 19+ — `globalThis.crypto.randomUUID`. */
function uuid(): string {
  // Em testes jsdom, crypto.randomUUID pode não existir — fallback.
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  // Fallback determinístico (apenas para ambiente de teste).
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Backoff exponencial: 1s, 2s, 4s, 8s, ..., cap em 60s.
 * Exposto como utilitário para que o `drain()` possa logar/inspecionar.
 */
export function backoffMs(attempt: number): number {
  const base = 1000 * Math.pow(2, Math.max(0, attempt - 1));
  return Math.min(base, MAX_BACKOFF_MS);
}

export class OfflineQueue {
  private listeners = new Set<() => void>();
  private cache: SyncOperation[] | null = null;

  // -----------------------------------------------------------------------
  // Persistência
  // -----------------------------------------------------------------------

  private async load(): Promise<SyncOperation[]> {
    if (this.cache) return this.cache;
    try {
      const raw = await AsyncStorage.getItem(QUEUE_KEY);
      if (!raw) {
        this.cache = [];
        return this.cache;
      }
      const parsed = JSON.parse(raw) as unknown;
      this.cache = Array.isArray(parsed) ? (parsed as SyncOperation[]) : [];
      return this.cache;
    } catch (err) {
      log.error("OfflineQueue.load falhou", err);
      this.cache = [];
      return this.cache;
    }
  }

  private async save(items: SyncOperation[]): Promise<void> {
    this.cache = items;
    try {
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    } catch (err) {
      log.error("OfflineQueue.save falhou", err);
    }
    this.notify();
  }

  private notify(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        /* listener error não derruba os outros */
      }
    }
  }

  // -----------------------------------------------------------------------
  // API pública
  // -----------------------------------------------------------------------

  /**
   * Enfileira uma operação. Gera `clientId` se ausente.
   * Respeita `maxQueueSize` — se cheia, descarta a mais antiga (FIFO drop).
   */
  async enqueue(input: Omit<SyncOperation, "clientId" | "timestamp"> & { clientId?: string; timestamp?: number }): Promise<SyncOperation> {
    const op: SyncOperation = {
      type: input.type,
      payload: input.payload,
      clientId: input.clientId ?? uuid(),
      timestamp: input.timestamp ?? Date.now(),
    };

    const items = await this.load();
    items.push(op);
    // FIFO drop: se passou do limite, descarta os mais antigos.
    while (items.length > MAX_QUEUE_SIZE) {
      items.shift();
    }
    await this.save(items);
    return op;
  }

  /**
   * Olha o primeiro item sem removê-lo.
   */
  async peek(): Promise<SyncOperation | null> {
    const items = await this.load();
    return items[0] ?? null;
  }

  /**
   * Lista todos os itens (cópia).
   */
  async list(): Promise<SyncOperation[]> {
    const items = await this.load();
    return [...items];
  }

  /**
   * Quantidade atual na fila.
   */
  async size(): Promise<number> {
    const items = await this.load();
    return items.length;
  }

  /**
   * Esvazia a fila (ex.: após logout).
   */
  async clear(): Promise<void> {
    await this.save([]);
  }

  /**
   * Inscreve para receber notificações de mudança na fila. Retorna
   * função de unsubscribe.
   */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // -----------------------------------------------------------------------
  // Drain — envia a fila para o servidor em batches de até 50 ops
  // -----------------------------------------------------------------------

  /**
   * Drena a fila enviando batches de até 50 operações para
   * `${apiBaseUrl}/api/sync/upload-batch`. Aplica backoff exponencial
   * entre tentativas em caso de falha de rede (não de op individual —
   * falhas de op individual são reportadas no `result`).
   *
   * Política de retry:
   *   - se a chamada HTTP inteira falhar (sem resposta), retry com
   *     backoff (1s, 2s, 4s, 8s, 16s, 32s, 60s, 60s, ...).
   *   - se a chamada HTTP retornar 2xx, processa os results: sucessos
   *     são removidos da fila, falhas permanecem.
   *
   * Last-Write-Wins é delegado ao servidor: cada `SyncOperation` tem
   * `timestamp` (epoch ms) que o servidor usa como tiebreaker.
   */
  async drain(env: DrainEnv): Promise<DrainResult[]> {
    const fetchImpl = env.fetchImpl ?? globalThis.fetch.bind(globalThis);
    const allResults: DrainResult[] = [];
    let attempt = 1;

    // Loop até esvaziar a fila ou atingir um teto de tentativas para
    // evitar loop infinito em caso de servidor caído.
    const MAX_DRAIN_ATTEMPTS = 8;
    while (attempt <= MAX_DRAIN_ATTEMPTS) {
      const items = await this.load();
      if (items.length === 0) break;

      const batch = items.slice(0, 50);

      let response: Response;
      try {
        response = await fetchImpl(`${env.apiBaseUrl}/api/sync/upload-batch`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.authToken}`,
          },
          body: JSON.stringify({ operations: batch }),
        });
      } catch (networkErr) {
        // Falha de rede — backoff e tenta de novo.
        if (attempt === MAX_DRAIN_ATTEMPTS) {
          log.error("OfflineQueue.drain falhou após retries", networkErr);
          return allResults;
        }
        const wait = backoffMs(attempt);
        await new Promise((r) => setTimeout(r, wait));
        attempt += 1;
        continue;
      }

      if (!response.ok) {
        // 5xx ou 4xx sem parse — também backoff.
        if (attempt === MAX_DRAIN_ATTEMPTS) {
          log.error(`OfflineQueue.drain HTTP ${response.status}`);
          return allResults;
        }
        const wait = backoffMs(attempt);
        await new Promise((r) => setTimeout(r, wait));
        attempt += 1;
        continue;
      }

      const body = (await response.json().catch(() => ({}))) as {
        results?: DrainResult[];
      };
      const results = body.results ?? [];

      // Remove da fila apenas as ops que o servidor reportou como success.
      const successClientIds = new Set(
        results.filter((r) => r.success).map((r) => r.clientId),
      );
      const remaining = items.filter((op) => !successClientIds.has(op.clientId));
      await this.save(remaining);

      for (const r of results) {
        allResults.push(r);
      }

      // Se TODAS as ops do batch falharam, faz backoff antes do próximo.
      const anySucceeded = results.some((r) => r.success);
      if (!anySucceeded && results.length > 0) {
        if (attempt === MAX_DRAIN_ATTEMPTS) break;
        const wait = backoffMs(attempt);
        await new Promise((r) => setTimeout(r, wait));
        attempt += 1;
        continue;
      }

      // Sucesso no batch — reseta o contador de tentativas e continua.
      attempt = 1;
    }

    return allResults;
  }
}

// Singleton — a fila é por device, não por usuário.
let _instance: OfflineQueue | null = null;
export function getOfflineQueue(): OfflineQueue {
  if (!_instance) _instance = new OfflineQueue();
  return _instance;
}

// Para testes: resetar a instância.
export function _resetOfflineQueueForTests(): void {
  _instance = null;
}
