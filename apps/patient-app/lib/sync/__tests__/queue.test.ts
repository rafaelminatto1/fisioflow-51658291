/**
 * R8.4 — Offline-First Mobile: OfflineQueue tests
 *
 * 4 testes RED→GREEN cobrindo:
 *   1. enqueue persiste — operação entra na fila e é listável
 *   2. drain on success — servidor retorna success, fila esvazia
 *   3. retry on failure — primeira chamada falha (network), segunda sucede
 *   4. LWW conflict — duas ops com mesmo timestamp; tiebreaker do servidor
 *
 * NOTA DE EXECUÇÃO:
 *   O jest.config.js raiz do patient-app usa ts-jest + babel-preset-expo,
 *   que é OOM-killed em ambientes com < 6 GB RAM. Para rodar este teste
 *   use o jest.config.min.js sibling (babel-jest + preset-typescript puro):
 *
 *     npx jest --config ./jest.config.min.js lib/sync/__tests__/queue.test.ts
 *
 *   Em CI (que tem mais RAM), o jest.config.js raiz funciona normalmente.
 */

// Mock in-process store. O factory function do jest.mock é executado
// apenas UMA VEZ por test file, então o `store` na closure é compartilhado
// entre TODAS as instâncias do mock (teste + módulo sob teste). Isso é
// o que faz a persistência cross-instance funcionar.
jest.mock("@react-native-async-storage/async-storage", () => {
  const store: Record<string, string> = {};
  const factory = {
    getItem: jest.fn(async (key: string) => store[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete store[key];
    }),
    clear: jest.fn(async () => {
      for (const k of Object.keys(store)) delete store[k];
    }),
    getAllKeys: jest.fn(async () => Object.keys(store)),
    multiGet: jest.fn(async (keys: string[]) =>
      keys.map((k) => [k, store[k] ?? null] as [string, string | null]),
    ),
    multiSet: jest.fn(async (pairs: [string, string][]) => {
      for (const [k, v] of pairs) store[k] = v;
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      for (const k of keys) delete store[k];
    }),
  };
  // CJS shape: os imports default * E named* do módulo vão apontar
  // para o MESMO objeto — evita o problema de "__esModule unwrap"
  // que faz o test e o module-under-test pegarem instâncias diferentes.
  return {
    __esModule: true,
    default: factory,
    ...factory,
  };
});

import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  OfflineQueue,
  getOfflineQueue,
  _resetOfflineQueueForTests,
  backoffMs,
  type DrainResult,
} from "../queue";

const STORAGE_KEY = "@fisioflow_sync_queue_v1";

beforeEach(async () => {
  _resetOfflineQueueForTests();
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe("OfflineQueue", () => {
  it("1) enqueue persiste a operação e ela é listável em list/size", async () => {
    const q = getOfflineQueue();

    const op = await q.enqueue({
      type: "markAppointmentDone",
      payload: { appointmentId: "appt-1" },
    });

    expect(op.clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(op.timestamp).toBeGreaterThan(0);
    expect(op.type).toBe("markAppointmentDone");

    // A MESMA instância deve listar a op (in-memory cache + persistência).
    const items = await q.list();
    expect(items).toHaveLength(1);
    expect(items[0].type).toBe("markAppointmentDone");
    expect(items[0].payload).toEqual({ appointmentId: "appt-1" });
    expect(items[0].clientId).toBe(op.clientId);
    expect(await q.size()).toBe(1);

    // O setItem do AsyncStorage foi chamado pelo menos uma vez com a chave da fila.
    const calls = (AsyncStorage.setItem as jest.Mock).mock.calls;
    expect(calls.some((c) => c[0] === STORAGE_KEY)).toBe(true);
  });

  it("2) drain com sucesso esvazia a fila", async () => {
    const q = getOfflineQueue();
    await q.enqueue({ type: "markAppointmentDone", payload: { appointmentId: "appt-1" } });
    await q.enqueue({ type: "cancelAppointment", payload: { appointmentId: "appt-2" } });

    const fetchImpl = jest.fn(async (_url: string, init: any) => {
      const body = JSON.parse(init.body);
      const echoResults: DrainResult[] = body.operations.map((op: any, idx: number) => ({
        clientId: op.clientId,
        success: true,
        serverId: `srv-${idx + 1}`,
      }));
      return {
        ok: true,
        status: 200,
        json: async () => ({ results: echoResults }),
      } as any;
    });

    const drainResults = await q.drain({
      apiBaseUrl: "https://api.example.com",
      authToken: "fake-token",
      fetchImpl: fetchImpl as any,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(drainResults).toHaveLength(2);
    expect(drainResults.every((r) => r.success)).toBe(true);
    expect(await q.size()).toBe(0);
  });

  it("3) retry on failure: 1ª chamada falha (network), 2ª sucede", async () => {
    const q = getOfflineQueue();
    await q.enqueue({ type: "submitForm", payload: { formId: "f1", data: {} } });

    let calls = 0;
    const fetchImpl = jest.fn(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("network down");
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [{ clientId: "any", success: true, serverId: "srv-x" }],
        }),
      } as any;
    });

    const start = Date.now();
    const drainResults = await q.drain({
      apiBaseUrl: "https://api.example.com",
      authToken: "fake-token",
      fetchImpl: fetchImpl as any,
    });
    const elapsed = Date.now() - start;

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(drainResults).toHaveLength(1);
    expect(drainResults[0].success).toBe(true);
    // Backoff de 1s aplicado entre as 2 tentativas.
    expect(elapsed).toBeGreaterThanOrEqual(950);
    expect(await q.size()).toBe(0);
  });

  it("4) LWW conflict: o servidor arbitra; op perdedora permanece na fila", async () => {
    // O LWW é delegado ao servidor (timestamp como tiebreaker). Aqui
    // verificamos que o client envia o timestamp e respeita a decisão
    // do servidor (success remove da fila, failure mantém).
    const q = getOfflineQueue();
    const fixedTs = 1725370000000;
    await q.enqueue({
      type: "markAppointmentDone",
      payload: { appointmentId: "appt-1" },
      timestamp: fixedTs,
    });
    await q.enqueue({
      type: "markAppointmentDone",
      payload: { appointmentId: "appt-2" },
      timestamp: fixedTs,
    });

    let capturedBody: any = null;
    const fetchImpl = jest.fn(async (_url: string, init: any) => {
      capturedBody = JSON.parse(init.body);
      const results: DrainResult[] = capturedBody.operations.map((op: any, idx: number) => ({
        clientId: op.clientId,
        success: idx === 1,
        serverId: idx === 1 ? "srv-winner" : undefined,
        error: idx === 0 ? "superseded by newer write" : undefined,
      }));
      return { ok: true, status: 200, json: async () => ({ results }) } as any;
    });

    const drainResults = await q.drain({
      apiBaseUrl: "https://api.example.com",
      authToken: "fake-token",
      fetchImpl: fetchImpl as any,
    });

    // Confirma que o client enviou o timestamp.
    expect(capturedBody.operations[0].timestamp).toBe(fixedTs);
    expect(capturedBody.operations[1].timestamp).toBe(fixedTs);

    expect(drainResults).toHaveLength(2);
    expect(drainResults[0].success).toBe(false);
    expect(drainResults[0].error).toBe("superseded by newer write");
    expect(drainResults[1].success).toBe(true);

    // A perdedora PERMANECE na fila.
    const remaining = await q.list();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].payload).toEqual({ appointmentId: "appt-1" });
  });
});

describe("backoffMs", () => {
  it("retorna 1s, 2s, 4s, 8s e satura em 60s", () => {
    expect(backoffMs(1)).toBe(1000);
    expect(backoffMs(2)).toBe(2000);
    expect(backoffMs(3)).toBe(4000);
    expect(backoffMs(4)).toBe(8000);
    expect(backoffMs(5)).toBe(16000);
    expect(backoffMs(6)).toBe(32000);
    expect(backoffMs(7)).toBe(60000); // cap
    expect(backoffMs(20)).toBe(60000); // cap
  });
});
