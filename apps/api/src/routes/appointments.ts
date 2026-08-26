// 📖 Rotas REST da Agenda. Antes de depurar/alterar, leia `docs/AGENDA.md` —
//    fluxo ponta-a-ponta e armadilhas (ex.: cache de query do Hyperdrive faz a
//    UI "reverter" alterações mesmo com o PUT retornando 200).
import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import type { Env } from "../types/env";
import { requireAuth, requireRole, type AuthVariables } from "../lib/auth";
import { rateLimit } from "../middleware/rateLimit";
import type { CustomVariables } from "../middleware/requestId";
import { eq, and, sql, desc, lte, gte, isNull } from "drizzle-orm";
import { appointments, patients } from "@fisioflow/db";
import {
  normalizeStatus,
  normalizeAppointmentType,
  presentAppointmentType,
  calculateEndTime,
  isConflictError,
  countsTowardCapacity,
  enforceCapacity,
  sanitizeInput,
  toPositiveInteger,
  toBoolean,
  applyPaymentSideEffects,
} from "./appointmentHelpers";
import { createDb } from "../lib/db";
import { withTenant } from "../lib/db-utils";
import { isUuid } from "../lib/validators";
import { resolveInternId } from "../lib/interns";
import { triggerBackgroundEvent } from "../lib/backgroundEvents";
import { broadcastToOrg } from "../lib/realtime";
import { sendPushToOrg } from "../lib/webpush";
import { createPool } from "../lib/db";
import {
  scheduleReminder,
  cancelReminder,
  rescheduleReminder,
  reminderActionForUpdate,
  buildReminderParams,
  type ReminderApptInput,
} from "../lib/reminderWorkflow";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables & CustomVariables }>();

/**
 * Carrega o contexto do lembrete (dados do paciente/terapeuta + config da org)
 * por agendamento, em uma query — mesmos joins do poll `dispatchScheduledReminders`.
 * Usa `createPool` (mesma conexão do cron, sem RLS por org) filtrando por org
 * explicitamente. Retorna null se o agendamento não existe.
 */
async function loadReminderInput(
  env: Env,
  organizationId: string,
  appointmentId: string,
): Promise<{ input: ReminderApptInput; rcfg: unknown } | null> {
  const pool = createPool(env);
  const res = await pool.query(
    `SELECT a.id, a.organization_id, a.patient_id,
            to_char(a.date, 'YYYY-MM-DD') AS date_str,
            substr(a.start_time::text, 1, 5) AS time_str,
            p.full_name AS patient_name, p.phone AS patient_phone,
            prof.full_name AS therapist_name,
            o.settings->'crm_whatsapp'->'reminders' AS rcfg
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     LEFT JOIN profiles prof ON prof.user_id = a.therapist_id::text
     JOIN organizations o ON o.id = a.organization_id
     WHERE a.id = $1::uuid AND a.organization_id = $2 AND a.deleted_at IS NULL
     LIMIT 1`,
    [appointmentId, organizationId],
  );
  const r = res.rows[0];
  if (!r || !r.time_str) return null;
  return {
    input: {
      id: String(r.id),
      organizationId: String(r.organization_id),
      patientId: r.patient_id ? String(r.patient_id) : null,
      patientPhone: r.patient_phone ?? null,
      patientName: r.patient_name ?? null,
      therapistName: r.therapist_name ?? null,
      dateStr: r.date_str,
      timeStr: r.time_str,
    },
    rcfg: r.rcfg ?? null,
  };
}

const NO_SHOW_STATUSES = new Set([
  "faltou",
  "faltou_com_aviso",
  "faltou_sem_aviso",
  "nao_atendido",
  "nao_atendido_sem_cobranca",
]);

const PAYMENT_METHODS = new Set(["pix", "dinheiro", "debito", "credito", "package"]);
const MAX_INSTALLMENTS = 6;

/** Aceita só as formas conhecidas; qualquer outra vira null. */
function normalizePaymentMethod(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return PAYMENT_METHODS.has(normalized) ? normalized : null;
}

/** Parcelamento só existe no crédito e vai no máximo até 6x. */
function normalizeInstallments(value: unknown, method: string | null): number {
  if (method !== "credito") return 1;
  const parsed = Number.parseInt(String(value ?? 1), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_INSTALLMENTS);
}

function normalizeAppointmentRow(row: any) {
  return {
    ...row,
    id: String(row.id),
    patient_id: row.patientId,
    therapist_id: row.therapistId,
    intern_id: row.internId ?? null,
    organization_id: row.organizationId,
    start_time: row.startTime ? String(row.startTime).substring(0, 5) : null,
    end_time: row.endTime ? String(row.endTime).substring(0, 5) : null,
    duration_minutes: row.durationMinutes,
    payment_status: row.paymentStatus,
    payment_amount: row.paymentAmount,
    payment_method: row.paymentMethod ?? null,
    installments: row.installments ?? 1,
    package_id: row.packageId ?? null,
    payment_legacy: row.paymentLegacy ?? false,
    session_package_id: row.packageId ?? null,
    type: presentAppointmentType(row.type),
    patient_name: row.patient?.fullName ?? row.patient_name ?? null,
    patient_phone: row.patient?.phone ?? row.patient_phone ?? null,
    created_at: row.createdAt ? String(row.createdAt) : null,
    updated_at: row.updatedAt ? String(row.updatedAt) : null,
    is_group: row.isGroup,
    is_unlimited: row.isUnlimited,
    additional_names: row.additionalNames,
    risk_of_no_show: Boolean(row.risk_of_no_show),
  };
}

app.get("/", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "read");
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.organizationId || "");
    if (!user.organizationId || !isUUID) {
      return c.json({ data: [] });
    }

    const {
      dateFrom,
      dateTo,
      therapistId,
      internId: internIdFilter,
      patientId,
      status,
      limit = "100",
    } = c.req.query();

    // Validar formato de datas (YYYY-MM-DD)
    if (dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      return c.json({ error: "dateFrom deve estar no formato YYYY-MM-DD" }, 400);
    }
    if (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      return c.json({ error: "dateTo deve estar no formato YYYY-MM-DD" }, 400);
    }

    const organizationId = user.organizationId;

    let conditions: any = and(withTenant(appointments, organizationId), isNull(appointments.deletedAt));

    if (dateFrom) conditions = and(conditions, gte(appointments.date, dateFrom))!;
    if (dateTo) conditions = and(conditions, lte(appointments.date, dateTo))!;
    if (therapistId) {
      // Suporte transparente para Profile ID ou Auth ID sem waterfall serial de query extra
      conditions = and(
        conditions,
        sql`(${appointments.therapistId} = ${therapistId} OR ${appointments.therapistId} IN (
          SELECT p.id FROM profiles p WHERE p.organization_id = ${organizationId} AND p.user_id = ${therapistId}
        ))`,
      )!;
    }
    if (internIdFilter) {
      // Mesmo suporte Profile ID / Auth ID do filtro de fisioterapeuta.
      conditions = and(
        conditions,
        sql`(${appointments.internId} = ${internIdFilter} OR ${appointments.internId} IN (
          SELECT p.id FROM profiles p WHERE p.organization_id = ${organizationId} AND p.user_id = ${internIdFilter}
        ))`,
      )!;
    }
    if (patientId) conditions = and(conditions, eq(appointments.patientId, patientId))!;
    if (status) conditions = and(conditions, eq(appointments.status, status as any))!;

    const limitNum = Math.min(1000, Math.max(1, parseInt(limit) || 100));

    const result = await db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        therapistId: appointments.therapistId,
        internId: appointments.internId,
        date: sql<string>`${appointments.date}::text`,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        type: appointments.type,
        notes: appointments.notes,
        paymentStatus: appointments.paymentStatus,
        paymentAmount: appointments.paymentAmount,
        paymentMethod: appointments.paymentMethod,
        installments: appointments.installments,
        paymentLegacy: appointments.paymentLegacy,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
        isGroup: appointments.isGroup,
        isUnlimited: appointments.isUnlimited,
        additionalNames: appointments.additionalNames,
        patient_name: patients.fullName,
        patient_phone: patients.phone,
        // Risco de falta calculado INLINE (subquery correlacionada) para evitar
        // um 2º roundtrip serial ao banco. As 2 últimas consultas do paciente
        // (todas as datas) precisam ambas estar em NO_SHOW_STATUSES. Índice
        // idx_appointments_patient_org cobre o subplan (~0.006ms/linha).
        riskOfNoShow: sql<boolean>`COALESCE((
          SELECT count(*) = 2 AND bool_and(t.status::text = ANY(${sql.raw(
            `ARRAY[${Array.from(NO_SHOW_STATUSES)
              .map((s) => `'${s}'`)
              .join(",")}]::text[]`,
          )}))
          FROM (
            SELECT a2.status
            FROM ${appointments} a2
            WHERE a2.organization_id = ${appointments.organizationId}
              AND a2.patient_id = ${appointments.patientId}
              AND a2.deleted_at IS NULL
            ORDER BY a2.date DESC, a2.start_time DESC, a2.created_at DESC
            LIMIT 2
          ) t
        ), false)`,
      })
      .from(appointments)
      .leftJoin(patients, eq(patients.id, appointments.patientId))
      .where(conditions)
      .orderBy(desc(appointments.date), desc(appointments.startTime))
      .limit(limitNum);

    const sanitizedRows = result.map((row) =>
      normalizeAppointmentRow({
        ...row,
        risk_of_no_show: Boolean((row as { riskOfNoShow?: boolean }).riskOfNoShow),
      }),
    );

    c.header("Cache-Control", "no-store");
    return c.json({ data: sanitizedRows });
  } catch (error: any) {
    // Devolver `{ data: [] }` aqui tornava falha de banco indistinguível de
    // agenda vazia: a tela mostrava um dia limpo e ninguém era avisado de nada.
    console.error("[Appointments/List] Error:", error.message);
    return c.json({ error: "Erro ao carregar agendamentos" }, 500);
  }
});

// 20 agendamentos criados por organização por hora
app.post(
  "/",
  requireAuth,
  rateLimit({ limit: 500, windowSeconds: 3600, endpoint: "appointments-create" }),
  async (c) => {
    const user = c.get("user");
    const db = createDb(c.env, "write");

    try {
      const rawBody = await c.req.json();
      const body = sanitizeInput(rawBody);

      // Accept both camelCase and snake_case
      const patientId = body.patientId || body.patient_id;
      const date = body.date || body.appointment_date;
      const startTime = body.startTime || body.start_time;
      const endTime = body.endTime || body.end_time;

      // Calculate duration in minutes if not provided
      let durationMinutes = body.durationMinutes || body.duration;
      if (!durationMinutes && startTime && endTime) {
        const [startH, startM] = startTime.split(":").map(Number);
        const [endH, endM] = endTime.split(":").map(Number);
        durationMinutes = endH * 60 + endM - (startH * 60 + startM);
        if (durationMinutes < 0) durationMinutes += 24 * 60; // handle overnight
      }
      durationMinutes = durationMinutes || 60;

      // Sempre usa o ID de perfil vinculado ao usuário como therapistId
      const therapistId = user.profileId || user.uid;
      const notes = body.notes ?? null;
      const type = normalizeAppointmentType(body.type ?? body.session_type);
      const status = normalizeStatus(body.status);
      const ignoreCapacity = body.ignoreCapacity === true;
      const isGroup = toBoolean(body.isGroup ?? body.is_group, false);
      const isUnlimited = toBoolean(body.isUnlimited ?? body.is_unlimited, false);
      const maxParticipants = isGroup
        ? toPositiveInteger(body.maxParticipants ?? body.max_participants, 1)
        : 1;
      const currentParticipants = toPositiveInteger(
        body.currentParticipants ?? body.current_participants,
        1,
      );
      const rawAdditionalNames = body.additionalNames ?? body.additional_names ?? null;
      const additionalNames =
        rawAdditionalNames === null
          ? null
          : Array.isArray(rawAdditionalNames)
            ? rawAdditionalNames.map((item) => String(item)).join("\n")
            : String(rawAdditionalNames);
      const rawGroupId = body.groupId ?? body.group_id;
      const rawInternId = body.intern_id ?? body.internId;
      const paymentStatus = body.payment_status ?? body.paymentStatus;
      const paymentAmount = body.payment_amount ?? body.paymentAmount;
      const paymentMethod = normalizePaymentMethod(body.payment_method ?? body.paymentMethod);
      const installments = normalizeInstallments(
        body.installments ?? body.installments_count,
        paymentMethod,
      );
      const rawPackageId = body.session_package_id ?? body.package_id ?? body.packageId;
      const packageId = isUuid(rawPackageId) ? String(rawPackageId) : null;

      const organizationId = user.organizationId;

      if (!patientId) return c.json({ error: "patient_id é obrigatório" }, 400);
      if (!date) return c.json({ error: "date é obrigatório" }, 400);
      if (!startTime) return c.json({ error: "start_time é obrigatório" }, 400);
      if (!endTime) return c.json({ error: "end_time é obrigatório" }, 400);
      if (!therapistId) return c.json({ error: "therapist_id não encontrado no token" }, 401);

      const internResolved = await resolveInternId(db, organizationId, rawInternId);
      if ("error" in internResolved) return c.json({ error: internResolved.error }, 400);
      const internId = internResolved.value;

      // Validação de UUID para therapistId
      if (!isUuid(therapistId)) {
        console.error("[Appointments/Create] Invalid therapistId (not a UUID):", therapistId);
        return c.json(
          {
            error: "Erro de configuração de perfil",
            details: `O ID do terapeuta no token (${therapistId}) não é um UUID válido. Verifique o cadastro do perfil.`,
          },
          400,
        );
      }

      const response = await (async (tx: typeof db) => {
        const capacityError = await enforceCapacity(tx, organizationId, {
          date,
          startTime,
          endTime,
          status,
          ignoreCapacity,
          useLock: true,
        });
        if (capacityError) {
          return { status: 409, data: capacityError };
        }

        const insertValues: any = {
          patientId,
          therapistId,
          internId,
          date,
          startTime: startTime.length === 5 ? `${startTime}:00` : startTime,
          endTime: endTime.length === 5 ? `${endTime}:00` : endTime,
          durationMinutes,
          organizationId,
          status,
          type,
          notes,
          isGroup,
          maxParticipants,
          currentParticipants,
          groupId: isUuid(rawGroupId) ? rawGroupId : null,
          isUnlimited,
          additionalNames,
          paymentStatus: paymentStatus ?? "pending",
          paymentAmount:
            paymentAmount === undefined || paymentAmount === null ? null : String(paymentAmount),
          paymentMethod,
          installments,
          packageId,
          paidAt: paymentStatus === "paid" ? new Date() : null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: therapistId,
        };

        console.log("[Appointments/Create] Final Insert Values:", JSON.stringify(insertValues));
        const result = await tx.insert(appointments).values(insertValues).returning();
        const row = result[0];
        if (!row) {
          throw new Error("Database insertion returned no rows");
        }
        console.log("[Appointments/Create] Success! Row ID:", row.id);
        return { status: 201, data: { data: normalizeAppointmentRow(row) } };
      })(db);

      if (response.status === 201) {
        const row = (response.data as any).data;

        await applyPaymentSideEffects(db, {
          organizationId,
          appointmentId: String(row.id),
          patientId: String(row.patient_id),
          packageId,
          paymentStatus: paymentStatus ?? "pending",
          paymentAmount,
          paymentMethod,
          installments,
          status,
          date,
          userId: user.uid,
        });

        c.executionCtx.waitUntil(
          (async () => {
            try {
              // 1. Push notification
              await sendPushToOrg(
                user.organizationId,
                {
                  title: "Novo agendamento",
                  body: `${row.patient_name ?? "Paciente"} — ${row.date ?? row.appointment_date} às ${row.start_time}`,
                  url: "/agenda",
                  tag: `appointment-new-${row.id}`,
                },
                c.env,
              ).catch(() => {});

              // 2. Trigger background event for automation (WhatsApp confirmation, etc)
              const patientData = await db.query.patients.findFirst({
                where: (p, { eq }) => eq(p.id, row.patient_id),
                columns: { fullName: true, phone: true },
              });

              await triggerBackgroundEvent(
                c.env,
                c.executionCtx,
                "appointment.created",
                {
                  appointmentId: row.id,
                  patientId: row.patient_id,
                  patientName: patientData?.fullName,
                  patientPhone: patientData?.phone,
                  date: row.date,
                  startTime: row.start_time,
                  organizationId: row.organization_id,
                },
                { id: user.uid },
                { delaySeconds: 60 },
              ).catch((err) => console.error("[Appointments/Create] Queue trigger failed:", err));

              // 3. Agenda o lembrete por evento (Workflow sleepUntil). Best-effort.
              const rem = await loadReminderInput(c.env, row.organization_id, row.id);
              if (rem) await scheduleReminder(c.env, rem.input, rem.rcfg);
            } catch (err) {
              console.error("[Appointments/Create] Background task error:", err);
            }
          })(),
        );
      }

      return c.json(response.data, response.status as any);
    } catch (error: any) {
      if (isConflictError(error)) {
        return c.json(
          { error: "Conflito de horário: o terapeuta já possui um agendamento neste período." },
          409,
        );
      }
      console.error("[Appointments/Create] Critical Error Catch-All:", error.message, error.stack);
      return c.json(
        {
          error: "Erro ao criar agendamento",
          details: error.message,
          code: error.code || "UNKNOWN_ERROR",
        },
        500,
      );
    }
  },
);

/**
 * POST /appointments/reminders/backfill — (admin) cria os workflows de lembrete
 * para todos os agendamentos FUTUROS ativos da org. Idempotente pelo id
 * determinístico `reminder-<id>` (não duplica). Acionar UMA vez no rollout.
 */
app.post("/reminders/backfill", requireAuth, requireRole(["admin"]), async (c) => {
  const user = c.get("user");
  const organizationId = user.organizationId;
  try {
    const pool = createPool(c.env);
    const res = await pool.query(
      `SELECT a.id, a.organization_id, a.patient_id,
              to_char(a.date, 'YYYY-MM-DD') AS date_str,
              substr(a.start_time::text, 1, 5) AS time_str,
              p.full_name AS patient_name, p.phone AS patient_phone,
              prof.full_name AS therapist_name,
              o.settings->'crm_whatsapp'->'reminders' AS rcfg
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       LEFT JOIN profiles prof ON prof.user_id = a.therapist_id::text
       JOIN organizations o ON o.id = a.organization_id
       WHERE a.organization_id = $1
         AND a.deleted_at IS NULL
         AND a.date >= CURRENT_DATE
         AND a.status NOT IN ('cancelado','faltou','cancelled','no_show','completed','concluido','atendido')
         AND p.phone IS NOT NULL
       ORDER BY a.date ASC
       LIMIT 1000`,
      [organizationId],
    );

    let scheduled = 0;
    for (const r of res.rows) {
      if (!r.time_str) continue;
      const input: ReminderApptInput = {
        id: String(r.id),
        organizationId: String(r.organization_id),
        patientId: r.patient_id ? String(r.patient_id) : null,
        patientPhone: r.patient_phone ?? null,
        patientName: r.patient_name ?? null,
        therapistName: r.therapist_name ?? null,
        dateStr: r.date_str,
        timeStr: r.time_str,
      };
      // Só conta e agenda quem é elegível (config habilitada + telefone +
      // sendAt ainda no futuro). Idempotente pelo id determinístico.
      if (!buildReminderParams(input, r.rcfg ?? null)) continue;
      await scheduleReminder(c.env, input, r.rcfg ?? null);
      scheduled++;
    }

    return c.json({ data: { candidates: res.rows.length, scheduled } });
  } catch (error: any) {
    console.error("[Appointments/Backfill] Error:", error?.message ?? error);
    return c.json({ error: "Erro no backfill de lembretes", details: error?.message }, 500);
  }
});

app.get("/last-updated", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "read");

  try {
    const result = await db
      .select({ last_updated_at: sql<string>`MAX(${appointments.updatedAt})` })
      .from(appointments)
      .where(and(withTenant(appointments, user.organizationId), isNull(appointments.deletedAt)));

    const lastUpdated = result[0]?.last_updated_at;
    return c.json({
      data: { last_updated_at: lastUpdated ? String(lastUpdated) : null },
    });
  } catch (error) {
    console.error("[Appointments/LastUpdated] Error:", error);
    return c.json({ data: { last_updated_at: null } });
  }
});

app.get("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "read");
  const id = c.req.param("id");
  if (!id) return c.json({ error: "ID é obrigatório" }, 400);
  if (!isUuid(id)) return c.json({ error: "ID inválido" }, 400);
  try {
    const organizationId = user.organizationId;

    const result = await db
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        therapistId: appointments.therapistId,
        internId: appointments.internId,
        date: sql<string>`${appointments.date}::text`,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        type: appointments.type,
        notes: appointments.notes,
        paymentStatus: appointments.paymentStatus,
        paymentAmount: appointments.paymentAmount,
        paymentMethod: appointments.paymentMethod,
        installments: appointments.installments,
        paymentLegacy: appointments.paymentLegacy,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
        isGroup: appointments.isGroup,
        isUnlimited: appointments.isUnlimited,
        additionalNames: appointments.additionalNames,
        patient_name: patients.fullName,
      })
      .from(appointments)
      .leftJoin(patients, eq(patients.id, appointments.patientId))
      .where(and(withTenant(appointments, organizationId, eq(appointments.id, id as string)), isNull(appointments.deletedAt)))
      .limit(1);

    const row = result[0];
    if (!row) return c.json({ error: "Agendamento não encontrado" }, 404);
    return c.json({ data: normalizeAppointmentRow(row) });
  } catch (error: any) {
    const requestId = c.get("requestId") || "unknown";
    console.error(`[Appointments/GetById] Error [Req: ${requestId}]:`, error.message, error.stack);
    return c.json(
      {
        error: "Erro ao buscar agendamento",
        details: error.message,
        requestId,
        stack: c.env.ENVIRONMENT !== "production" ? error.stack : undefined,
      },
      500,
    );
  }
});

const updateAppointmentHandler: MiddlewareHandler<{
  Bindings: Env;
  Variables: AuthVariables & CustomVariables;
}> = async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "write");
  const id = c.req.param("id");
  if (!id) return c.json({ error: "ID é obrigatório" }, 400);
  if (!isUuid(id)) return c.json({ error: "ID inválido" }, 400);
  try {
    const rawBody = await c.req.json();
    const body = sanitizeInput(rawBody);

    const organizationId = user.organizationId;

    const response = await (async (tx: typeof db) => {
      const currentResult = await tx
        .select({
          id: appointments.id,
          patientId: appointments.patientId,
          date: appointments.date,
          startTime: appointments.startTime,
          endTime: appointments.endTime,
          durationMinutes: appointments.durationMinutes,
          status: appointments.status,
        })
        .from(appointments)
        .where(withTenant(appointments, organizationId, eq(appointments.id, id as string)))
        .limit(1);

      const current = currentResult[0];
      if (!current) return { status: 404, data: { error: "Agendamento não encontrado" } };

      const date = body.date ?? body.appointment_date;
      const startTime = body.startTime ?? body.start_time ?? body.appointment_time;
      const explicitEndTime = body.endTime ?? body.end_time;
      const status = body.status;
      const notes = body.notes;
      const therapistIdInput = body.therapist_id ?? body.therapistId;
      const internIdInput = body.intern_id ?? body.internId;
      const rawDuration = body.duration ?? body.duration_minutes;
      const type = body.type !== undefined ? normalizeAppointmentType(body.type) : undefined;
      const room = body.room ?? body.room_id;
      const paymentStatus = body.payment_status ?? body.paymentStatus;
      const paymentAmount = body.payment_amount ?? body.paymentAmount;
      const rawPaymentMethod = body.payment_method ?? body.paymentMethod;
      const paymentMethod =
        rawPaymentMethod === undefined ? undefined : normalizePaymentMethod(rawPaymentMethod);
      const rawPackageId = body.session_package_id ?? body.package_id ?? body.packageId;
      const packageId =
        rawPackageId === undefined ? undefined : isUuid(rawPackageId) ? String(rawPackageId) : null;
      const ignoreCapacity = body.ignoreCapacity === true;

      const parsedDuration =
        rawDuration !== undefined ? parseInt(String(rawDuration), 10) : undefined;
      console.log("[DEBUG APPT UPDATE]", { id, status: body.status });
      const normalizedStatus =
        status !== undefined ? normalizeStatus(status) : String(current.status ?? "scheduled");

      const effectiveDate = date ?? current.date;
      const effectiveStartTime = startTime ?? current.startTime;
      const effectiveDuration = parsedDuration ?? Number(current.durationMinutes ?? 60);
      const calculatedEndTime =
        startTime !== undefined || parsedDuration !== undefined
          ? calculateEndTime(effectiveStartTime, effectiveDuration)
          : undefined;

      const finalEndTime = explicitEndTime ?? calculatedEndTime ?? current.endTime;
      // Só revalida capacidade quando:
      // 1. Mudou data/hora/duração (muda qual slot é ocupado), OU
      // 2. Status mudou de "não conta" para "conta" (nova carga no slot).
      // NÃO revalida quando agendado→atendido/presenca_confirmada→atendido: o slot
      // já estava ocupado por este appointment, portanto excluí-lo do count e recontá-lo
      // não altera a carga real.
      const currentStatusCountsTowardCapacity = countsTowardCapacity(
        String(current.status ?? "agendado"),
      );
      const newStatusCountsTowardCapacity = countsTowardCapacity(normalizedStatus);
      const statusAddsNewCapacityLoad =
        status !== undefined && newStatusCountsTowardCapacity && !currentStatusCountsTowardCapacity;
      const shouldRecheckCapacity =
        !ignoreCapacity &&
        (date !== undefined ||
          startTime !== undefined ||
          parsedDuration !== undefined ||
          explicitEndTime !== undefined ||
          statusAddsNewCapacityLoad);

      if (shouldRecheckCapacity) {
        const capacityError = await enforceCapacity(tx, organizationId, {
          date: effectiveDate,
          startTime: effectiveStartTime,
          endTime: finalEndTime,
          status: normalizedStatus,
          ignoreCapacity,
          excludeAppointmentId: id as string,
          useLock: true,
        });
        if (capacityError) {
          return { status: 409, data: capacityError };
        }
      }

      const updatePayload: any = {
        updatedAt: new Date(),
      };

      if (date !== undefined) updatePayload.date = date;
      if (startTime !== undefined) updatePayload.startTime = startTime;
      if (finalEndTime !== undefined) updatePayload.endTime = finalEndTime;
      if (status !== undefined) updatePayload.status = normalizedStatus;
      if (notes !== undefined) updatePayload.notes = notes;
      if (therapistIdInput !== undefined) updatePayload.therapistId = therapistIdInput || null;
      if (internIdInput !== undefined) {
        const resolved = await resolveInternId(tx, organizationId, internIdInput);
        if ("error" in resolved) return { status: 400, data: { error: resolved.error } };
        updatePayload.internId = resolved.value;
      }
      if (parsedDuration !== undefined) updatePayload.durationMinutes = parsedDuration;
      if (type !== undefined) updatePayload.type = type;
      if (room !== undefined) updatePayload.roomId = isUuid(room) ? room : null;
      if (paymentStatus !== undefined) {
        updatePayload.paymentStatus = paymentStatus;
        updatePayload.paidAt = paymentStatus === "paid" ? new Date() : null;
        // Registrar o pagamento tira o atendimento da categoria "migrado sem
        // registro": agora ele tem registro.
        if (paymentStatus === "paid") updatePayload.paymentLegacy = false;
      }
      if (paymentAmount !== undefined)
        updatePayload.paymentAmount = paymentAmount === null ? null : String(paymentAmount);
      if (paymentMethod !== undefined) {
        updatePayload.paymentMethod = paymentMethod;
        // Parcelas só fazem sentido no crédito; trocar a forma zera o parcelamento.
        updatePayload.installments = normalizeInstallments(body.installments, paymentMethod);
      } else if (body.installments !== undefined) {
        updatePayload.installments = normalizeInstallments(body.installments, "credito");
      }
      if (packageId !== undefined) updatePayload.packageId = packageId;
      if (body.isGroup !== undefined || body.is_group !== undefined)
        updatePayload.isGroup = body.isGroup ?? body.is_group;
      if (body.isUnlimited !== undefined || body.is_unlimited !== undefined)
        updatePayload.isUnlimited = body.isUnlimited ?? body.is_unlimited;
      if (body.additionalNames !== undefined || body.additional_names !== undefined)
        updatePayload.additionalNames = body.additionalNames ?? body.additional_names;

      if (Object.keys(updatePayload).length === 1) {
        return { status: 400, data: { error: "Nenhum campo para atualizar" } };
      }

      const result = await tx
        .update(appointments)
        .set(updatePayload)
        .where(withTenant(appointments, organizationId, eq(appointments.id, id as string)))
        .returning();

      const row = result[0];
      if (!row) return { status: 404, data: { error: "Agendamento não encontrado" } };
      return { status: 200, data: { data: normalizeAppointmentRow(row) } };
    })(db);

    if (response.status >= 400) {
      return c.json(response.data, response.status as any);
    }

    const row = (response.data as any).data;

    await applyPaymentSideEffects(db, {
      organizationId,
      appointmentId: String(row.id),
      patientId: String(row.patient_id ?? row.patientId),
      packageId: row.package_id ?? null,
      paymentStatus: row.payment_status ?? null,
      paymentAmount: row.payment_amount,
      paymentMethod: row.payment_method ?? null,
      installments: Number(row.installments) || 1,
      status: String(row.status ?? ""),
      date: String(row.date ?? "").substring(0, 10),
      userId: user.uid,
    });

    // Push side effects to background to keep response fast
    c.executionCtx.waitUntil(
      (async () => {
        try {
          // Real-time Broadcast
          await broadcastToOrg(c.env, organizationId, {
            type: "APPOINTMENT_UPDATED",
            payload: { id: row.id, action: "updated", timestamp: new Date().toISOString() },
          });

          // Background events based on status change
          if (row.status === "atendido") {
            const patientRow = await db
              .select({
                fullName: patients.fullName,
                phone: patients.phone,
              })
              .from(patients)
              .where(eq(patients.id, row.patientId))
              .limit(1)
              .then((res) => res[0]);

            await triggerBackgroundEvent(
              c.env,
              c.executionCtx,
              "appointment.completed",
              {
                organizationId: user.organizationId,
                appointmentId: row.id,
                patientId: row.patientId,
                name: patientRow?.fullName,
                phone: patientRow?.phone,
              },
              { id: user.uid },
            );
          } else {
            await triggerBackgroundEvent(
              c.env,
              c.executionCtx,
              "appointment.updated",
              {
                appointmentId: row.id,
                patientId: row.patientId,
                date: row.date,
                startTime: row.startTime,
                status: row.status,
              },
              { id: user.uid },
              { delaySeconds: 60 },
            );
          }

          // Lembrete por evento: reagenda no novo horário ou cancela se terminal.
          const dateChanged = body.date !== undefined || body.appointment_date !== undefined;
          const timeChanged =
            body.startTime !== undefined ||
            body.start_time !== undefined ||
            body.appointment_time !== undefined;
          const reminderAction = reminderActionForUpdate({
            dateChanged,
            timeChanged,
            newStatus: row.status,
          });
          if (reminderAction === "cancel") {
            await cancelReminder(c.env, row.id);
          } else if (reminderAction === "reschedule") {
            const rem = await loadReminderInput(c.env, organizationId, row.id);
            if (rem) await rescheduleReminder(c.env, rem.input, rem.rcfg);
          }

          // Audit Log placeholder (could be a DB insert or external service)
          console.log(`[Audit] Appointment ${row.id} updated by user ${user.uid}`);
        } catch (bgError: any) {
          console.error(
            "[Appointments/Update] Background Task Error:",
            bgError?.message ?? bgError,
          );
        }
      })(),
    );

    return c.json({ data: normalizeAppointmentRow(row) });
  } catch (error: any) {
    const requestId = c.get("requestId") || "unknown";
    console.error(
      `[Appointments/Update] Critical Error [Req: ${requestId}]:`,
      error.message,
      error.stack,
    );
    if (isConflictError(error)) {
      return c.json(
        {
          error: "Conflito de horário: o terapeuta já possui um agendamento neste período.",
          requestId,
        },
        409,
      );
    }
    return c.json(
      {
        error: "Erro ao atualizar agendamento",
        details: error.message,
        requestId,
        stack: c.env.ENVIRONMENT !== "production" ? error.stack : undefined,
      },
      500,
    );
  }
};

app.patch("/:id", requireAuth, updateAppointmentHandler);
app.put("/:id", requireAuth, updateAppointmentHandler);

app.post("/:id/cancel", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "write");
  const pool = createPool(c.env);
  const id = c.req.param("id");
  if (!id) return c.json({ error: "ID é obrigatório" }, 400);
  if (!isUuid(id)) return c.json({ error: "ID inválido" }, 400);

  try {
    const body = await c.req.json().catch(() => ({}));

    const organizationId = user.organizationId;

    // Get appointment details before canceling (for waitlist notification)
    const apptResult = await db
      .select({
        id: appointments.id,
        date: appointments.date,
        startTime: appointments.startTime,
        patientId: appointments.patientId,
      })
      .from(appointments)
      .where(withTenant(appointments, organizationId, eq(appointments.id, id)))
      .limit(1);

    const currentAppt = apptResult[0];
    if (!currentAppt) return c.json({ error: "Agendamento não encontrado" }, 404);

    const result = await db
      .update(appointments)
      .set({
        status: "cancelado",
        cancellationReason: body.reason ?? null,
        cancelledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(withTenant(appointments, organizationId, eq(appointments.id, id)))
      .returning({ id: appointments.id });

    const row = result[0];

    if (!row) return c.json({ error: "Agendamento não encontrado" }, 404);

    // Excluir o atendimento tem que desfazer o que ele gerou: a receita sai do
    // caixa e a sessao volta para o saldo do pacote. Sem isto, apagar um
    // atendimento pago deixava a receita no financeiro para sempre.
    await applyPaymentSideEffects(db, {
      organizationId,
      appointmentId: id,
      patientId: String(currentAppt.patientId ?? ""),
      packageId: null,
      paymentStatus: "pending",
      paymentAmount: null,
      paymentMethod: null,
      installments: 1,
      status: "cancelado",
      date: String(currentAppt.date ?? "").substring(0, 10),
      userId: user.uid,
    });

    // Check waitlist for this specific date/time slot
    c.executionCtx.waitUntil(
      (async () => {
        try {
          // Broadcast appointment cancellation
          await broadcastToOrg(c.env, organizationId, {
            type: "APPOINTMENT_UPDATED",
            payload: { id, action: "cancelado", timestamp: new Date().toISOString() },
          });
          console.log(`[Audit] Appointment ${id} cancelled by user ${user.uid}`);

          // Cancela o lembrete por evento (best-effort).
          await cancelReminder(c.env, id);

          // Check appointment_waitlist for matching slot
          const waitlistResult = await pool.query(
            `SELECT * FROM appointment_waitlist
             WHERE clinic_id = $1
               AND target_date = $2
               AND target_time = $3
               AND status = 'waiting'
             ORDER BY created_at ASC
             LIMIT 1
             FOR UPDATE SKIP LOCKED`,
            [organizationId, currentAppt.date, currentAppt.startTime],
          );

          if (waitlistResult.rows.length > 0) {
            const waitlistEntry = waitlistResult.rows[0];

            // Update waitlist entry to notified
            await pool.query(
              `UPDATE appointment_waitlist
               SET status = 'notified', notified_at = NOW(), updated_at = NOW()
               WHERE id = $1`,
              [waitlistEntry.id],
            );

            // Broadcast waitlist notification
            await broadcastToOrg(c.env, organizationId, {
              type: "WAITLIST_SLOT_AVAILABLE",
              payload: {
                waitlist_id: waitlistEntry.id,
                patient_id: waitlistEntry.patient_id,
                patient_name: waitlistEntry.patient_name,
                patient_phone: waitlistEntry.patient_phone,
                target_date: waitlistEntry.target_date,
                target_time: waitlistEntry.target_time?.slice(0, 5),
              },
            });

            console.log(`[Waitlist] Notified patient ${waitlistEntry.patient_id} for slot ${currentAppt.date} ${currentAppt.startTime}`);
          }
        } catch (err) {
          console.error("[Appointments/Cancel] Broadcast/Waitlist failed:", err);
        }
      })(),
    );

    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ error: "Erro ao cancelar agendamento", details: error.message }, 500);
  }
});

app.delete("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "write");
  const pool = createPool(c.env);
  const id = c.req.param("id");
  if (!id) return c.json({ error: "ID é obrigatório" }, 400);
  if (!isUuid(id)) return c.json({ error: "ID inválido" }, 400);

  try {
    const organizationId = user.organizationId;

    // Get appointment details before deleting (for waitlist notification)
    const apptResult = await db
      .select({
        id: appointments.id,
        date: appointments.date,
        startTime: appointments.startTime,
        patientId: appointments.patientId,
      })
      .from(appointments)
      .where(withTenant(appointments, organizationId, eq(appointments.id, id)))
      .limit(1);

    const currentAppt = apptResult[0];
    if (!currentAppt) return c.json({ error: "Agendamento não encontrado" }, 404);

    const result = await db
      .update(appointments)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(withTenant(appointments, organizationId, eq(appointments.id, id)))
      .returning({ id: appointments.id });

    const row = result[0];

    if (!row) return c.json({ error: "Agendamento não encontrado" }, 404);

    // Excluir tem que desfazer o que o atendimento gerou: a receita sai do caixa
    // e a sessao volta ao saldo do pacote. Sem isto, apagar um atendimento pago
    // deixava a receita no financeiro para sempre.
    await applyPaymentSideEffects(db, {
      organizationId,
      appointmentId: id,
      patientId: String(currentAppt.patientId ?? ""),
      packageId: null,
      paymentStatus: "pending",
      paymentAmount: null,
      paymentMethod: null,
      installments: 1,
      status: "cancelado",
      date: String(currentAppt.date ?? "").substring(0, 10),
      userId: user.uid,
    });

    // Check waitlist for this specific date/time slot
    c.executionCtx.waitUntil(
      (async () => {
        try {
          // Broadcast appointment deletion
          await broadcastToOrg(c.env, organizationId, {
            type: "APPOINTMENT_UPDATED",
            payload: { id, action: "deleted", timestamp: new Date().toISOString() },
          });

          // Cancela o lembrete por evento (best-effort).
          await cancelReminder(c.env, id);

          // Check appointment_waitlist for matching slot
          const waitlistResult = await pool.query(
            `SELECT * FROM appointment_waitlist
             WHERE clinic_id = $1
               AND target_date = $2
               AND target_time = $3
               AND status = 'waiting'
             ORDER BY created_at ASC
             LIMIT 1
             FOR UPDATE SKIP LOCKED`,
            [organizationId, currentAppt.date, currentAppt.startTime],
          );

          if (waitlistResult.rows.length > 0) {
            const waitlistEntry = waitlistResult.rows[0];

            // Update waitlist entry to notified
            await pool.query(
              `UPDATE appointment_waitlist
               SET status = 'notified', notified_at = NOW(), updated_at = NOW()
               WHERE id = $1`,
              [waitlistEntry.id],
            );

            // Broadcast waitlist notification
            await broadcastToOrg(c.env, organizationId, {
              type: "WAITLIST_SLOT_AVAILABLE",
              payload: {
                waitlist_id: waitlistEntry.id,
                patient_id: waitlistEntry.patient_id,
                patient_name: waitlistEntry.patient_name,
                patient_phone: waitlistEntry.patient_phone,
                target_date: waitlistEntry.target_date,
                target_time: waitlistEntry.target_time?.slice(0, 5),
              },
            });

            console.log(`[Waitlist] Notified patient ${waitlistEntry.patient_id} for slot ${currentAppt.date} ${currentAppt.startTime}`);
          }
        } catch (err) {
          console.error("[Appointments/Delete] Broadcast/Waitlist failed:", err);
        }
      })(),
    );

    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ error: "Erro ao excluir agendamento", details: error.message }, 500);
  }
});

// POST /api/appointments/:id/qr-token — Generate QR check-in token (fisio only, requires auth)
app.post("/:id/qr-token", requireAuth, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  if (!isUuid(id)) return c.json({ error: "ID inválido" }, 400);

  const pool = createPool(c.env);

  const appt = await pool.query(
    `SELECT id, patient_id, appointment_date, start_time, organization_id
     FROM appointments WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL LIMIT 1`,
    [id, user.organizationId],
  );
  if (!appt.rows.length) return c.json({ error: "Agendamento não encontrado" }, 404);

  // Generate a cryptographically random token
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(tokenBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

  await pool.query(
    `UPDATE appointments
     SET checkin_token = $1, checkin_token_expires_at = $2
     WHERE id = $3 AND organization_id = $4`,
    [token, expiresAt.toISOString(), id, user.organizationId],
  );

  const baseUrl = c.env.PAGES_URL ?? "https://moocafisio.com.br";
  const url = `${baseUrl}/checkin?token=${token}`;

  return c.json({ data: { url, expiresAt: expiresAt.toISOString() } });
});

export { app as appointmentsRoutes };
