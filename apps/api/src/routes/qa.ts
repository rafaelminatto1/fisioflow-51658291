import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, type AuthVariables } from '../lib/auth';
import { getRawSql } from '../lib/db';
import { runVisualAudit, persistAuditResults, CRITICAL_ROUTES } from '../lib/browser-run/qa';
import type { Env } from '../types/env';

export const qaRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const TriggerSchema = z.object({
  baseUrl: z.string().url().optional(),
  routes: z.array(z.string()).min(1).max(50).optional(),
  commitSha: z.string().max(64).optional(),
  environment: z.enum(['staging', 'production']).default('staging'),
  triggerSource: z.enum(['manual', 'deploy', 'cron']).default('manual'),
});

qaRoutes.post('/run', requireAuth, async (c) => {
  const user = c.get('user');
  const body = TriggerSchema.parse(await c.req.json().catch(() => ({})));
  const db = await getRawSql(c.env);

  const baseUrl = body.baseUrl ?? `https://${body.environment === 'production' ? 'moocafisio.com.br' : 'staging.moocafisio.com.br'}`;

  const runInsert = await db(
    `INSERT INTO qa_audit_runs
       (organization_id, trigger_source, commit_sha, deploy_url, environment, status)
     VALUES ($1, $2, $3, $4, $5, 'running')
     RETURNING id, started_at`,
    [user.organizationId, body.triggerSource, body.commitSha ?? null, baseUrl, body.environment],
  );
  const runId = (runInsert.rows[0] as { id: string; started_at: string }).id;

  try {
    const audit = await runVisualAudit(c.env, {
      runId,
      organizationId: user.organizationId,
      baseUrl,
      routes: body.routes ?? CRITICAL_ROUTES,
    });

    const auditResult = await persistAuditResults(
      c.env,
      user.organizationId,
      runId,
      audit.findings,
      audit.evidence,
      body.environment,
      baseUrl,
      body.commitSha ?? null,
    );

    const { runId: _auditRunId, ...auditSummary } = auditResult;
    void _auditRunId;
    return c.json({ data: { runId, ...auditSummary } });
  } catch (error: any) {
    await db(
      `UPDATE qa_audit_runs
       SET status = 'failed', completed_at = NOW(), summary_json = $2::jsonb
       WHERE id = $1`,
      [runId, JSON.stringify({ error: error.message ?? String(error) })],
    );
    return c.json({ error: error.message ?? 'Erro ao executar QA' }, 500);
  }
});

qaRoutes.get('/runs', requireAuth, async (c) => {
  const user = c.get('user');
  const limit = Math.min(Number(c.req.query('limit') ?? '20'), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? '0'), 0);
  const db = await getRawSql(c.env);

  const result = await db(
    `SELECT id, trigger_source, commit_sha, deploy_url, environment, status,
            started_at, completed_at, summary_json, created_at
     FROM qa_audit_runs
     WHERE organization_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [user.organizationId, limit, offset],
  );
  return c.json({ data: { runs: result.rows ?? [] } });
});

qaRoutes.get('/runs/:id/findings', requireAuth, async (c) => {
  const user = c.get('user');
  const runId = c.req.param('id');
  const severity = c.req.query('severity');
  const db = await getRawSql(c.env);

  const params: unknown[] = [runId, user.organizationId];
  let where = `WHERE run_id = $1 AND organization_id = $2`;
  if (severity) {
    params.push(severity);
    where += ` AND severity = $${params.length}`;
  }

  const result = await db(
    `SELECT id, run_id, route, finding_type, severity, description,
            evidence_r2_key, diff_percentage, metadata, detected_at
     FROM qa_audit_findings
     ${where}
     ORDER BY
       CASE severity WHEN 'critical' THEN 0 WHEN 'major' THEN 1 ELSE 2 END,
       detected_at DESC`,
    params,
  );
  return c.json({ data: { findings: result.rows ?? [] } });
});

qaRoutes.get('/findings/recent', requireAuth, async (c) => {
  const user = c.get('user');
  const limit = Math.min(Number(c.req.query('limit') ?? '50'), 200);
  const db = await getRawSql(c.env);

  const result = await db(
    `SELECT f.id, f.run_id, f.route, f.finding_type, f.severity, f.description,
            f.evidence_r2_key, f.diff_percentage, f.metadata, f.detected_at,
            r.commit_sha, r.environment
     FROM qa_audit_findings f
     JOIN qa_audit_runs r ON r.id = f.run_id
     WHERE f.organization_id = $1
     ORDER BY
       CASE f.severity WHEN 'critical' THEN 0 WHEN 'major' THEN 1 ELSE 2 END,
       f.detected_at DESC
     LIMIT $2`,
    [user.organizationId, limit],
  );
  return c.json({ data: { findings: result.rows ?? [] } });
});

qaRoutes.post('/runs/:id/cancel', requireAuth, async (c) => {
  const user = c.get('user');
  const runId = c.req.param('id');
  const db = await getRawSql(c.env);

  const result = await db(
    `UPDATE qa_audit_runs
     SET status = 'cancelled', completed_at = NOW()
     WHERE id = $1 AND organization_id = $2 AND status IN ('running', 'pending')
     RETURNING id`,
    [runId, user.organizationId],
  );

  if (!result.rows?.length) {
    return c.json({ error: 'Run não encontrado ou já finalizado' }, 404);
  }

  return c.json({ data: { runId, status: 'cancelled' } });
});

void CRITICAL_ROUTES;
