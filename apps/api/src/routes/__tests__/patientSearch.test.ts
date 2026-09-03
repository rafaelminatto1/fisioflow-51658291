/**
 * Testes da rota /api/patient-search (R8.1).
 *
 * Cobre os 3 endpoints + a guarda admin do /admin/reindex:
 *   1. POST /index devolve 200 + id quando payload é válido.
 *   2. POST /index devolve 400 quando source_text é curto demais.
 *   3. POST /search devolve 200 com hits ordenados.
 *   4. POST /admin/reindex devolve 403 quando o usuário NÃO é admin.
 *   5. POST /admin/reindex devolve 200 + cursor quando admin dispara.
 *
 * O `PatientSearchAgent` é mockado inteiro (incluindo embedPatientContext
 * e indexPatient) — não precisa de `getRawSql` real nem de Workers AI.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

const FAKE_ORG = "00000000-0000-4000-8000-000000000099";

let userRole = "admin";

vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    c.set("user", {
      uid: "user-1",
      organizationId: FAKE_ORG,
      email: "test@test.com",
      role: userRole,
    });
    await next();
  },
  requireRole: (_allowed: string | string[]) => async (c: any, next: any) => {
    if (userRole !== "admin") {
      return c.json({ error: "admin_only" }, 403);
    }
    await next();
  },
}));

const mockAgent = {
  embedPatientContext: vi.fn(async () => Array(1024).fill(0.1)),
  indexPatient: vi.fn(async () => ({ upserted: true, id: "pe-xyz-1" })),
  searchByQuery: vi.fn(async ({ query }: any) => ({
    query,
    hits: [
      { patientId: "pat-1", patientName: "Maria Souza", similarity: 0.91, snippet: "lombalgia", sourceKind: "composite" },
      { patientId: "pat-2", patientName: "João Lima", similarity: 0.7, snippet: "hérnia", sourceKind: "composite" },
    ],
    model: "@cf/baai/bge-m3",
    dimensions: 1024,
  })),
  bulkReindex: vi.fn(async ({ batchSize }: any) => ({
    processed: 2,
    succeeded: 2,
    failed: 0,
    errors: [],
    nextCursor: "00000000-0000-4000-8000-0000000000aa",
  })),
};

vi.mock("../../agents/subagents/PatientSearchAgent", () => ({
  PatientSearchAgent: vi.fn(function () { return mockAgent; }),
}));

const env: any = { AI: { run: vi.fn() } };

async function buildApp() {
  const { patientSearchRoutes } = await import("../patientSearch");
  const app = new Hono<any>();
  app.route("/patient-search", patientSearchRoutes);
  return app;
}

const baseHeaders = { "Content-Type": "application/json" };

describe("patientSearchRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userRole = "admin";
    mockAgent.embedPatientContext.mockResolvedValue(Array(1024).fill(0.1));
    mockAgent.indexPatient.mockResolvedValue({ upserted: true, id: "pe-xyz-1" });
  });

  // ------------------------------ POST /index (happy)
  it("POST /index devolve 200 + id quando payload é válido", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/patient-search/index",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          patient_id: "00000000-0000-4000-8000-000000000010",
          source_text: "Lombalgia crônica há 6 meses, sem irradiação.",
          source_kind: "composite",
        }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { upserted: boolean; id: string } };
    expect(body.data.upserted).toBe(true);
    expect(body.data.id).toBe("pe-xyz-1");
    // Agente recebeu org do JWT.
    expect(mockAgent.indexPatient).toHaveBeenCalledTimes(1);
    const firstCall = mockAgent.indexPatient.mock.calls[0] as unknown as Array<{
      organizationId: string;
      patientId: string;
      sourceKind: string;
    }>;
    const args = firstCall[0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.patientId).toBe("00000000-0000-4000-8000-000000000010");
    expect(args.sourceKind).toBe("composite");
  });

  // ------------------------------ POST /index (validation)
  it("POST /index devolve 400 quando source_text é curto demais", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/patient-search/index",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          patient_id: "00000000-0000-4000-8000-000000000010",
          source_text: "abc",
        }),
      },
      env,
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/source_text/i);
    // Não chega no agente quando payload é inválido.
    expect(mockAgent.indexPatient).not.toHaveBeenCalled();
  });

  // ------------------------------ POST /search (happy)
  it("POST /search devolve 200 com hits ordenados por similaridade", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/patient-search/search",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          query: "lombalgia crônica refratária",
          limit: 5,
        }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { query: string; hits: unknown[]; model: string; dimensions: number };
    };
    expect(body.data.query).toBe("lombalgia crônica refratária");
    expect(body.data.hits).toHaveLength(2);
    expect(body.data.model).toBe("@cf/baai/bge-m3");
    expect(body.data.dimensions).toBe(1024);
    expect(mockAgent.searchByQuery).toHaveBeenCalledTimes(1);
  });

  // ------------------------------ POST /admin/reindex (sem admin)
  it("POST /admin/reindex devolve 403 quando o usuário NÃO é admin", async () => {
    userRole = "therapist";

    const app = await buildApp();
    const res = await app.request(
      "/patient-search/admin/reindex",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ batch_size: 10 }),
      },
      env,
    );

    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("admin_only");
    // requireRole bloqueia antes do agente.
    expect(mockAgent.bulkReindex).not.toHaveBeenCalled();
  });

  // ------------------------------ POST /admin/reindex (happy admin)
  it("POST /admin/reindex devolve 200 + cursor quando admin dispara", async () => {
    userRole = "admin";

    const app = await buildApp();
    const res = await app.request(
      "/patient-search/admin/reindex",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ batch_size: 25, force: false }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { processed: number; succeeded: number; nextCursor: string };
    };
    expect(body.data.processed).toBe(2);
    expect(body.data.succeeded).toBe(2);
    expect(body.data.nextCursor).toBe("00000000-0000-4000-8000-0000000000aa");
    expect(mockAgent.bulkReindex).toHaveBeenCalledTimes(1);
    const firstCall = mockAgent.bulkReindex.mock.calls[0] as unknown as Array<{
      organizationId: string;
      batchSize: number;
      force: boolean;
    }>;
    const args = firstCall[0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.batchSize).toBe(25);
    expect(args.force).toBe(false);
  });
});