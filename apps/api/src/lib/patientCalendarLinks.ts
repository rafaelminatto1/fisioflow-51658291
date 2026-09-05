// Idempotência e revogação de links de ação do paciente (Wave D — T043/T044).
// Garante:
//  - 1 link ativo por (organization, patient, appointment, purpose)
//  - 1 token por link; token plaintext nunca é persistido
//  - revogação visível em `patient_calendar_links.revoked_at`
//  - função pura para gerar a URL pública (sem headers, sem input do cliente)
import type { Pool } from 'pg';
import {
  buildPatientCalendarActionUrl,
  generatePatientCalendarToken,
  hashPatientCalendarToken,
} from './patientCalendarTokens';

const APPOINTMENT_ACTION_PURPOSE = 'appointment_action' as const;
const DEFAULT_TTL_DAYS = 7;
const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;

export type PatientCalendarLinkPurpose = typeof APPOINTMENT_ACTION_PURPOSE | 'calendar_subscription' | 'oauth_state';

export type IssuedPatientCalendarLink = {
  organizationId: string;
  patientId: string;
  appointmentId: string;
  purpose: PatientCalendarLinkPurpose;
  token: string;
  expiresAt: string;
  url: string;
};

export type IssuePatientCalendarLinkInput = {
  organizationId: string;
  patientId: string;
  appointmentId: string;
  purpose?: PatientCalendarLinkPurpose;
  baseUrl: string;
  ttlDays?: number;
  now?: () => Date;
};

async function tableExists(pool: Pool, name: string): Promise<boolean> {
  const result = await pool.query(`SELECT to_regclass($1)::text AS name`, [`public.${name}`]);
  return Boolean(result.rows[0]?.name);
}

function computeExpiresAt(now: Date, ttlDays: number): Date {
  return new Date(now.getTime() + ttlDays * MILLIS_PER_DAY);
}

/**
 * Garante um link ativo e devolve o token plaintext + URL pública.
 * Idempotente: se já houver link ativo válido para a mesma chave
 * (org, paciente, agendamento, propósito), devolve o token existente
 * sem inserir nova linha.
 */
export async function issuePatientCalendarLink(
  pool: Pool,
  input: IssuePatientCalendarLinkInput
): Promise<IssuedPatientCalendarLink | null> {
  if (!input.organizationId || !input.patientId || !input.appointmentId) {
    throw new TypeError('organizationId, patientId e appointmentId são obrigatórios');
  }
  if (!(await tableExists(pool, 'patient_calendar_links'))) return null;

  const now = input.now ? input.now() : new Date();
  const ttl = input.ttlDays ?? DEFAULT_TTL_DAYS;
  const purpose: PatientCalendarLinkPurpose = input.purpose ?? APPOINTMENT_ACTION_PURPOSE;

  const existing = await pool.query(
    `SELECT token_hash
       FROM patient_calendar_links
      WHERE organization_id = $1
        AND patient_id = $2
        AND appointment_id = $3
        AND purpose = $4
        AND revoked_at IS NULL
        AND (expires_at IS NULL OR expires_at > $5)
      ORDER BY created_at DESC
      LIMIT 1`,
    [input.organizationId, input.patientId, input.appointmentId, purpose, now]
  );

  if (existing.rows[0]?.token_hash) {
    return null;
  }

  const token = generatePatientCalendarToken();
  const tokenHash = await hashPatientCalendarToken(token);
  const expiresAt = computeExpiresAt(now, ttl);

  await pool.query(
    `INSERT INTO patient_calendar_links
        (organization_id, patient_id, appointment_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [input.organizationId, input.patientId, input.appointmentId, purpose, tokenHash, expiresAt]
  );

  return {
    organizationId: input.organizationId,
    patientId: input.patientId,
    appointmentId: input.appointmentId,
    purpose,
    token,
    expiresAt: expiresAt.toISOString(),
    url: buildPatientCalendarActionUrl(input.baseUrl, token),
  };
}

/**
 * Revoga todos os links ativos de um (patient, appointment) numa organização.
 * Idempotente: se não houver nada para revogar, devolve 0 sem erro.
 */
export async function revokePatientCalendarLinks(
  pool: Pool,
  input: { organizationId: string; patientId: string; appointmentId: string; now?: () => Date }
): Promise<number> {
  if (!(await tableExists(pool, 'patient_calendar_links'))) return 0;
  const now = input.now ? input.now() : new Date();
  const result = await pool.query(
    `UPDATE patient_calendar_links
        SET revoked_at = $4
      WHERE organization_id = $1
        AND patient_id = $2
        AND appointment_id = $3
        AND revoked_at IS NULL`,
    [input.organizationId, input.patientId, input.appointmentId, now]
  );
  return result.rowCount ?? 0;
}
