import { Hono } from "hono";
import { createPool, createPoolForOrg } from "../lib/db";
import type { Env } from "../types/env";
import { rateLimit } from "../middleware/rateLimit";
import { turnstileVerify } from "../middleware/turnstile";
import { broadcastToOrg } from "../lib/realtime";
import { requireAuth, type AuthVariables } from "../lib/auth";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const bookingRateLimit = rateLimit({
  limit: 30,
  windowSeconds: 900,
  endpoint: "public-booking",
  keyFn: (c) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
    "unknown",
});

const checkinRateLimit = rateLimit({
  limit: 60,
  windowSeconds: 900,
  endpoint: "public-checkin",
  keyFn: (c) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
    "unknown",
});

async function hasTable(pool: ReturnType<typeof createPool>, tableName: string): Promise<boolean> {
  const result = await pool.query(`SELECT to_regclass($1)::text AS table_name`, [
    `public.${tableName}`,
  ]);
  return Boolean(result.rows[0]?.table_name);
}

async function hasColumn(
  pool: ReturnType<typeof createPool>,
  table: string,
  column: string,
): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2 LIMIT 1`,
    [table, column],
  );
  return result.rows.length > 0;
}

export async function getBookedSlots(
  pool: ReturnType<typeof createPool>,
  therapistId: string,
  date: string,
): Promise<string[]> {
  try {
    const booked = await pool.query(
      `SELECT start_time FROM appointments
       WHERE therapist_id = $1 AND date = $2
         AND status NOT IN ('cancelado', 'faltou', 'faltou_com_aviso', 'faltou_sem_aviso')
         AND deleted_at IS NULL`,
      [therapistId, date],
    );
    return booked.rows.map((r: any) => String(r.start_time).substring(0, 5));
  } catch (err) {
    // Falhar aqui liberava TODOS os horarios (risco de agendamento duplicado),
    // entao o erro sobe em vez de virar "nenhum horario ocupado".
    console.error("[PublicBooking] getBookedSlots falhou:", err);
    throw err;
  }
}

export function buildSlotGrid(): string[] {
  const allSlots: string[] = [];
  for (let h = 8; h < 18; h++) {
    allSlots.push(`${String(h).padStart(2, "0")}:00`);
    allSlots.push(`${String(h).padStart(2, "0")}:30`);
  }
  return allSlots;
}

export async function computeAvailableSlots(
  pool: ReturnType<typeof createPool>,
  therapistId: string,
  date: string,
): Promise<string[]> {
  const bookedSlots = await getBookedSlots(pool, therapistId, date);
  return buildSlotGrid().filter((s) => !bookedSlots.includes(s));
}

// GET /api/public-booking/booking/:slug — Profile info (no Turnstile)
/**
 * Resolve o perfil público a partir do slug.
 *
 * O `set_config` e o `SELECT` vão na MESMA transação porque a policy
 * `anon_booking_slug_profiles` (migration 0208) só libera a linha cujo slug
 * está em `app.booking_slug`. Escopo de transação (terceiro argumento `true`):
 * com pool de conexões, um setting de sessão vazaria para a próxima requisição.
 */
async function buscarPerfilPorSlug(
  pool: ReturnType<typeof createPool>,
  slug: string,
  colunas: string,
): Promise<Record<string, unknown> | undefined> {
  const [, res] = await pool.transaction([
    { text: `SELECT set_config('app.booking_slug', $1, true)`, values: [slug] },
    {
      text: `SELECT ${colunas} FROM profiles
             WHERE slug = $1 AND COALESCE(is_active, true) = true
             LIMIT 1`,
      values: [slug],
    },
  ]);
  return res?.rows?.[0] as Record<string, unknown> | undefined;
}

const COLUNAS_PERFIL_PUBLICO = `id, user_id, full_name, slug, organization_id,
            COALESCE(specialty, '') AS specialty,
            avatar_url,
            bio,
            COALESCE(public_services, '[]'::jsonb) AS public_services`;

app.get("/booking/:slug", bookingRateLimit, async (c) => {
  const pool = createPool(c.env);
  const { slug } = c.req.param();

  const perfil = await buscarPerfilPorSlug(pool, slug, COLUNAS_PERFIL_PUBLICO);
  if (!perfil) return c.json({ error: "Perfil não encontrado" }, 404);
  return c.json({ data: perfil });
});

// GET /api/public-booking/booking/:slug/availability?date=YYYY-MM-DD
app.get("/booking/:slug/availability", bookingRateLimit, async (c) => {
  const pool = createPool(c.env);
  const { slug } = c.req.param();
  const date = c.req.query("date");

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return c.json({ error: "date deve estar no formato YYYY-MM-DD" }, 400);

  const perfil = await buscarPerfilPorSlug(pool, slug, "id, organization_id");
  if (!perfil) return c.json({ error: "Perfil não encontrado" }, 404);

  const profile = perfil as unknown as { id: string; organization_id: string };

  // `appointments` tem policy estrita de organização: sem este pool com o org
  // resolvido, a consulta de horários ocupados voltaria vazia e a agenda
  // apareceria toda livre.
  const orgPool = await createPoolForOrg(c.env, profile.organization_id);
  const bookedSlots = await getBookedSlots(orgPool, profile.id, date);
  const slots = buildSlotGrid().filter((s) => !bookedSlots.includes(s));
  return c.json({ slots, bookedSlots });
});

// POST /api/public-booking/booking — Create booking request (Turnstile required)
app.post("/booking", bookingRateLimit, turnstileVerify, async (c) => {
  const body = (await c.req.json()) as {
    slug: string;
    date: string;
    time: string;
    patient: {
      name: string;
      phone: string;
      email?: string;
      notes?: string;
    };
  };

  if (!body.slug || !body.date || !body.time || !body.patient?.name || !body.patient?.phone) {
    return c.json({ error: "Dados incompletos" }, 400);
  }

  const pool = createPool(c.env);

  try {
    // 1. Get profile by slug
    const perfil = await buscarPerfilPorSlug(
      pool,
      body.slug,
      "id, user_id, full_name, organization_id, whatsapp_number",
    );

    if (!perfil) {
      return c.json({ error: "Perfil não encontrado" }, 404);
    }
    const profile = perfil as Record<string, any>;

    // Daqui para frente é `appointments` e `public_booking_requests`, ambas com
    // policy estrita de organização — precisam do org resolvido.
    const orgPool = await createPoolForOrg(c.env, String(profile.organization_id));

    // Format date properly if it comes as ISO string
    const bookingDate = body.date.split("T")[0];

    // 2. Check availability
    const booked = await orgPool.query(
      `SELECT id FROM appointments
       WHERE therapist_id = $1 AND date = $2 AND start_time = $3
         AND status NOT IN ('cancelado', 'faltou', 'faltou_com_aviso', 'faltou_sem_aviso')
         AND deleted_at IS NULL`,
      [profile.id, bookingDate, `${body.time}:00`],
    );

    if (booked.rows.length > 0) {
      return c.json({ error: "Horário não está mais disponível", code: "UNAVAILABLE" }, 409);
    }

    // 3. Create booking request
    const result = await orgPool.query(
      `INSERT INTO public_booking_requests (
        organization_id, profile_id, profile_user_id, slug, patient_name, patient_phone,
        patient_email, requested_date, requested_time, notes, professional_name, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending') RETURNING id`,
      [
        profile.organization_id,
        profile.id,
        profile.user_id,
        body.slug,
        body.patient.name,
        body.patient.phone,
        body.patient.email || null,
        bookingDate,
        body.time,
        body.patient.notes || null,
        profile.full_name,
      ],
    );

    // 4. Send WhatsApp Notification to Professional
    if (c.env.WHATSAPP_ACCESS_TOKEN && profile.whatsapp_number) {
      const { WhatsAppService } = await import("../lib/whatsapp");
      const wa = new WhatsAppService(c.env);
      await wa
        .sendTextMessage(
          String(profile.whatsapp_number),
          `🔔 *Novo Agendamento (FisioLink)*\n\n👤 Paciente: ${body.patient.name}\n📅 Data: ${bookingDate.split("-").reverse().join("/")}\n⏰ Horário: ${body.time}\n📞 Contato: ${body.patient.phone}\n\nAcesse o FisioFlow Web para confirmar ou rejeitar.`,
        )
        .catch(() => {});
    }

    return c.json({
      success: true,
      id: result.rows[0].id,
      message: "Agendamento solicitado com sucesso! O profissional confirmará em breve.",
    });
  } catch (error: any) {
    console.error("[Booking] Error:", error);
    return c.json({ error: "Erro interno ao processar agendamento" }, 500);
  }
});

// GET /api/public-booking/requests — List booking requests (fisio management)
app.get("/requests", requireAuth, async (c) => {
  const user = c.get("user");
  const { status, limit: limitStr } = c.req.query();
  const pool = createPool(c.env);
  const limit = Math.min(Number(limitStr) || 50, 200);

  if (!(await hasTable(pool, "public_booking_requests"))) return c.json({ data: [] });

  let sql = `SELECT id, patient_name, patient_phone, patient_email, notes,
                    requested_date, requested_time, professional_name,
                    status, created_at, updated_at
             FROM public_booking_requests
             WHERE profile_user_id = $1`;
  const params: unknown[] = [user.uid];

  if (status) {
    sql += ` AND status = $2`;
    params.push(status);
  }
  sql += ` ORDER BY created_at DESC LIMIT ${limit}`;

  const result = await pool.query(sql, params);
  return c.json({ data: result.rows });
});

// PATCH /api/public-booking/requests/:id — Accept or reject a booking request
app.patch("/requests/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const body = (await c.req.json()) as { status: "confirmed" | "rejected"; notes?: string };

  if (!["confirmed", "rejected"].includes(body.status))
    return c.json({ error: "status deve ser 'confirmed' ou 'rejected'" }, 400);

  const pool = createPool(c.env);
  const result = await pool.query(
    `UPDATE public_booking_requests
     SET status = $1, updated_at = NOW()
     WHERE id = $2 AND profile_user_id = $3
     RETURNING *`,
    [body.status, id, user.uid],
  );
  if (!result.rowCount) return c.json({ error: "Solicitação não encontrada" }, 404);
  const row = result.rows[0] as Record<string, unknown>;

  // On confirm: send WhatsApp to patient
  if (body.status === "confirmed" && c.env.WHATSAPP_ACCESS_TOKEN && row.patient_phone) {
    const { WhatsAppService } = await import("../lib/whatsapp");
    const wa = new WhatsAppService(c.env);
    const dateFormatted = new Date(String(row.requested_date) + "T12:00:00").toLocaleDateString(
      "pt-BR",
      { weekday: "long", day: "numeric", month: "long" },
    );
    const confirmMsgText = `Olá${row.patient_name ? " " + String(row.patient_name).split(" ")[0] : ""}! ✅ Seu agendamento foi confirmado.\n\n📅 ${dateFormatted} às ${row.requested_time}.\n\nAguardamos você!`;
    await wa
      .sendTextMessage(String(row.patient_phone), confirmMsgText)
      .catch(() => {});

    try {
      const orgId = String(row.organization_id);
      const phone = String(row.patient_phone);
      const contactRes = await pool.query(
        `SELECT id FROM whatsapp_contacts WHERE organization_id = $1 AND phone = $2 LIMIT 1`,
        [orgId, phone]
      );
      if (contactRes.rows[0]?.id) {
        const contactId = contactRes.rows[0].id;
        const { findOrCreateConversation, addMessage } = await import("../lib/whatsapp-conversations");
        const { broadcastToOrg } = await import("../lib/realtime");
        const conv = await findOrCreateConversation(pool as any, orgId, contactId, "whatsapp");
        if (conv?.id) {
          const insertedMsg = await addMessage(
            pool as any,
            conv.id,
            orgId,
            contactId,
            "outbound",
            "system",
            "system",
            "text",
            confirmMsgText,
            `public_booking_${Date.now()}`,
            { status: "sent", metadata: { autoReply: true } }
          );
          await broadcastToOrg(c.env, orgId, {
            type: "whatsapp_message",
            conversationId: conv.id,
            message: insertedMsg,
          });
        }
      }
    } catch (e) {
      console.error("[publicBooking] Failed to sync message to wa_messages:", e);
    }
  }

  return c.json({ data: row });
});

// POST /api/public-booking/checkin — Patient scans QR and confirms presence
app.post("/checkin", checkinRateLimit, async (c) => {
  const body = (await c.req.json()) as { token?: string };
  const token = String(body.token ?? "").trim();

  if (!token || token.length < 32) {
    return c.json({ error: "Token inválido" }, 400);
  }

  const pool = createPool(c.env);

  // set_config + SELECT na MESMA transação: a policy `anon_checkin_token_appointments`
  // (migration 0208) só libera a linha cujo checkin_token está em app.checkin_token.
  const [, appt] = await pool.transaction([
    { text: `SELECT set_config('app.checkin_token', $1, true)`, values: [token] },
    {
      text: `SELECT id, organization_id, patient_id, date AS appointment_date, start_time,
                    checkin_token_expires_at, checked_in_at
             FROM appointments
             WHERE checkin_token = $1 AND deleted_at IS NULL
             LIMIT 1`,
      values: [token],
    },
  ]);

  if (!appt.rows.length) {
    return c.json({ error: "Token de check-in inválido ou expirado" }, 404);
  }

  const row = appt.rows[0] as Record<string, unknown>;

  // Already checked in
  if (row.checked_in_at) {
    return c.json(
      {
        success: true,
        alreadyCheckedIn: true,
        checkedInAt: row.checked_in_at,
        message: "Check-in já realizado.",
      },
      409,
    );
  }

  // Token expired
  if (row.checkin_token_expires_at && new Date() > new Date(String(row.checkin_token_expires_at))) {
    return c.json({ error: "Token de check-in expirado" }, 410);
  }

  const now = new Date().toISOString();
  // A policy anônima da 0208 é só de SELECT — a gravação passa pela policy
  // estrita e precisa do org resolvido a partir do próprio agendamento.
  const orgPool = await createPoolForOrg(c.env, String(row.organization_id));
  await orgPool.query(
    `UPDATE appointments
     SET checked_in_at = $1, checked_in_via = 'qr', status = 'presente'
     WHERE id = $2`,
    [now, row.id],
  );

  // Real-time broadcast to fisio org
  broadcastToOrg(c.env, String(row.organization_id), {
    type: "APPOINTMENT_UPDATED",
    payload: { id: row.id, action: "checked-in", checkedInAt: now },
  }).catch(() => {});

  return c.json({ success: true, data: { checkedInAt: now } });
});

export { app as publicBookingRoutes };
