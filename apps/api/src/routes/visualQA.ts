/**
 * visualQA routes — endpoints de leitura/histórico e trigger interno para o
 * pipeline de auditoria visual pós-deploy (Browser Run SDK + VisualQAAgent).
 *
 * Convenção:
 *   - Rotas de leitura exigem `requireAuth` (mesma política de /api/qa).
 *   - `POST /trigger` é interno: autenticado por header `X-Internal-Token`
 *     comparado com `env.INTERNAL_TRIGGER_TOKEN`. Ausência do header => 401.
 *   - O trigger NÃO usa o VisualQAAgent.startAudit porque a run efetiva vem
 *     do pipeline de deploy; aqui só devolvemos 202 aceitando o disparo.
 */

import { Hono } from "hono";
import { z } from "zod";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { getRawSql } from "../lib/db";
import type { Env } from "../types/env";

export const visualQARoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const TriggerSchema = z
  .object({
    deployUrl: z.string().url(),
    commitSha: z.string().max(64).optional(),
    environment: z.enum(["staging", "production"]).default("staging"),
  })
  .strict();

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

visualQARoutes.get("/runs", requireAuth, async (c) => {
  const user = c.get("user");
  const limit = Math.min(Math.max(Number(c.req.query("limit") ?? "20"), 1), 100);
  const offset = Math.max(Number(c.req.query("offset") ?? "0"), 0);
  const db = await getRawSql(c.env);

  const result = await db<{
    id: string;
    trigger_source: string;
    commit_sha: string | null;
    deploy_url: string;
    environment: string;
    status: string;
    started_at: string;
    completed_at: string | null;
    findings_count: number;
  }>(
    `SELECT r.id, r.trigger_source, r.commit_sha, r.deploy_url, r.environment,
            r.status, r.started_at, r.completed_at,
            COALESCE(f.cnt, 0) AS findings_count
     FROM qa_audit_runs r
     LEFT JOIN (
       SELECT run_id, COUNT(*)::int AS cnt
       FROM qa_audit_findings
       WHERE organization_id = $1
       GROUP BY run_id
     ) f ON f.run_id = r.id
     WHERE r.organization_id = $1
     ORDER BY r.started_at DESC
     LIMIT $2 OFFSET $3`,
    [user.organizationId, limit, offset],
  );

  return c.json({ data: { runs: result.rows ?? [] } });
});

visualQARoutes.get("/runs/:runId/findings", requireAuth, async (c) => {
  const user = c.get("user");
  const runId = c.req.param("runId");
  const severity = c.req.query("severity");
  const db = await getRawSql(c.env);

  const params: unknown[] = [runId, user.organizationId];
  let where = `WHERE f.run_id = $1 AND f.organization_id = $2`;
  if (severity) {
    params.push(severity);
    where += ` AND f.severity = $${params.length}`;
  }

  const result = await db<{
    id: string;
    run_id: string;
    route: string;
    finding_type: string;
    severity: string;
    description: string;
    evidence_r2_key: string | null;
    diff_percentage: string | null;
    metadata: Record<string, unknown>;
    detected_at: string;
  }>(
    `SELECT f.id, f.run_id, f.route, f.finding_type, f.severity, f.description,
            f.evidence_r2_key, f.diff_percentage, f.metadata, f.detected_at
     FROM qa_audit_findings f
     ${where}
     ORDER BY
       CASE f.severity WHEN 'critical' THEN 0 WHEN 'major' THEN 1 ELSE 2 END,
       f.detected_at DESC`,
    params,
  );

  return c.json({ data: { findings: result.rows ?? [] } });
});

visualQARoutes.post("/trigger", async (c) => {
  const provided = c.req.header("X-Internal-Token") ?? "";
  const expected = c.env.INTERNAL_TRIGGER_TOKEN ?? "";
  if (!expected || !provided || !timingSafeEqual(provided, expected)) {
    return c.json({ error: "UNAUTHORIZED" }, 401);
  }

  const body = TriggerSchema.parse(await c.req.json().catch(() => ({})));
  return c.json(
    { data: { accepted: true, deployUrl: body.deployUrl, environment: body.environment } },
    202,
  );
});