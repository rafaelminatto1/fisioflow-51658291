/**
 * Health checks estruturados (R5 / Fase 4 — Observabilidade).
 *
 * Endpoints (todos prefixados com `/api/health`):
 *   GET /api/health          → 200, liveness puro (sem dependências externas)
 *   GET /api/health/ready    → 200/503, readiness (DB SELECT 1 + KV get)
 *   GET /api/health/metrics  → 200 admin, resumo últimas 1h (CF Analytics Engine)
 *
 * O arquivo é montado no `apps/api/src/index.ts` via `app.route("/api/health", healthRoutes)`.
 * As versões inline que existiam em index.ts foram removidas para evitar duplicação.
 */

import { Hono } from "hono";
import { requireAuth, requireRole } from "../lib/auth";
import { getRawSql } from "../lib/db";
import { runAnalyticsSQL } from "../lib/observability/analyticsEngine";
import type { Env } from "../types/env";

type HealthVars = { user: { organizationId: string; roles: string[] } };
const app = new Hono<{ Bindings: Env; Variables: HealthVars }>();

/** Liveness — resposta imediata, sem dependências externas. */
app.get("/", (c) =>
  c.json({ status: "ok", time: new Date().toISOString(), env: c.env.ENVIRONMENT ?? "unknown" }),
);

/** Readiness — verifica Neon DB (via Hyperdrive) + KV; alerta de disponibilidade. */
app.get("/ready", async (c) => {
  const checks: Record<string, "ok" | "error"> = {};
  let httpStatus = 200;

  try {
    const sql = getRawSql(c.env);
    await sql("SELECT 1");
    checks.db = "ok";
  } catch {
    checks.db = "error";
    httpStatus = 503;
  }

  try {
    if (!c.env.FISIOFLOW_CONFIG) throw new Error("KV not bound");
    await c.env.FISIOFLOW_CONFIG.get("__healthcheck__");
    checks.kv = "ok";
  } catch {
    checks.kv = "error";
    httpStatus = 503;
  }

  return c.json(
    {
      status: httpStatus === 200 ? "ready" : "degraded",
      checks,
      time: new Date().toISOString(),
    },
    httpStatus as 200 | 503,
  );
});

/** Métricas agregadas das últimas 1h — somente admin. */
app.get("/metrics", requireAuth, requireRole("admin"), async (c) => {
  const since = "NOW() - INTERVAL '1' HOUR";

  try {
    const [summary, byRoute] = await Promise.all([
      runAnalyticsSQL(
        c.env,
        `SELECT
           count() AS requests,
           quantileWeighted(0.50)(double1, 1) AS p50_ms,
           quantileWeighted(0.95)(double1, 1) AS p95_ms,
           quantileWeighted(0.99)(double1, 1) AS p99_ms,
           sumIf(1, double2 >= 500) AS errors_5xx
         FROM fisioflow_events
         WHERE timestamp > ${since}`,
      ),
      runAnalyticsSQL(
        c.env,
        `SELECT
           blob1 AS route,
           count() AS requests
         FROM fisioflow_events
         WHERE timestamp > ${since}
         GROUP BY blob1
         ORDER BY requests DESC
         LIMIT 5`,
      ),
    ]);

    const s = (summary.data[0] ?? {}) as Record<string, number>;
    const totalReq = Number(s.requests ?? 0);
    const errors5xx = Number(s.errors_5xx ?? 0);
    const errorRatePct =
      totalReq > 0 ? Number(((errors5xx / totalReq) * 100).toFixed(3)) : 0;

    return c.json({
      data: {
        window: "1h",
        summary: {
          requests: totalReq,
          p50_ms: Math.round(Number(s.p50_ms ?? 0)),
          p95_ms: Math.round(Number(s.p95_ms ?? 0)),
          p99_ms: Math.round(Number(s.p99_ms ?? 0)),
          errors5xx,
          errorRatePct,
        },
        topRoutes: byRoute.data,
      },
    });
  } catch (err) {
    return c.json(
      { error: "metrics_query_failed", message: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});

export const healthRoutes = app;
export default app;