// Consumidor de sync automático de calendário (Wave E — T054).
// Agenda: todo dia às 07:00 (Task Scheduler / cron), executa:
//  1. Busca pacientes com mode='google' + status='active' + consented_at preenchido
//  2. Para cada paciente, sincroniza eventos Google Calendar dos últimos 30 dias
//  3. Atualiza eventos existentes (upsert) e remove eventos cancelados
//  4. Telemetria sem PII (apenas org_id, patient_id, counts)
import { Hono } from 'hono';
import { createPool } from '../lib/db';
import { upsertGoogleCalendarEvent, revokeGoogleCalendarEvent, mapGoogleEventToAppointment } from '../lib/googleCalendarEvents';
import type { Env } from '../types/env';

export const patientCalendarSyncRoutes = new Hono<{ Bindings: Env }>();

// Status que significam "o atendimento nao acontece" e cujo evento precisa sair
// do Google Calendar do paciente. Uma unica lista alimenta a consulta e a
// checagem em JS: quando eram duas, elas divergiram — a consulta filtrava os
// cancelados fora e a checagem nunca via nenhum.
const CANCELLED_STATUSES: readonly string[] = ['cancelado', 'cancelled'];

// Endpoint POST /api/patient/calendar/sync — trigger manual ou agendado
patientCalendarSyncRoutes.post('/sync', async (c) => {
  const pool = createPool(c.env);

  // Busca pacientes com sync automática Google ativa
  const patientsRes = await pool.query(
    `SELECT p.id AS patient_id, p.full_name, pr.organization_id, pr.mode, pr.status,
            pr.consented_at, pr.revoked_at,
            COUNT(a.id) AS appointment_count
     FROM patients p
     JOIN patient_calendar_preferences pr ON pr.patient_id = p.id AND pr.mode = 'google' AND pr.status = 'active' AND pr.revoked_at IS NULL
     LEFT JOIN appointments a ON a.patient_id = p.id AND a.status::text IN ('agendado','atendido','realizado','concluido')
     GROUP BY p.id, p.full_name, pr.organization_id, pr.mode, pr.status, pr.consented_at, pr.revoked_at
     HAVING pr.consented_at IS NOT NULL
  `
  );

  const patients = patientsRes.rows;
  const results = {
    patientsSync: 0,
    eventsCreated: 0,
    eventsUpdated: 0,
    eventsRevoked: 0,
    errors: 0,
  };

  for (const patient of patients) {
    try {
      const orgId = patient.organization_id;
      const patientId = patient.patient_id;

      // Busca eventos Google Calendar dos últimos 30 dias via Google API
      // (Aqui simplificamos: usamos a lista de agendamentos do paciente)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const appointmentsRes = await pool.query(
        `SELECT a.id AS appointment_id, a.date, a.start_time, a.end_time, a.status AS apt_status,
                COALESCE(tp.full_name, tp.name, 'Fisioterapeuta') AS professional_name,
                a.notes AS address
         FROM appointments a
         LEFT JOIN profiles tp ON tp.id = a.therapist_id
         WHERE a.patient_id = $1
           AND a.date >= $2
         ORDER BY a.date ASC, a.start_time ASC`,
        [patientId, thirtyDaysAgo]
      );

      const appointments = appointmentsRes.rows;

      for (const apt of appointments) {
        // Gera event_uid idempotente: google:{org}:{apt.id}:{date}:{start}
        const eventUid = `google:${orgId}:${apt.appointment_id}:${apt.date}:${apt.start_time || '09:00'}`;

        // Se o agendamento for cancelado, marca evento como revogado.
        // A segunda metade da condicao repetia 'cancelado' em vez de 'cancelled',
        // mas o ramo era inalcancavel de qualquer jeito: a consulta acima
        // descartava os cancelados antes de chegar aqui.
        if (CANCELLED_STATUSES.includes(String(apt.apt_status))) {
          const revokeResult = await revokeGoogleCalendarEvent(pool as any, {
            organizationId: orgId,
            patientId,
            appointmentId: apt.appointment_id,
            eventUid,
          });
          if (revokeResult.action === 'revoked') {
            results.eventsRevoked += 1;
          }
          continue;
        }

        // Sincroniza o evento (upsert)
        const mapResult = mapGoogleEventToAppointment({
          uid: `google-event-${apt.appointment_id}@calendar.moocafisio.com.br`,
          start: { dateTime: `${apt.date}T${apt.start_time || '09:00'}-03:00` },
          end: { dateTime: `${apt.date}T${apt.end_time || '09:00'}-03:00` },
        });

        const upsertResult = await upsertGoogleCalendarEvent(pool as any, {
          organizationId: orgId,
          patientId,
          appointmentId: apt.appointment_id,
          eventUid,
          summary: `Sessão de fisioterapia - ${mapResult.clinicName}`,
          start: mapResult.startsAt,
          end: mapResult.endsAt,
          status: 'agendado',
          description: undefined, // NUNCA incluímos descrição livre com dados sensíveis
          location: mapResult.location,
        });

        if (upsertResult.action === 'created') {
          results.eventsCreated += 1;
        } else if (upsertResult.action === 'updated') {
          results.eventsUpdated += 1;
        }
      }

      results.patientsSync += 1;
    } catch (err) {
      console.error(`[Sync] Erro ao sincronizar paciente ${patient.patient_id}:`, err);
      results.errors += 1;
    }
  }

  return c.json(results);
});

// Endpoint GET /api/patient/calendar/sync-status — status resumido
patientCalendarSyncRoutes.get('/sync-status', async (c) => {
  const pool = createPool(c.env);

  const statusRes = await pool.query(`
    SELECT pr.mode, pr.status, pr.consented_at,
           COUNT(DISTINCT p.id) AS patient_count
    FROM patients p
    JOIN patient_calendar_preferences pr ON pr.patient_id = p.id
    WHERE pr.mode = 'google' AND pr.status = 'active' AND pr.revoked_at IS NULL
    AND pr.consented_at IS NOT NULL
    GROUP BY pr.mode, pr.status, pr.consented_at
  `);

  return c.json({ patientsWithGoogleSync: statusRes.rows });
});