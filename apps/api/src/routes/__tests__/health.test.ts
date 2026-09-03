/**
 * Testes para apps/api/src/routes/health.ts
 *
 * Cobre os 3 endpoints públicos:
 *   GET /api/health        → 200 sempre (liveness)
 *   GET /api/health/ready  → 200 ou 503 (readiness)
 *   GET /api/health/metrics → 200 admin; 403 não-admin; 401 sem auth
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

// Mock do lib/db — getRawSql retorna um client SQL "mockável"
const mockSql = vi.fn();
vi.mock("../../lib/db", () => ({
  getRawSql: () => mockSql,
}));

// Mock do auth — admin/non-admin/invalid, controlável por env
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

// Mock do analytics — para o endpoint /metrics que consulta o CF Analytics Engine
const mockRunAnalyticsSQL = vi.fn();
vi.mock("../../lib/observability/analyticsEngine", () => ({
  runAnalyticsSQL: (...args: any[]) => mockRunAnalyticsSQL(...args),
}));

async function buildApp() {
  const mod: any = await import("../health");
  const app = new Hono<any>();
  app.route("/", mod.healthRoutes);
  return app;
}

const ENV_BASE: any = {
  ENVIRONMENT: "development",
  FISIOFLOW_CONFIG: { get: vi.fn().mockResolvedValue(null) } as any,
  ANALYTICS: { writeDataPoint: vi.fn() } as any,
  MOCK_USER_ROLE: "admin",
};

beforeEach(() => {
  vi.restoreAllMocks();
  mockSql.mockReset();
  mockRunAnalyticsSQL.mockReset();
});

describe("GET /api/health (liveness)", () => {
  it("retorna 200 com { status: 'ok' } sem tocar em dependências externas", async () => {
    mockSql.mockRejectedValue(new Error("DB intentionally down — should not matter"));

    const app = await buildApp();
    const res = await app.request("/", {}, ENV_BASE);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; time: string };
    expect(body.status).toBe("ok");
    expect(typeof body.time).toBe("string");
  });
});

describe("GET /api/health/ready (readiness)", () => {
  it("retorna 200 quando DB SELECT 1 e KV respondem", async () => {
    mockSql.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    const env = { ...ENV_BASE, FISIOFLOW_CONFIG: { get: vi.fn().mockResolvedValue(null) } as any };

    const app = await buildApp();
    const res = await app.request("/ready", {}, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; checks: Record<string, string> };
    expect(body.status).toBe("ready");
    expect(body.checks.db).toBe("ok");
    expect(body.checks.kv).toBe("ok");
  });

  it("retorna 503 quando o DB falha (mantém checks.kv ok)", async () => {
    mockSql.mockRejectedValue(new Error("db down"));
    const env = {
      ...ENV_BASE,
      FISIOFLOW_CONFIG: { get: vi.fn().mockResolvedValue(null) } as any,
    };

    const app = await buildApp();
    const res = await app.request("/ready", {}, env);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { status: string; checks: Record<string, string> };
    expect(body.status).toBe("degraded");
    expect(body.checks.db).toBe("error");
    expect(body.checks.kv).toBe("ok");
  });
});

describe("GET /api/health/metrics (admin only)", () => {
  it("retorna 401 sem auth", async () => {
    const env = { ...ENV_BASE, MOCK_USER_ROLE: "none" };

    const app = await buildApp();
    const res = await app.request("/metrics", {}, env);
    expect(res.status).toBe(401);
  });

  it("retorna 403 para role não-admin", async () => {
    const env = { ...ENV_BASE, MOCK_USER_ROLE: "fisioterapeuta" };

    const app = await buildApp();
    const res = await app.request("/metrics", {}, env);
    expect(res.status).toBe(403);
  });

  it("retorna 200 com resumo (total, p50/p95/p99, error rate, top 5 routes) para admin", async () => {
    // Primeira query: summary agregada
    mockRunAnalyticsSQL.mockResolvedValueOnce({
      data: [{ requests: 1234, p50_ms: 12, p95_ms: 87, p99_ms: 240, errors_5xx: 7 }],
    });
    // Segunda query: top routes
    mockRunAnalyticsSQL.mockResolvedValueOnce({
      data: [
        { route: "/api/patients", requests: 800 },
        { route: "/api/sessions", requests: 200 },
        { route: "/api/appointments", requests: 100 },
      ],
    });

    const app = await buildApp();
    const res = await app.request("/metrics", {}, ENV_BASE);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { summary: any; topRoutes: any[] } };
    expect(body.data.summary.requests).toBe(1234);
    expect(body.data.summary.p50_ms).toBe(12);
    expect(body.data.summary.p95_ms).toBe(87);
    expect(body.data.summary.p99_ms).toBe(240);
    expect(typeof body.data.summary.errorRatePct).toBe("number");
    expect(Array.isArray(body.data.topRoutes)).toBe(true);
    expect(body.data.topRoutes.length).toBeGreaterThan(0);
  });
});