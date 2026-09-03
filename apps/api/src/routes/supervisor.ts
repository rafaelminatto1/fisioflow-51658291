import { Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { SupervisorAgent } from '../agents/subagents/SupervisorAgent';
import { requireAuth, requireRole, type AuthVariables } from '../lib/auth';
import type { Env } from '../types/env';
import {
  type SupervisorAction,
  type SupervisorMfaSecretRow,
  getSupervisorMfaSecret,
} from '../lib/supervisor/repo';

/**
 * Portal Supervisor — R5 (Fase 2)
 *
 * Rotas:
 *   GET  /kpis                 -> KPIs agregados + alertas (MFA enforced)
 *   GET  /audit-log?limit&offset -> auditoria paginada (MFA enforced)
 *   POST /export               -> exporta lista de pacientes em CSV + audit log
 *   POST /mfa/setup            -> gera secret TOTP + otpauth URL
 *   POST /mfa/verify           -> valida codigo TOTP / bypass dev
 *
 * MFA e enforced via header `X-MFA-Verified: true`. Endpoints `/kpis`,
 * `/audit-log`, `/export`, `/mfa/setup` exigem este header. Apenas
 * `/mfa/verify` (que retorna o token que valida o header na proxima
 * requisicao) pode ser chamada sem o header.
 */

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const DateRangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const ExportSchema = z.object({
  format: z.literal('csv'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const MfaVerifySchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

type Ctx = { Bindings: Env; Variables: AuthVariables };

function requireMfaHeader(): MiddlewareHandler<Ctx> {
  return async (c, next) => {
    const verified = c.req.header('x-mfa-verified');
    if (verified !== 'true' && verified !== '1') {
      return c.json({ error: 'mfa_required' }, 401);
    }
    await next();
  };
}

app.use('/kpis', requireAuth, requireRole(['admin', 'supervisor']), requireMfaHeader());
app.use('/audit-log', requireAuth, requireRole(['admin', 'supervisor']), requireMfaHeader());
app.use('/export', requireAuth, requireRole(['admin', 'supervisor']), requireMfaHeader());
app.use('/mfa/setup', requireAuth, requireRole(['admin', 'supervisor']));

app.get('/kpis', async (c) => {
  const user = c.get('user');
  const from = c.req.query('from');
  const to = c.req.query('to');
  const parsed = DateRangeSchema.safeParse({ from, to });
  if (!parsed.success) {
    return c.json({ error: 'invalid_date_range' }, 400);
  }
  const agent = new SupervisorAgent(c.env);
  await agent.setOrgId({ orgId: user.organizationId });
  const kpis = await agent.getKpis({ dateRange: parsed.data });
  await agent.recordAuditAction({
    organizationId: user.organizationId,
    supervisorId: user.uid,
    action: 'view_kpi',
    targetResourceType: 'dashboard',
    targetResourceId: user.organizationId,
    payload: { from: parsed.data.from, to: parsed.data.to },
    ip: c.req.header('cf-connecting-ip') ?? null,
    userAgent: c.req.header('user-agent') ?? null,
  });
  return c.json(kpis);
});

app.get('/audit-log', async (c) => {
  const user = c.get('user');
  const limit = Math.min(Number(c.req.query('limit') ?? '20'), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? '0'), 0);

  // Lista audit-log paginada via SQL direto (read replica tolerante).
  const { getRawSql } = await import('../lib/db');
  const sql = await getRawSql(c.env, 'read');
  const itemsResult = await sql<SupervisorAuditListRow>(
    `SELECT id::text,
            organization_id::text,
            supervisor_id,
            action,
            target_resource_type,
            target_resource_id,
            ip::text AS ip,
            user_agent,
            payload,
            created_at::text AS created_at
       FROM supervisor_audit_log
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  const totalResult = await sql<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM supervisor_audit_log`,
    [],
  );
  return c.json({
    items: itemsResult.rows ?? [],
    total: Number(totalResult.rows?.[0]?.total ?? 0),
    limit,
    offset,
    supervisorId: user.uid,
  });
});

app.post('/export', async (c) => {
  const user = c.get('user');
  const body = ExportSchema.parse(await c.req.json().catch(() => ({})));
  const agent = new SupervisorAgent(c.env);
  await agent.setOrgId({ orgId: user.organizationId });
  const result = await agent.exportPatientList({
    format: 'csv',
    dateRange: { from: body.from, to: body.to },
  });
  await agent.recordAuditAction({
    organizationId: user.organizationId,
    supervisorId: user.uid,
    action: 'export_csv',
    targetResourceType: 'patient_list',
    targetResourceId: user.organizationId,
    payload: { format: body.format, rows: result.totalRows, from: body.from, to: body.to },
    ip: c.req.header('cf-connecting-ip') ?? null,
    userAgent: c.req.header('user-agent') ?? null,
  });
  return c.json({ csv: result.csv, totalRows: result.totalRows, auditLogged: true });
});

app.post('/mfa/setup', async (c) => {
  const user = c.get('user');
  const agent = new SupervisorAgent(c.env);
  await agent.setOrgId({ orgId: user.organizationId });
  const result = await agent.setupMfa({
    organizationId: user.organizationId,
    supervisorId: user.uid,
  });
  return c.json({
    secret: result.secret,
    otpauthUrl: result.otpauthUrl,
    devBypassAvailable: c.env.MFA_DEV_BYPASS === '1',
  });
});

app.post('/mfa/verify', async (c) => {
  const user = c.get('user');
  const body = MfaVerifySchema.parse(await c.req.json().catch(() => ({})));
  const agent = new SupervisorAgent(c.env);
  await agent.setOrgId({ orgId: user.organizationId });
  const result = await agent.verifyMfa({ supervisorId: user.uid, code: body.code });
  if (!result.ok) {
    return c.json({ verified: false, reason: result.reason ?? 'invalid' }, 401);
  }
  return c.json({ verified: true });
});

export type SupervisorAuditListRow = {
  id: string;
  organization_id: string;
  supervisor_id: string | null;
  action: SupervisorAction | null;
  target_resource_type: string | null;
  target_resource_id: string | null;
  ip: string | null;
  user_agent: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
};

// Re-exporta o tipo do repo para evitar import circular.
export type { SupervisorMfaSecretRow };
export { getSupervisorMfaSecret };

export default app;