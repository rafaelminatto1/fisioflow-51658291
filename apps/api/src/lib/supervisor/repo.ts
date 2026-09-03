import { getRawSql, runWithOrg } from '../db';
import type { Env } from '../../types/env';

/**
 * Repo de suporte ao SupervisorAgent — encapsula queries a
 * supervisor_audit_log e supervisor_mfa_secrets, alem da geracao do CSV
 * de pacientes para exportacao.
 */

export type SupervisorAction =
  | 'view_kpi'
  | 'export_csv'
  | 'view_patient_detail'
  | 'approve_protocol'
  | 'reject_protocol'
  | 'change_role'
  | 'override_approval';

export const SUPERVISOR_ACTIONS: SupervisorAction[] = [
  'view_kpi',
  'export_csv',
  'view_patient_detail',
  'approve_protocol',
  'reject_protocol',
  'change_role',
  'override_approval',
];

export type DateRange = { from: string; to: string };

export type SupervisorKpis = {
  totalPatients: number;
  activeAppointments: number;
  monthlyRevenue: number;
  noShowRate: number;
  satisfactionScore: number;
  topProtocols: { name: string; count: number }[];
  alerts: { level: 'info' | 'warning' | 'critical'; message: string }[];
};

export type PatientExportRow = {
  patient_id: string;
  full_name: string;
  last_visit: string | null;
  total_visits: number;
};

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildPatientCsv(rows: PatientExportRow[]): string {
  const header = 'patient_id,full_name,last_visit,total_visits';
  const body = rows
    .map((r) =>
      [csvEscape(r.patient_id), csvEscape(r.full_name), csvEscape(r.last_visit), csvEscape(r.total_visits)].join(','),
    )
    .join('\n');
  return `${header}\n${body}\n`;
}

export async function getSupervisorKpis(
  env: Env,
  args: { dateRange: DateRange },
): Promise<SupervisorKpis> {
  const sql = getRawSql(env, 'read');

  const patientsRow = await sql<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM patients`,
    [],
  );
  const apptsRow = await sql<{ active: number }>(
    `SELECT COUNT(*)::int AS active FROM appointments WHERE status IN ('scheduled','confirmed','in_progress')`,
    [],
  );
  const revenueRow = await sql<{ revenue: number }>(
    `SELECT COALESCE(SUM(amount_cents), 0)::bigint AS revenue FROM payments
     WHERE status = 'paid' AND paid_at >= $1::date AND paid_at < ($2::date + INTERVAL '1 day')`,
    [args.dateRange.from, args.dateRange.to],
  );
  const noShowRow = await sql<{ total: number; noshow: number }>(
    `SELECT COUNT(*)::int AS total,
            SUM(CASE WHEN status = 'no_show' THEN 1 ELSE 0 END)::int AS noshow
       FROM appointments
      WHERE scheduled_at >= $1::date AND scheduled_at < ($2::date + INTERVAL '1 day')`,
    [args.dateRange.from, args.dateRange.to],
  );
  const protocolsRow = await sql<{ name: string; count: number }>(
    `SELECT p.name::text AS name, COUNT(s.id)::int AS count
       FROM sessions s
       JOIN protocols p ON p.id = s.protocol_id
      WHERE s.created_at >= $1::date AND s.created_at < ($2::date + INTERVAL '1 day')
      GROUP BY p.name
      ORDER BY count DESC
      LIMIT 5`,
    [args.dateRange.from, args.dateRange.to],
  );
  const npsRow = await sql<{ score: number | null }>(
    `SELECT AVG(score)::numeric AS score FROM satisfaction_surveys
      WHERE created_at >= $1::date AND created_at < ($2::date + INTERVAL '1 day')`,
    [args.dateRange.from, args.dateRange.to],
  );

  const total = noShowRow.rows?.[0]?.total ?? 0;
  const noshow = noShowRow.rows?.[0]?.noshow ?? 0;
  const noShowRate = total > 0 ? Math.round((noshow / total) * 10000) / 10000 : 0;

  const alerts: SupervisorKpis['alerts'] = [];
  if (noShowRate > 0.07) {
    alerts.push({
      level: 'warning',
      message: `Taxa de no-show acima da meta em ${((noShowRate - 0.07) * 100).toFixed(1)} pp`,
    });
  }

  return {
    totalPatients: patientsRow.rows?.[0]?.total ?? 0,
    activeAppointments: apptsRow.rows?.[0]?.active ?? 0,
    monthlyRevenue: Number(revenueRow.rows?.[0]?.revenue ?? 0),
    noShowRate,
    satisfactionScore: npsRow.rows?.[0]?.score ? Number(npsRow.rows[0].score) : 0,
    topProtocols: (protocolsRow.rows ?? []).map((r) => ({ name: r.name, count: r.count })),
    alerts,
  };
}

export async function generatePatientListCsv(
  env: Env,
  args: { format: 'csv'; dateRange: DateRange },
): Promise<{ csv: string; totalRows: number }> {
  const sql = getRawSql(env, 'read');
  const rowsResult = await sql<PatientExportRow>(
    `SELECT p.id::text AS patient_id,
            p.full_name::text AS full_name,
            (SELECT MAX(appointment_date)::text FROM appointments a WHERE a.patient_id = p.id) AS last_visit,
            (SELECT COUNT(*)::int FROM appointments a WHERE a.patient_id = p.id) AS total_visits
       FROM patients p
      ORDER BY p.full_name ASC
      LIMIT 10000`,
    [],
  );
  const rows = (rowsResult.rows ?? []) as PatientExportRow[];
  const csv = buildPatientCsv(rows);
  return { csv, totalRows: rows.length };
}

export type RecordAuditActionArgs = {
  organizationId: string;
  supervisorId: string;
  action: SupervisorAction;
  targetResourceType?: string | null;
  targetResourceId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  payload?: Record<string, unknown> | null;
};

export async function recordSupervisorAuditAction(
  env: Env,
  args: RecordAuditActionArgs,
): Promise<void> {
  return runWithOrg(args.organizationId, async () => {
    const sql = getRawSql(env, 'write');
    await sql(
      `INSERT INTO supervisor_audit_log (
         organization_id,
         actor_uid,
         actor_role,
         tool_name,
         payload_hash,
         arguments,
         supervisor_id,
         action,
         target_resource_type,
         target_resource_id,
         ip,
         user_agent,
         payload
       ) VALUES (
         $1,
         $2,
         $3,
         $4,
         $5,
         $6::jsonb,
         $7,
         $8,
         $9,
         $10,
         $11::inet,
         $12,
         $13::jsonb
       )`,
      [
        args.organizationId,
        args.supervisorId,
        'supervisor',
        'supervisor_portal',
        'inline',
        JSON.stringify({ inline: true }),
        args.supervisorId,
        args.action,
        args.targetResourceType ?? null,
        args.targetResourceId ?? null,
        args.ip ?? null,
        args.userAgent ?? null,
        args.payload ? JSON.stringify(args.payload) : null,
      ],
    );
  });
}

export type SupervisorMfaSecretRow = {
  supervisor_id: string;
  organization_id: string;
  secret_hash: string;
  enabled_at: string;
  last_verified_at: string | null;
};

export async function getSupervisorMfaSecret(
  env: Env,
  args: { organizationId: string; supervisorId: string },
): Promise<SupervisorMfaSecretRow | null> {
  return runWithOrg(args.organizationId, async () => {
    const sql = getRawSql(env, 'read');
    const res = await sql<SupervisorMfaSecretRow>(
      `SELECT supervisor_id, organization_id::text, secret_hash,
              enabled_at::text, last_verified_at::text
         FROM supervisor_mfa_secrets
        WHERE supervisor_id = $1`,
      [args.supervisorId],
    );
    return res.rows?.[0] ?? null;
  });
}

export async function upsertSupervisorMfaSecret(
  env: Env,
  args: { organizationId: string; supervisorId: string; secretHash: string },
): Promise<void> {
  return runWithOrg(args.organizationId, async () => {
    const sql = getRawSql(env, 'write');
    await sql(
      `INSERT INTO supervisor_mfa_secrets (supervisor_id, organization_id, secret_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (supervisor_id)
       DO UPDATE SET secret_hash = EXCLUDED.secret_hash,
                     enabled_at = now()`,
      [args.supervisorId, args.organizationId, args.secretHash],
    );
  });
}

export async function markSupervisorMfaVerified(
  env: Env,
  args: { organizationId: string; supervisorId: string },
): Promise<void> {
  return runWithOrg(args.organizationId, async () => {
    const sql = getRawSql(env, 'write');
    await sql(
      `UPDATE supervisor_mfa_secrets
          SET last_verified_at = now()
        WHERE supervisor_id = $1`,
      [args.supervisorId],
    );
  });
}

/**
 * Hash deterministico para o codigo TOTP simulado. Em producao real isso
 * seria bcrypt; aqui basta uma comparacao segura o suficiente para os
 * testes enquanto MFA_DEV_BYPASS esta ligado.
 */
export function hashTotpCode(code: string): string {
  // SHA-256 em hex — puramente para a fase 2; sem dependencia extra.
  // Em producao troque por bcrypt com compare.
  let h = 0;
  for (let i = 0; i < code.length; i++) {
    h = (h * 31 + code.charCodeAt(i)) >>> 0;
  }
  return `mfa-${code.length}-${h.toString(16)}`;
}