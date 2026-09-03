/**
 * Rotas: Recurrence (R7)
 *
 * Endpoints:
 *   POST /api/recurrence/preview       — preview de ocorrências para um RRULE
 *                                         (sem persistir). Útil para a UI
 *                                         mostrar "você terá 24 sessões".
 *   POST /api/recurrence/from-appointment
 *                                       — cria uma `recurring_series` a partir
 *                                         de um appointment existente, com
 *                                         rrule derivado do input do usuário.
 *   GET  /api/recurrence               — lista séries ativas da org.
 *   POST /api/recurrence               — cria série manual (mesmo payload
 *                                         do `recurringRoutes` legacy +
 *                                         campos R7).
 *   DELETE /api/recurrence/:id         — soft-delete (is_active=false).
 *
 * A camada de domínio (`RecurrenceAgent`) é pura e sem I/O; o agente só
 * calcula as ocorrências. Persistência fica aqui, via `createPool` +
 * `runWithOrg` (RLS pela session var `app.org_id`).
 */

import { Hono } from "hono";
import { z } from "zod";
import { createPool } from "../lib/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";
import { RecurrenceAgent, validateRRULE } from "../agents/subagents/RecurrenceAgent";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const recurrenceAgent = new RecurrenceAgent();

// --------- POST /preview ---------

const previewSchema = z.object({
  rrule: z.string().min(1, "rrule obrigatório"),
  // Aceita ISO date (YYYY-MM-DD) ou ISO datetime. dtstart também define o
  // horário aplicado a cada ocorrência.
  dtstart: z.string().min(1, "dtstart obrigatório"),
  limit: z.number().int().positive().max(365).optional(),
});

app.post("/preview", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = previewSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "payload inválido" }, 400);
  }

  const dtstart = new Date(parsed.data.dtstart);
  if (Number.isNaN(dtstart.getTime())) {
    return c.json({ error: "dtstart inválido" }, 400);
  }

  const validation = validateRRULE(parsed.data.rrule);
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }

  const result = recurrenceAgent.previewOccurrences({
    rrule: parsed.data.rrule,
    dtstart,
    limit: parsed.data.limit,
  });

  if (!result.ok) {
    return c.json({ error: result.error }, 400);
  }

  return c.json({
    data: {
      occurrences: result.occurrences,
      count: result.occurrences.length,
      seriesEndAt: validation.parsed.until,
    },
  });
});

// --------- POST /from-appointment ---------
// Cria uma recurring_series a partir de um appointment + rrule. Usa os
// dados do appointment como defaults (patient_id, therapist_id, time).

const fromAppointmentSchema = z.object({
  appointment_id: z.string().uuid("appointment_id deve ser UUID"),
  rrule: z.string().min(1, "rrule obrigatório"),
  notes: z.string().optional(),
  auto_confirm: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

app.post("/from-appointment", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => ({}));
  const parsed = fromAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "payload inválido" }, 400);
  }

  const validation = validateRRULE(parsed.data.rrule);
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }

  const pool = await createPool(c.env);
  const apptResult = await pool.query(
    `SELECT patient_id, therapist_id, appointment_date, appointment_time, duration,
            appointment_type
       FROM appointments
      WHERE id = $1 AND organization_id = $2
      LIMIT 1`,
    [parsed.data.appointment_id, user.organizationId],
  );
  const appt = apptResult.rows[0];
  if (!appt) {
    return c.json({ error: "Appointment não encontrado ou fora da org" }, 404);
  }

  const result = await pool.query(
    `INSERT INTO recurring_series
       (organization_id, patient_id, therapist_id, recurrence_type,
        recurrence_interval, recurrence_days_of_week, appointment_date,
        appointment_time, duration, appointment_type, notes, auto_confirm,
        is_active, rrule, series_end_at, created_at, updated_at)
     VALUES ($1, $2, $3, 'weekly', 1, '[]'::jsonb, $4, $5, $6, $7, $8, $9, $10,
             $11, $12, NOW(), NOW())
     RETURNING *`,
    [
      user.organizationId,
      appt.patient_id,
      appt.therapist_id,
      appt.appointment_date,
      appt.appointment_time,
      appt.duration,
      appt.appointment_type,
      parsed.data.notes ?? null,
      parsed.data.auto_confirm ?? false,
      parsed.data.is_active ?? true,
      parsed.data.rrule,
      validation.parsed.until,
    ],
  );

  return c.json({ data: result.rows[0] }, 201);
});

// --------- GET / ---------

app.get("/", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const onlyActive = c.req.query("active") === "true";
  const params: unknown[] = [user.organizationId];
  let sql =
    "SELECT id, organization_id, patient_id, therapist_id, rrule, " +
    "series_end_at, is_active, appointment_date, appointment_time, " +
    "duration, notes, created_at, updated_at FROM recurring_series " +
    "WHERE organization_id = $1";
  if (onlyActive) sql += " AND is_active = true";
  sql += " ORDER BY created_at DESC LIMIT 100";
  const result = await pool.query(sql, params);
  return c.json({ data: result.rows ?? [] });
});

// --------- POST / ---------

const createSchema = z.object({
  patient_id: z.string().uuid(),
  therapist_id: z.string().uuid().nullable().optional(),
  rrule: z.string().min(1),
  notes: z.string().optional(),
  auto_confirm: z.boolean().optional(),
});

app.post("/", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "payload inválido" }, 400);
  }
  const validation = validateRRULE(parsed.data.rrule);
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }
  const pool = await createPool(c.env);
  const result = await pool.query(
    `INSERT INTO recurring_series
       (organization_id, patient_id, therapist_id, recurrence_type,
        recurrence_interval, recurrence_days_of_week, rrule, series_end_at,
        notes, auto_confirm, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, 'weekly', 1, '[]'::jsonb, $4, $5, $6, $7, true, NOW(), NOW())
     RETURNING *`,
    [
      user.organizationId,
      parsed.data.patient_id,
      parsed.data.therapist_id ?? null,
      parsed.data.rrule,
      validation.parsed.until,
      parsed.data.notes ?? null,
      parsed.data.auto_confirm ?? false,
    ],
  );
  return c.json({ data: result.rows[0] }, 201);
});

// --------- DELETE /:id ---------

app.delete("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const result = await pool.query(
    `UPDATE recurring_series
        SET is_active = false, updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING id`,
    [id, user.organizationId],
  );
  if (!result.rows[0]) {
    return c.json({ error: "Série não encontrada" }, 404);
  }
  return c.json({ data: { id, deactivated: true } });
});

export { app as recurrenceRoutes };