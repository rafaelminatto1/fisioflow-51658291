// Repositório concreto para o Calendar Action Hub do paciente (Wave A).
// Monta `patient_calendar_links` e `appointments` via pool Neon com RLS por
// organização. A listagem de subscription filtra agendamentos futuros.
import { createPool } from './db';
import type { Env } from '../types/env';
import { createPatientCalendarService } from './patientCalendarService';
import { hashPatientCalendarToken } from './patientCalendarTokens';
import type {
  PatientCalendarAppointment,
  PatientCalendarLink,
  PatientCalendarRepository,
} from './patientCalendarService';

type Pool = ReturnType<typeof createPool>;

async function hasTable(pool: Pool, tableName: string): Promise<boolean> {
  const result = await pool.query(`SELECT to_regclass($1)::text AS name`, [`public.${tableName}`]);
  return Boolean(result.rows[0]?.name);
}

function mapLink(row: Record<string, unknown>): PatientCalendarLink {
  return {
    organizationId: String(row.organization_id ?? ''),
    patientId: String(row.patient_id ?? ''),
    appointmentId: row.appointment_id ? String(row.appointment_id) : null,
    purpose: String(row.purpose ?? 'appointment_action') as PatientCalendarLink['purpose'],
    expiresAt: (row.expires_at as Date | null) ?? null,
    revokedAt: (row.revoked_at as Date | null) ?? null,
  };
}

function mapAppointment(row: Record<string, unknown>): PatientCalendarAppointment {
  const startsAt = row.starts_at ? String(row.starts_at) : '';
  const endsAt = row.ends_at ? String(row.ends_at) : '';
  const kind = String(row.appointment_kind ?? '').toLowerCase();
  return {
    organizationId: String(row.organization_id ?? ''),
    patientId: String(row.patient_id ?? ''),
    appointmentId: String(row.appointment_id ?? row.id ?? ''),
    eventUid: String(
      row.event_uid ?? `${row.organization_id ?? ''}:${row.appointment_id ?? row.id ?? ''}`
    ),
    clinicName: 'Mooca Fisio',
    professionalName: row.professional_name ? String(row.professional_name) : 'Fisioterapeuta',
    appointmentKind: kind === 'avaliacao' || kind === 'avaliação' ? 'avaliação' : 'sessão',
    startsAt,
    endsAt,
    timezone: 'America/Sao_Paulo',
    address: row.address ? String(row.address) : null,
    cancelled: /cancelado|cancelled/.test(String(row.apt_status ?? '').toLowerCase()),
    automatic: null,
  };
}

const CANCELLED_STATUSES =
  "'cancelado','cancelled','atendido','avaliacao','completed','realizado','concluido','faltou'";

export function createPatientCalendarRepository(pool: Pool): PatientCalendarRepository {
  return {
    async findLinkByHash(tokenHash: string): Promise<PatientCalendarLink | null> {
      if (!(await hasTable(pool, 'patient_calendar_links'))) return null;
      const result = await pool.query(
        `SELECT id, organization_id, patient_id, appointment_id, purpose,
                expires_at, revoked_at
         FROM patient_calendar_links
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );
      return result.rows[0] ? mapLink(result.rows[0]) : null;
    },

    async findAppointmentForLink(
      link: PatientCalendarLink
    ): Promise<PatientCalendarAppointment | null> {
      if (link.purpose !== 'appointment_action' || !link.appointmentId) return null;
      if (!(await hasTable(pool, 'appointments'))) return null;
      const result = await pool.query(
        `SELECT
           a.organization_id,
           a.patient_id,
           a.id AS appointment_id,
           COALESCE(tp.full_name, tp.name, 'Fisioterapeuta') AS professional_name,
           (a.date || 'T' || COALESCE(a.start_time, '09:00')) AS starts_at,
           (a.date || 'T' || COALESCE(a.end_time, a.start_time, '09:00')) AS ends_at,
           a.status AS apt_status,
           a.notes AS address,
           CASE WHEN LOWER(a.type) IN ('avaliacao','avaliação') THEN 'avaliação'
                ELSE 'sessão' END AS appointment_kind
         FROM appointments a
         LEFT JOIN profiles tp ON tp.id = a.therapist_id
         WHERE a.id = $1
         LIMIT 1`,
        [link.appointmentId]
      );
      return result.rows[0] ? mapAppointment(result.rows[0]) : null;
    },

    async findAppointmentsForSubscription(
      link: PatientCalendarLink
    ): Promise<PatientCalendarAppointment[]> {
      if (!(await hasTable(pool, 'appointments'))) return [];
      const result = await pool.query(
        `SELECT
           a.organization_id,
           a.patient_id,
           a.id AS appointment_id,
           COALESCE(tp.full_name, tp.name, 'Fisioterapeuta') AS professional_name,
           (a.date || 'T' || COALESCE(a.start_time, '09:00')) AS starts_at,
           (a.date || 'T' || COALESCE(a.end_time, a.start_time, '09:00')) AS ends_at,
           a.status AS apt_status,
           a.notes AS address,
           CASE WHEN LOWER(a.type) IN ('avaliacao','avaliação') THEN 'avaliação'
                ELSE 'sessão' END AS appointment_kind
         FROM appointments a
         LEFT JOIN profiles tp ON tp.id = a.therapist_id
         WHERE a.organization_id = $1 AND a.patient_id = $2
           AND COALESCE(a.status::text, 'agendado') NOT IN (${CANCELLED_STATUSES})
         ORDER BY a.date ASC, a.start_time ASC
         LIMIT 500`,
        [link.organizationId, link.patientId]
      );
      return result.rows.map((row: Record<string, unknown>) =>
        mapAppointment({
          ...row,
          event_uid: `fisioflow:${link.organizationId}:${String(row.appointment_id ?? '')}`,
        })
      );
    },
  };
}

/** Monta repositório + service + rotas com o pool do Env. */
export function createPublicPatientCalendarApp(env: Env) {
  const pool = createPool(env);
  const repository = createPatientCalendarRepository(pool);
  const service = createPatientCalendarService(repository);
  return { pool, repository, service };
}

export { hashPatientCalendarToken };
