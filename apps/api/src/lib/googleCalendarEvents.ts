// Idempotência de eventos Google Calendar (Wave E — T052).
// Garante que, ao sincronizar eventos para um paciente/agendamento,
// um novo evento só seja criado se não existir um já associado ao mesmo
// appointment_id, e que exclusões também sejam idempotentes (soft-delete).
import type { Pool } from 'pg';
import type { Env } from '../types/env';

const SYNC_SOURCE = 'google' as const;

// Mapeamento de status do Google → status interno
const GOOGLE_STATUS_MAP = {
  'confirmed': 'agendado',
  'cancelled': 'cancelado',
  'tentative': 'pendente',
  'unknown': 'pendente',
} as const;

// Insere/atualiza um evento de calendar do paciente mantendo idempotência.
// Se já houver evento para (org, patient, appointment) com o mesmo event_uid,
// atualiza apenas os campos sensíveis; caso contrário, insere novo.
export async function upsertGoogleCalendarEvent(
  pool: Pool,
  input: {
    organizationId: string;
    patientId: string;
    appointmentId: string;
    eventUid: string;
    summary: string;
    start: string; // ISO string ou formato IANA
    end: string;
    status: string;
    description?: string;
    location?: string;
  }
): Promise<{ action: 'created' | 'updated'; eventId: string }> {
  const { organizationId, patientId, appointmentId, eventUid, summary, start, end, status, description, location } = input;

  // 1. Tenta encontrar evento existente com o mesmo event_uid (idempotência)
  const existing = await pool.query(
    `SELECT id, provider, status, synced_at, external_event_id
       FROM patient_calendar_events
      WHERE organization_id = $1
        AND patient_id = $2
        AND appointment_id = $3
        AND provider = 'google'
        AND event_uid = $4
        AND revoked_at IS NULL`,
    [organizationId, patientId, appointmentId, eventUid]
  );

  const now = new Date();

  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    // Atualiza status/description/location se mudou
    const updateFields: string[] = [];
    const updateVals: (string | Date)[] = [];

    if (row.status !== status) {
      updateFields.push(`status = $${updateFields.length + 1}`);
      updateVals.push(status);
    }
    if (row.description !== description) {
      updateFields.push(`description = $${updateFields.length + 1}`);
      updateVals.push(description ?? null);
    }
    if (row.location !== location) {
      updateFields.push(`location = $${updateFields.length + 1}`);
      updateVals.push(location ?? null);
    }
    if (row.status === 'agendado' && status === 'cancelado') {
      updateFields.push(`revoked_at = NOW()`);
    }

    if (updateFields.length > 0) {
      updateVals.push(row.id);
      await pool.query(
        `UPDATE patient_calendar_events
            SET ${updateFields.join(', ')}
          WHERE id = $${updateFields.length + 1}`,
        updateVals
      );
      return { action: 'updated', eventId: row.id };
    }
    return { action: 'no-change', eventId: row.id };
  }

  // 2. Insere novo evento (idempotente por event_uid + appointment)
  const externalEventId = `google:${organizationId}:${appointmentId}:${eventUid}`;

  await pool.query(
    `INSERT INTO patient_calendar_events
        (organization_id, patient_id, appointment_id, provider, event_uid,
         summary, start, end, status, description, location, source_version, sync_status)
     VALUES ($1, $2, $3, 'google', $4, $5, $6, $7, $8, $9, $10, 'google_v1', 'pending')
     ON CONFLICT (organization_id, appointment_id, provider, event_uid)
     DO UPDATE SET
        summary = EXCLUDED.summary,
        start = EXCLUDED.start,
        end = EXCLUDED.end,
        status = EXCLUDED.status,
        description = EXCLUDED.description,
        location = EXCLUDED.location,
        synced_at = NOW(),
        source_version = 'google_v1',
        sync_status = 'pending',
        revoked_at = NULL`
    ,
    [organizationId, patientId, appointmentId, eventUid, summary, start, end, status, description ?? null, location ?? null]
  );

  // Marca como sincronizado
  await pool.query(
    `UPDATE patient_calendar_events SET sync_status = 'synced', synced_at = NOW() WHERE event_uid = $1 AND organization_id = $2 AND patient_id = $3 AND appointment_id = $4 AND provider = 'google'`,
    [eventUid, organizationId, patientId, appointmentId]
  );

  return { action: 'created', eventId: `${organizationId}:${patientId}:${appointmentId}:${eventUid}` };
}

/**
 * Marca eventos como cancelados (soft-delete) de forma idempotente.
 * Se já estiver revogado, não faz nada. Se estiver ativo, revoga.
 */
export async function revokeGoogleCalendarEvent(
  pool: Pool,
  input: {
    organizationId: string;
    patientId: string;
    appointmentId: string;
    eventUid: string;
  }
): Promise<{ action: 'revoked' | 'already_revoked' | 'not_found' }> {
  const existing = await pool.query(
    `SELECT id, sync_status, revoked_at
       FROM patient_calendar_events
      WHERE organization_id = $1
        AND patient_id = $2
        AND appointment_id = $3
        AND provider = 'google'
        AND event_uid = $4`,
    [input.organizationId, input.patientId, input.appointmentId, input.eventUid]
  );

  if (existing.rows.length === 0) return { action: 'not_found' };

  const row = existing.rows[0];
  if (row.revoked_at) return { action: 'already_revoked' };

  await pool.query(
    `UPDATE patient_calendar_events SET revoked_at = NOW(), sync_status = 'cancelled' WHERE id = $1`,
    [row.id]
  );

  return { action: 'revoked' };
}

// Constrói o objeto de evento a partir de dados do Google Calendar API
// Garante que campos sensíveis (nome paciente, ID clínica) NÃO sejam persistidos
export function mapGoogleEventToAppointment(event: any): CalendarAppointment {
  return {
    uid: event.uid ?? `google-event-${Date.now()}@calendar.moocafisio.com.br`,
    clinicName: 'Mooca Fisio',
    professionalName: '', // NUNCA viria do Google — fonte de verdade é o banco
    appointmentKind: 'sessão',
    startsAt: event.start?.dateTime ?? event.start?.date ?? '',
    endsAt: event.end?.dateTime ?? event.end?.date ?? '',
    timezone: 'America/Sao_Paulo',
    cancelled: false,
  };
}

export type { CalendarAppointment };