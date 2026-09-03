/**
 * Testes para apps/api/src/routes/adminMetrics.ts
 *
 * Cobre os 3 endpoints:
 *   GET /api/admin/metrics/copilot
 *   GET /api/admin/metrics/ai-cost
 *   GET /api/admin/metrics/system
 *
 * Os 3 exigem requireAuth + requireRole("admin"); um teste extra valida o
 * bloqueio 403 para role não-admin.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

const mockSql = vi.fn();
vi.mock("../../lib/db", () => ({
  getRawSql: () => mockSql,
}));

const FAKE_ORG = "00000000-0000-0000-0000-000000000099";
vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    const role = c.env?.MOCK_USER_ROLE ?? "admin";
    if (role === "none") return c.json({ error: "Nao autorizado", code: "UNAUTHORIZED" }, 401);
    c.set("user", { uid: "u-1", profileId: "p-1", organizationId: FAKE_ORG, roles: [role] });
    await next();
  },
  requireRole:
    (allowed: string | string[]) =>
    async (c: any, next: any) => {
      const user = c.get("user");
      const ok = user && Array.isArray(user.roles) && user.roles.includes(allowed);
      if (!ok) return c.json({ error: "admin_only" }, 403);
      await next();
    },
}));

const mockRunAnalyticsSQL = vi.fn();
vi.mock("../../lib/observability/analyticsEngine", () => ({
  runAnalyticsSQL: (...args: any[]) => mockRunAnalyticsSQL(...args),
}));

async function buildApp() {
  const mod: any = await import("../adminMetrics");
  const app = new Hono<any>();
  app.route("/", mod.adminMetricsRoutes);
  return app;
}

const ENV_BASE: any = {
  ENVIRONMENT: "development",
  CF_API_TOKEN: "fake-token",
  MOCK_USER_ROLE: "admin",
};

beforeEach(() => {
  vi.restoreAllMocks();
  mockSql.mockReset();
  mockRunAnalyticsSQL.mockReset();
});

describe("GET /api/admin/metrics/copilot", () => {
  it("retorna 403 para role não-admin", async () => {
    const app = await buildApp();
    const res = await app.request("/copilot", {}, { ...ENV_BASE, MOCK_USER_ROLE: "fisioterapeuta" });
    expect(res.status).toBe(403);
  });

  it("retorna uso de copiloto agregado por org (tool_calls + approvals granted/rejected)", async () => {
    // 1ª chamada: tool_calls por orgId (24h)
    mockRunAnalyticsSQL.mockResolvedValueOnce({
      data: [
        { org: "org-A", calls: 320 },
        { org: "org-B", calls: 180 },
      ],
    });
    // 2ª chamada: approvals granted/rejected
    mockRunAnalyticsSQL.mockResolvedValueOnce({
      data: [
        { org: "org-A", granted: 290, rejected: 20 },
        { org: "org-B", granted: 160, rejected: 5 },
      ],
    });

    const app = await buildApp();
    const res = await app.request("/copilot", {}, ENV_BASE);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { byOrg: Array<{ org: string; toolCalls: number; approvalsGranted: number; approvalsRejected: number }> } };
    expect(Array.isArray(body.data.byOrg)).toBe(true);
    expect(body.data.byOrg.length).toBe(2);
    expect(body.data.byOrg[0].org).toBe("org-A");
    expect(body.data.byOrg[0].toolCalls).toBe(320);
    expect(body.data.byOrg[0].approvalsGranted).toBe(290);
    expect(body.data.byOrg[0].approvalsRejected).toBe(20);
  });
});

describe("GET /api/admin/metrics/ai-cost", () => {
  it("retorna custo estimado por modelo agregando o dataset fisioflow_events", async () => {
    mockRunAnalyticsSQL.mockResolvedValueOnce({
      data: [
        { model: "@cf/meta/llama-3.1-8b-instruct-fast", cost_usd: 0.42 },
        { model: "gemini-1.5-flash", cost_usd: 1.18 },
      ],
    });

    const app = await buildApp();
    const res = await app.request("/ai-cost", {}, ENV_BASE);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { costByModel: Array<{ model: string; costUsd: number }>; totalUsd: number } };
    expect(body.data.costByModel.length).toBe(2);
    expect(body.data.totalUsd).toBeCloseTo(1.6, 2);
    expect(body.data.costByModel[0].model).toContain("llama");
  });
});

describe("GET /api/admin/metrics/system", () => {
  it("retorna métricas do Worker (CPU/memória via env CF)", async () => {
    // env do Worker — não lê de runtime, mas retorna valores derivados do env.
    const env = {
      ...ENV_BASE,
      CPU_MODEL: "Intel Xeon @ 2.80GHz",
      MEMORY_MB: "128",
      COUNTRY: "BR",
    };

    const app = await buildApp();
    const res = await app.request("/system", {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { worker: { memoryMb: number; country: string } } };
    expect(body.data.worker.memoryMb).toBe(128);
    expect(body.data.worker.country).toBe("BR");
  });
});