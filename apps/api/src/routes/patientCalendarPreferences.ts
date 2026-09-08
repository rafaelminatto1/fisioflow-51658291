// Preferências de sincronização de calendário do paciente (Wave E — T055).
// Permite que o paciente consulte, atualize e revogue o consentimento
// para sincronização automática de eventos Google Calendar.
// Todas as rotas exigem autenticação (AuthUser) e isolamento por organização.
import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";
import { createPool } from "../lib/db";

export const patientCalendarPreferencesRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// GET /api/patient/calendar/preferences — consultar consentimento atual
patientCalendarPreferencesRoutes.get(
  "/preferences",
  requireAuth,
  async (c) => {
    const pool = createPool(c.env);
    const { organizationId } = c.get("user");

    const res = await pool.query(
      `SELECT id, organization_id, patient_id, mode, status, consented_at, revoked_at,
              created_at, updated_at
       FROM patient_calendar_preferences
      WHERE organization_id = $1 AND mode = 'google'
      ORDER BY consented_at DESC
      LIMIT 1`,
      [organizationId]
    );

    if (res.rows.length === 0) {
      return c.json({ hasConsent: false, mode: null, status: null });
    }

    const row = res.rows[0];
    return c.json({
      hasConsent: true,
      mode: row.mode,
      status: row.status,
      consentedAt: row.consented_at,
      revokedAt: row.revoked_at,
      organizationId: row.organization_id,
      patientId: row.patient_id,
    });
  }
);

// PATCH /api/patient/calendar/preferences — atualizar status/consentimento
patientCalendarPreferencesRoutes.patch(
  "/preferences",
  requireAuth,
  async (c) => {
    const pool = createPool(c.env);
    const { organizationId } = c.get("user");
    const { mode, status } = await c.req.json<{ mode?: string; status?: string }>();

    if (!mode || !status) {
      return c.json({ error: "mode e status são obrigatórios"}, { status: 400 });
    }

    // Insere ou atualiza (upsert)
    await pool.query(
      `INSERT INTO patient_calendar_preferences
          (organization_id, patient_id, mode, status, consented_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW(), NOW())
       ON CONFLICT (organization_id, patient_id)
       DO UPDATE SET
          mode = EXCLUDED.mode,
          status = EXCLUDED.status,
          consented_at = EXCLUDED.consented_at,
          updated_at = NOW()`,
      [organizationId, c.get("user").profileId ?? "unknown", mode, status]
    );

    // Busca o registro atualizado
    const res = await pool.query(
      `SELECT id, organization_id, patient_id, mode, status, consented_at, revoked_at,
              created_at, updated_at
       FROM patient_calendar_preferences
      WHERE organization_id = $1 AND mode = 'google'
      ORDER BY consented_at DESC
      LIMIT 1`,
      [organizationId]
    );

    return c.json({
      hasConsent: true,
      ...res.rows[0],
    });
  }
);

// POST /api/patient/calendar/preferences/revoke — revogar consentimento
patientCalendarPreferencesRoutes.post(
  "/preferences/revoke",
  requireAuth,
  async (c) => {
    const pool = createPool(c.env);
    const { organizationId } = c.get("user");

    await pool.query(
      `UPDATE patient_calendar_preferences
          SET status = 'revoked',
              revoked_at = NOW(),
              updated_at = NOW()
       WHERE organization_id = $1 AND mode = 'google'`,
      [organizationId]
    );

    return c.json({ revoked: true });
  }
);