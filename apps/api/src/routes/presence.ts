import { Hono } from "hono";
import { createPool } from "../lib/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { isUuid } from "../lib/validators";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * GET /api/presence/today
 * Lista os pacientes com agendamento hoje (ou data informada), com status do cartão de 10 sessões.
 */
app.get("/today", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = createPool(c.env);
  const dateParam = c.req.query("date") || new Date().toISOString().split("T")[0];

  const result = await pool.query(
    `SELECT 
        a.id AS appointment_id,
        a.patient_id,
        p.full_name AS patient_name,
        p.phone AS patient_phone,
        p.patient_type,
        p.sport_activity,
        p.neighborhood,
        a.date AS appointment_date,
        a.start_time,
        a.end_time,
        a.status AS appointment_status,
        a.billing_status,
        a.payment_status,
        a.therapist_id,
        prof.name AS therapist_name,
        c.id AS card_id,
        c.card_number,
        c.modality,
        c.total_sessions,
        c.completed_sessions,
        c.is_active AS card_is_active,
        i.id AS signed_item_id,
        i.session_number AS signed_session_number,
        i.signed_at,
        i.signature_data,
        i.payment_status AS session_payment_status
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     LEFT JOIN profiles prof ON prof.id = a.therapist_id
     LEFT JOIN LATERAL (
        SELECT * FROM patient_attendance_cards
        WHERE patient_id = a.patient_id 
          AND organization_id = $1 
          AND is_active = true
        ORDER BY card_number DESC LIMIT 1
     ) c ON true
     LEFT JOIN patient_attendance_items i ON i.card_id = c.id AND i.appointment_id = a.id
     WHERE a.organization_id = $1
       AND a.date = $2
       AND a.deleted_at IS NULL
     ORDER BY a.start_time ASC, p.full_name ASC`,
    [user.organizationId, dateParam],
  );

  return c.json({ data: result.rows, date: dateParam });
});

/**
 * GET /api/presence/patient/:patientId
 * Busca a Ficha de Presença de 10 Sessões ativa do paciente (ou gera uma se ainda não existir).
 */
app.get("/patient/:patientId", requireAuth, async (c) => {
  const user = c.get("user");
  const { patientId } = c.req.param();
  if (!isUuid(patientId)) return c.json({ error: "patientId inválido" }, 400);

  const pool = createPool(c.env);

  // Busca dados do paciente
  const pRes = await pool.query(
    `SELECT id, full_name, phone, email, patient_type, sport_activity, neighborhood, main_complaint
     FROM patients WHERE id = $1 AND organization_id = $2`,
    [patientId, user.organizationId],
  );
  if (!pRes.rows.length) return c.json({ error: "Paciente não encontrado" }, 404);
  const patient = pRes.rows[0];

  // Busca ou cria Ficha de Presença ativa
  let cardRes = await pool.query(
    `SELECT * FROM patient_attendance_cards 
     WHERE patient_id = $1 AND organization_id = $2 AND is_active = true
     ORDER BY card_number DESC LIMIT 1`,
    [patientId, user.organizationId],
  );

  let card = cardRes.rows[0];
  if (!card) {
    // Cria Ficha #1 com 10 sessões
    const insCard = await pool.query(
      `INSERT INTO patient_attendance_cards (
          organization_id, patient_id, card_number, modality, total_sessions, completed_sessions, is_active
       ) VALUES ($1, $2, 1, $3, 10, 0, true)
       RETURNING *`,
      [user.organizationId, patientId, patient.patient_type || "reabilitacao"],
    );
    card = insCard.rows[0];

    // Inicializa as 10 linhas vazias
    for (let s = 1; s <= 10; s++) {
      await pool.query(
        `INSERT INTO patient_attendance_items (
            card_id, session_number, session_date, payment_status, payment_method
         ) VALUES ($1, $2, CURRENT_DATE, 'pago', 'pacote')
         ON CONFLICT (card_id, session_number) DO NOTHING`,
        [card.id, s],
      );
    }
  }

  // Busca todos os 10 itens da ficha
  const itemsRes = await pool.query(
    `SELECT i.*, a.start_time AS appt_start_time, a.status AS appt_status, prof.name AS therapist_name_resolved
     FROM patient_attendance_items i
     LEFT JOIN appointments a ON a.id = i.appointment_id
     LEFT JOIN profiles prof ON prof.id = i.therapist_id
     WHERE i.card_id = $1
     ORDER BY i.session_number ASC`,
    [card.id],
  );

  return c.json({
    data: {
      patient,
      card,
      items: itemsRes.rows,
    },
  });
});

/**
 * POST /api/presence/sign
 * Registra a assinatura da sessão no Tablet da Recepção (Stylus/Toque).
 */
app.post("/sign", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = createPool(c.env);
  const body = await c.req.json<{
    card_id: string;
    patient_id: string;
    session_number: number;
    signature_data: string;
    appointment_id?: string | null;
    session_date?: string;
    session_time?: string;
    payment_status?: string;
    payment_method?: string;
    therapist_id?: string;
    notes?: string;
  }>();

  if (!isUuid(body.card_id) || !isUuid(body.patient_id) || !body.session_number) {
    return c.json({ error: "card_id, patient_id e session_number são obrigatórios" }, 400);
  }
  if (!body.signature_data) {
    return c.json({ error: "Assinatura digital é obrigatória" }, 400);
  }

  const sessionDate = body.session_date || new Date().toISOString().split("T")[0];
  const sessionTime =
    body.session_time || new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const paymentStatus = body.payment_status || "pago";
  const paymentMethod = body.payment_method || "pacote";

  // Upsert no item da sessão
  const itemRes = await pool.query(
    `INSERT INTO patient_attendance_items (
        card_id, session_number, appointment_id, session_date, session_time,
        signature_data, signed_at, payment_status, payment_method, therapist_id, notes, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, $8, $9, $10, NOW())
     ON CONFLICT (card_id, session_number) DO UPDATE SET
        appointment_id = COALESCE(EXCLUDED.appointment_id, patient_attendance_items.appointment_id),
        session_date = EXCLUDED.session_date,
        session_time = EXCLUDED.session_time,
        signature_data = EXCLUDED.signature_data,
        signed_at = NOW(),
        payment_status = EXCLUDED.payment_status,
        payment_method = EXCLUDED.payment_method,
        therapist_id = COALESCE(EXCLUDED.therapist_id, patient_attendance_items.therapist_id),
        notes = COALESCE(EXCLUDED.notes, patient_attendance_items.notes),
        updated_at = NOW()
     RETURNING *`,
    [
      body.card_id,
      body.session_number,
      body.appointment_id ?? null,
      sessionDate,
      sessionTime,
      body.signature_data,
      paymentStatus,
      paymentMethod,
      body.therapist_id ?? null,
      body.notes ?? null,
    ],
  );

  // Recalcula sessões completadas no cartão
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS completed 
     FROM patient_attendance_items 
     WHERE card_id = $1 AND signed_at IS NOT NULL`,
    [body.card_id],
  );
  const completed = countRes.rows[0]?.completed || 0;

  await pool.query(
    `UPDATE patient_attendance_cards 
     SET completed_sessions = $1, 
         status = CASE WHEN $1 >= total_sessions THEN 'completed' ELSE 'active' END,
         updated_at = NOW() 
     WHERE id = $2`,
    [completed, body.card_id],
  );

  // Se vinculado a um agendamento, marca presença na agenda
  if (body.appointment_id && isUuid(body.appointment_id)) {
    await pool.query(
      `UPDATE appointments 
       SET status = 'completed', 
           confirmed_at = COALESCE(confirmed_at, NOW()),
           confirmed_via = COALESCE(confirmed_via, 'tablet_totem'),
           checked_in_at = NOW(),
           checked_in_via = 'tablet_totem',
           payment_status = CASE WHEN $2 = 'pago' THEN 'paid'::appointment_payment_status ELSE payment_status END,
           updated_at = NOW()
       WHERE id = $1 AND organization_id = $3`,
      [body.appointment_id, paymentStatus, user.organizationId],
    ).catch(() => {});
  }

  // Se o paciente tiver pacote ativo, debita saldo
  await pool.query(
    `UPDATE patient_packages 
     SET used_sessions = used_sessions + 1,
         remaining_sessions = GREATEST(0, remaining_sessions - 1),
         updated_at = NOW()
     WHERE patient_id = $1 AND organization_id = $2 AND status = 'active' AND remaining_sessions > 0`,
    [body.patient_id, user.organizationId],
  ).catch(() => {});

  return c.json({
    data: {
      item: itemRes.rows[0],
      completed_sessions: completed,
      card_id: body.card_id,
    },
  });
});

/**
 * PATCH /api/presence/item/:itemId/payment
 * Alterna o status de pagamento do item da ficha (PG / Pendente).
 */
app.patch("/item/:itemId/payment", requireAuth, async (c) => {
  const { itemId } = c.req.param();
  if (!isUuid(itemId)) return c.json({ error: "itemId inválido" }, 400);

  const pool = createPool(c.env);
  const body = await c.req.json<{ payment_status: "pago" | "pendente" | "isento"; payment_method?: string }>();

  if (!body.payment_status) return c.json({ error: "payment_status obrigatório" }, 400);

  const result = await pool.query(
    `UPDATE patient_attendance_items 
     SET payment_status = $1, 
         payment_method = COALESCE($2, payment_method),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [body.payment_status, body.payment_method ?? null, itemId],
  );
  if (!result.rows.length) return c.json({ error: "Item não encontrado" }, 404);

  return c.json({ data: result.rows[0] });
});

/**
 * POST /api/presence/patient/:patientId/new-card
 * Inicia uma nova Ficha de Presença de 10 Sessões (Card #2, #3...).
 */
app.post("/patient/:patientId/new-card", requireAuth, async (c) => {
  const user = c.get("user");
  const { patientId } = c.req.param();
  if (!isUuid(patientId)) return c.json({ error: "patientId inválido" }, 400);

  const pool = createPool(c.env);
  const body = (await c.req.json<Record<string, unknown>>().catch(() => ({}))) as {
    modality?: string;
    package_id?: string;
  };

  // Arquiva o cartão anterior
  await pool.query(
    `UPDATE patient_attendance_cards 
     SET is_active = false, status = 'renewed', updated_at = NOW() 
     WHERE patient_id = $1 AND organization_id = $2`,
    [patientId, user.organizationId],
  );

  // Descobre o próximo número de ficha
  const maxRes = await pool.query(
    `SELECT COALESCE(MAX(card_number), 0) + 1 AS next_num 
     FROM patient_attendance_cards 
     WHERE patient_id = $1 AND organization_id = $2`,
    [patientId, user.organizationId],
  );
  const nextNum = maxRes.rows[0]?.next_num || 1;

  const insCard = await pool.query(
    `INSERT INTO patient_attendance_cards (
        organization_id, patient_id, card_number, package_id, modality, total_sessions, completed_sessions, is_active
     ) VALUES ($1, $2, $3, $4, $5, 10, 0, true)
     RETURNING *`,
    [
      user.organizationId,
      patientId,
      nextNum,
      body.package_id && isUuid(body.package_id) ? body.package_id : null,
      body.modality || "reabilitacao",
    ],
  );
  const card = insCard.rows[0];

  // Gera as 10 linhas vazias
  for (let s = 1; s <= 10; s++) {
    await pool.query(
      `INSERT INTO patient_attendance_items (
          card_id, session_number, session_date, payment_status, payment_method
       ) VALUES ($1, $2, CURRENT_DATE, 'pago', 'pacote')
       ON CONFLICT (card_id, session_number) DO NOTHING`,
      [card.id, s],
    );
  }

  const itemsRes = await pool.query(
    `SELECT * FROM patient_attendance_items WHERE card_id = $1 ORDER BY session_number ASC`,
    [card.id],
  );

  return c.json({ data: { card, items: itemsRes.rows } }, 201);
});

export default app;
