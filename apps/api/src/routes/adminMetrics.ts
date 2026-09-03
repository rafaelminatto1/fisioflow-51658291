/**
 * Admin Metrics — métricas executivas (uso de copiloto, custo de IA, recursos
 * do Worker). Apenas para role=admin.
 *
 * Endpoints (todos prefixados com `/api/admin/metrics`):
 *   GET /api/admin/metrics/copilot  → uso do copiloto por org
 *   GET /api/admin/metrics/ai-cost  → custo estimado por modelo
 *   GET /api/admin/metrics/system   → CPU/memória do Worker
 *
 * Schema do Analytics Engine usado:
 *   blob1  → route
 *   blob2  → method
 *   blob3  → orgId
 *   blob4  → event
 *   blob5  → detail (texto livre)
 *   double1 → durationMs / value
 *   double2 → status
 *   double3 → value
 *
 * Para métricas executivas consultamos o dataset `fisioflow_events`
 * agregando via `blob3` (orgId) e `blob4` (event).
 */

import { Hono } from "hono";
import { requireAuth, requireRole } from "../lib/auth";
import { runAnalyticsSQL } from "../lib/observability/analyticsEngine";
import type { Env } from "../types/env";

type Vars = { user: { organizationId: string; roles: string[] } };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use("*", requireAuth, requireRole("admin"));

/**
 * Uso de copiloto por org nas últimas 24h.
 * Agrega contadores de:
 *   - tool_calls       (event = "copilot.tool_calls")
 *   - approvals_granted
 *   - approvals_rejected
 */
app.get("/copilot", async (c) => {
  const since = "NOW() - INTERVAL '24' HOUR";

  try {
    const [toolCalls, approvals] = await Promise.all([
      runAnalyticsSQL(
        c.env,
        `SELECT
           blob3 AS org,
           count() AS calls
         FROM fisioflow_events
         WHERE timestamp > ${since}
           AND blob4 = 'copilot.tool_calls'
           AND blob3 != ''
         GROUP BY blob3
         ORDER BY calls DESC
         LIMIT 50`,
      ),
      runAnalyticsSQL(
        c.env,
        `SELECT
           blob3 AS org,
           sumIf(1, blob4 = 'copilot.approvals.granted') AS granted,
           sumIf(1, blob4 = 'copilot.approvals.rejected') AS rejected
         FROM fisioflow_events
         WHERE timestamp > ${since}
           AND (blob4 = 'copilot.approvals.granted' OR blob4 = 'copilot.approvals.rejected')
           AND blob3 != ''
         GROUP BY blob3
         ORDER BY granted + rejected DESC
         LIMIT 50`,
      ),
    ]);

    const merged = new Map<
      string,
      { org: string; toolCalls: number; approvalsGranted: number; approvalsRejected: number }
    >();
    for (const row of toolCalls.data as Array<{ org?: string; calls?: number }>) {
      const org = String(row.org ?? "unknown");
      merged.set(org, {
        org,
        toolCalls: Number(row.calls ?? 0),
        approvalsGranted: 0,
        approvalsRejected: 0,
      });
    }
    for (const row of approvals.data as Array<{
      org?: string;
      granted?: number;
      rejected?: number;
    }>) {
      const org = String(row.org ?? "unknown");
      const prev = merged.get(org) ?? {
        org,
        toolCalls: 0,
        approvalsGranted: 0,
        approvalsRejected: 0,
      };
      merged.set(org, {
        ...prev,
        approvalsGranted: Number(row.granted ?? 0),
        approvalsRejected: Number(row.rejected ?? 0),
      });
    }

    return c.json({
      data: {
        window: "24h",
        byOrg: Array.from(merged.values()).sort(
          (a, b) =>
            b.toolCalls + b.approvalsGranted + b.approvalsRejected -
            (a.toolCalls + a.approvalsGranted + a.approvalsRejected),
        ),
      },
    });
  } catch (err) {
    return c.json(
      { error: "copilot_query_failed", message: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});

/**
 * Custo estimado de IA por modelo nas últimas 24h.
 * Reaproveita o dataset `fisioflow_events` filtrando por
 * blob4 = "ai.cost" e agregando blob5 (model) com sum(double1).
 */
app.get("/ai-cost", async (c) => {
  const since = "NOW() - INTERVAL '24' HOUR";

  try {
    const result = await runAnalyticsSQL(
      c.env,
      `SELECT
         blob5 AS model,
         sum(double1) AS cost_usd
       FROM fisioflow_events
       WHERE timestamp > ${since}
         AND blob4 = 'ai.cost'
         AND blob5 != ''
       GROUP BY blob5
       ORDER BY cost_usd DESC
       LIMIT 50`,
    );

    const costByModel = (result.data as Array<{ model?: string; cost_usd?: number }>).map(
      (row) => ({
        model: String(row.model ?? "unknown"),
        costUsd: Number(row.cost_usd ?? 0),
      }),
    );

    const totalUsd = costByModel.reduce((acc, m) => acc + m.costUsd, 0);

    return c.json({
      data: {
        window: "24h",
        costByModel,
        totalUsd: Number(totalUsd.toFixed(6)),
      },
    });
  } catch (err) {
    return c.json(
      { error: "ai_cost_query_failed", message: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});

/**
 * Métricas do runtime do Worker. Em Cloudflare Workers o sandbox não expõe CPU
 * usage em tempo real, mas algumas variáveis de runtime são fornecidas via env
 * (e.g. COUNTRY do request, MEMORY_MB configurado pelo deploy).
 */
app.get("/system", async (c) => {
  const env = c.env;
  const memoryMb = Number((env as { MEMORY_MB?: string }).MEMORY_MB ?? 128);
  const cpuModel = (env as { CPU_MODEL?: string }).CPU_MODEL ?? "unknown";
  const country = (env as { COUNTRY?: string }).COUNTRY ?? "unknown";
  const region = (env as { REGION?: string }).REGION ?? "unknown";
  const colo = (env as { COLO?: string }).COLO ?? "unknown";

  return c.json({
    data: {
      worker: {
        memoryMb,
        cpuModel,
        country,
        region,
        colo,
        environment: env.ENVIRONMENT ?? "unknown",
        bindings: {
          hyperdrive: Boolean(env.HYPERDRIVE),
          kv: Boolean(env.FISIOFLOW_CONFIG),
          analytics: Boolean(env.ANALYTICS),
          aiSearch: Boolean(env.AI_SEARCH),
        },
      },
    },
  });
});

export const adminMetricsRoutes = app;
export default app;