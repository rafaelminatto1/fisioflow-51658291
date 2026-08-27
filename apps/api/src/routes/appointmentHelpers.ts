/**
 * appointmentHelpers — funções puras e helpers de capacidade extraídas de appointments.ts.
 */
import { eq, sql } from "drizzle-orm";
import { patientPackages, packageUsage, financialAccounts } from "@fisioflow/db";
import { withTenant } from "../lib/db-utils";
import { isUuid } from "../lib/validators";

export const STATUS_MAP: Record<string, string> = {
  // Canonical PT-BR enum values stored in the database (pass-through)
  agendado: "agendado",
  atendido: "atendido",
  avaliacao: "avaliacao",
  cancelado: "cancelado",
  faltou: "faltou",
  faltou_com_aviso: "faltou_com_aviso",
  faltou_sem_aviso: "faltou_sem_aviso",
  nao_atendido: "nao_atendido",
  nao_atendido_sem_cobranca: "nao_atendido_sem_cobranca",
  presenca_confirmada: "presenca_confirmada",
  remarcar: "remarcar",

  // Legacy English aliases -> canonical PT-BR enum values
  scheduled: "agendado",
  confirmed: "presenca_confirmada",
  in_progress: "atendido",
  completed: "atendido",
  evaluation: "avaliacao",
  cancelled: "cancelado",
  no_show: "faltou",
  rescheduled: "remarcar",

  // Other accepted aliases -> canonical PT-BR enum values
  aguardando: "agendado",
  aguardando_confirmacao: "agendado",
  confirmado: "presenca_confirmada",
  em_andamento: "atendido",
  concluido: "atendido",
  falta: "faltou",
  remarcado: "remarcar",
  reagendado: "remarcar",
};

export const APPOINTMENT_TYPE_MAP: Record<string, string> = {
  "avaliação inicial": "evaluation",
  "avaliacao inicial": "evaluation",
  avaliacao: "evaluation",
  evaluation: "evaluation",
  fisioterapia: "session",
  session: "session",
  sessão: "session",
  sessao: "session",
  osteopatia: "session",
  reabilitação: "session",
  reabilitacao: "session",
  drenagem: "session",
  drenagem_linfatica: "session",
  massagem: "session",
  rpg: "session",
  pilates: "session",
  reavaliação: "reassessment",
  reavaliacao: "reassessment",
  reassessment: "reassessment",
  grupo: "group",
  group: "group",
  retorno: "return",
  return: "return",
  outro: "session",
};

const VALID_STATUSES = new Set([
  "agendado",
  "atendido",
  "avaliacao",
  "cancelado",
  "faltou",
  "faltou_com_aviso",
  "faltou_sem_aviso",
  "nao_atendido",
  "nao_atendido_sem_cobranca",
  "presenca_confirmada",
  "remarcar",
]);

export function normalizeStatus(raw: string | undefined): string {
  if (!raw) return "agendado";
  const normalized = raw.toLowerCase().trim().replace(/\s+/g, "_");
  if (VALID_STATUSES.has(normalized)) return normalized;
  if (STATUS_MAP[normalized]) return STATUS_MAP[normalized];
  return /^[a-z0-9_]{2,80}$/.test(normalized) ? normalized : "agendado";
}

export function normalizeAppointmentType(raw: string | undefined): string {
  if (!raw) return "session";
  const normalized = raw.toLowerCase().trim();
  return APPOINTMENT_TYPE_MAP[normalized] ?? "session";
}

export function presentAppointmentType(raw: string | undefined): string {
  switch (normalizeAppointmentType(raw)) {
    case "evaluation":
      return "Avaliação Inicial";
    case "reassessment":
      return "Reavaliação";
    case "group":
      return "Grupo";
    case "return":
      return "Retorno";
    case "session":
    default:
      return "Fisioterapia";
  }
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(":").map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;
  const normalizedMinutes = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const endHours = Math.floor(normalizedMinutes / 60);
  const endMinutes = normalizedMinutes % 60;
  return `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`;
}

export function sanitizeAppointmentRow(row: Record<string, unknown>): Record<string, unknown> {
  const startTime =
    row.start_time && row.start_time !== "" && row.start_time !== "null"
      ? (row.start_time as string).substring(0, 5)
      : "08:00";

  const duration = parseInt(String(row.duration_minutes ?? "60"), 10) || 60;

  const endTime =
    row.end_time && row.end_time !== "" && row.end_time !== "null"
      ? (row.end_time as string).substring(0, 5)
      : calculateEndTime(startTime, duration);

  return { ...row, start_time: startTime, end_time: endTime, duration_minutes: duration };
}

export function isConflictError(err: { code?: string; message?: string }): boolean {
  return (
    err.code === "23P01" || // exclusion_violation
    err.code === "23505" || // unique_violation
    (!!err.message &&
      (err.message.includes("no_overlapping_therapist_appointments") ||
        err.message.includes("duplicate key value violates unique constraint")))
  );
}

export function countsTowardCapacity(status: string): boolean {
  const normalized = normalizeStatus(status);
  return ![
    "cancelado",
    "faltou",
    "faltou_com_aviso",
    "faltou_sem_aviso",
    "nao_atendido",
    "nao_atendido_sem_cobranca",
    "remarcar",
  ].includes(normalized);
}

async function statusCountsTowardCapacity(
  db: any,
  organizationId: string,
  status: string,
): Promise<boolean> {
  const normalized = normalizeStatus(status);
  try {
    const result = await db.execute(sql`
      SELECT counts_toward_capacity
      FROM appointment_status_settings
      WHERE organization_id = ${organizationId}
        AND key = ${normalized}
      LIMIT 1
    `);
    const value = result.rows?.[0]?.counts_toward_capacity;
    if (typeof value === "boolean") return value;
  } catch (error: any) {
    if (!String(error?.message ?? "").includes("does not exist")) throw error;
  }
  return countsTowardCapacity(normalized);
}

export async function getIntervalCapacity(
  db: any,
  organizationId: string,
  date: string,
  startTime: string,
  endTime: string,
): Promise<number> {
  try {
    const result = await db.execute(sql`
      SELECT MIN(max_patients)::int AS capacity
      FROM schedule_capacity
      WHERE organization_id = ${organizationId}
        AND day_of_week = EXTRACT(DOW FROM ${date}::date)
        AND start_time < ${endTime}::time
        AND end_time > ${startTime}::time
    `);
    const capacity = Number(result.rows?.[0]?.capacity ?? 1);
    return Number.isFinite(capacity) && capacity > 0 ? capacity : 1;
  } catch (error: any) {
    if (error?.message?.includes("does not exist")) return 1;
    throw error;
  }
}

export async function getOverlappingAppointments(
  db: any,
  organizationId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeAppointmentId?: string,
  useLock?: boolean,
): Promise<Array<{ id: string; patientId: string; startTime: string; date: string }>> {
  try {
    const safeOrgId = isUuid(organizationId)
      ? organizationId
      : "00000000-0000-0000-0000-000000000000";
    const result = await db.execute(sql`
      SELECT id, patient_id AS "patientId", start_time AS "startTime", date
      FROM appointments
      WHERE organization_id = ${safeOrgId}::uuid
        AND date = ${date}::date
        AND status::text NOT IN (
          'cancelado', 'cancelled',
          'faltou', 'faltou_com_aviso', 'faltou_sem_aviso',
          'nao_atendido', 'nao_atendido_sem_cobranca', 'no_show',
          'remarcar', 'remarcado', 'rescheduled'
        )
        AND NOT EXISTS (
          SELECT 1
          FROM appointment_status_settings ass
          WHERE ass.organization_id = appointments.organization_id
            AND ass.key = appointments.status::text
            AND ass.counts_toward_capacity = FALSE
        )
        AND deleted_at IS NULL
        AND start_time < ${endTime}::time
        AND end_time > ${startTime}::time
        ${excludeAppointmentId && isUuid(excludeAppointmentId) ? sql`AND id != ${excludeAppointmentId}::uuid` : sql``}
      ORDER BY start_time ASC, created_at ASC
      ${useLock ? sql`FOR UPDATE` : sql``}
    `);
    return (result.rows || []) as any;
  } catch (error: any) {
    console.error("[getOverlappingAppointments] Query failed:", error.message);
    if (error.message.includes("does not exist")) return [];
    throw error;
  }
}

export async function enforceCapacity(
  db: any,
  organizationId: string,
  payload: {
    date: string;
    startTime: string;
    endTime: string;
    status: string;
    ignoreCapacity?: boolean;
    excludeAppointmentId?: string;
    useLock?: boolean;
  },
) {
  if (
    payload.ignoreCapacity ||
    !(await statusCountsTowardCapacity(db, organizationId, payload.status))
  ) {
    return null;
  }

  const capacity = await getIntervalCapacity(
    db,
    organizationId,
    payload.date,
    payload.startTime,
    payload.endTime,
  );
  const conflicts = await getOverlappingAppointments(
    db,
    organizationId,
    payload.date,
    payload.startTime,
    payload.endTime,
    payload.excludeAppointmentId,
    payload.useLock,
  );

  if (conflicts.length < capacity) return null;

  return {
    error: "Capacidade do horário excedida para este intervalo.",
    capacity,
    total: conflicts.length + 1,
    conflicts,
  };
}

export function sanitizeInput(data: any): any {
  if (data === null || data === undefined) return null;
  if (typeof data === "string") {
    const trimmed = data.trim();
    if (trimmed === "" || trimmed === "null" || trimmed === "undefined") return null;
    return trimmed;
  }
  if (Array.isArray(data)) return data.map(sanitizeInput);
  if (typeof data === "object") {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, sanitizeInput(v)]));
  }
  return data;
}

export function toPositiveInteger(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function toBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "sim"].includes(normalized)) return true;
    if (["false", "0", "no", "nao", "não"].includes(normalized)) return false;
  }
  return fallback;
}

/**
 * Reconcilia os efeitos financeiros de um agendamento: débito de pacote e
 * lançamento de receita. Roda no servidor depois do create/update.
 *
 * "Reconcilia", e não "cria": o agendamento é a fonte da verdade, e o
 * financeiro é derivado dele. A primeira versão só sabia inserir, então
 * corrigir o valor não atualizava o lançamento e desmarcar "sessão paga"
 * deixava a receita lá — o caixa passava a mentir depois de qualquer edição.
 *
 * Três desfechos possíveis para cada efeito: criar, atualizar ou desfazer.
 * Idempotente pelos vínculos `package_usage.appointment_id` e
 * `financial_accounts.appointment_id`, então reenviar o mesmo update não
 * duplica nem some com nada.
 *
 * Best-effort: falha aqui não invalida o agendamento já gravado, só é logada.
 */
export async function applyPaymentSideEffects(
  db: any,
  params: {
    organizationId: string;
    appointmentId: string;
    patientId: string;
    packageId: string | null;
    paymentStatus: string | null;
    paymentAmount: unknown;
    paymentMethod: string | null;
    installments: number;
    status: string;
    date: string;
    userId: string;
  },
) {
  // Status que não cobram (faltou, cancelado...) anulam o pagamento, mesmo que
  // o registro ainda diga "paid" — daí o efeito ser desfeito, não ignorado.
  const cobravel = countsTowardCapacity(params.status);
  const pago = params.paymentStatus === "paid" && cobravel;

  await reconciliarPacote(db, params, pago);
  await reconciliarReceita(db, params, pago);
}

/**
 * Confere, ANTES de gravar, se dá para cobrar esta sessão do pacote escolhido.
 *
 * O débito em si é best-effort e roda depois do insert: quando o pacote não
 * tinha saldo ele simplesmente não debitava e ninguém ficava sabendo — o
 * atendimento nascia "pago por pacote" e sumia do caixa. Aqui a mesma condição
 * vira um 400 com motivo, antes de existir agendamento.
 *
 * `appointmentId` presente = edição: se a sessão JÁ debita este mesmo pacote,
 * o saldo atual já a inclui e revalidar recusaria um update inocente.
 */
export async function validarSaldoDoPacote(
  db: any,
  params: {
    organizationId: string;
    packageId: string | null;
    paymentStatus: string | null | undefined;
    status: string;
    appointmentId?: string;
  },
): Promise<{ error: string } | null> {
  if (!params.packageId) return null;
  if (params.paymentStatus !== "paid") return null;
  if (!countsTowardCapacity(params.status)) return null;

  if (params.appointmentId) {
    const [uso] = await db
      .select({ patientPackageId: packageUsage.patientPackageId })
      .from(packageUsage)
      .where(eq(packageUsage.appointmentId, params.appointmentId))
      .limit(1);
    if (uso && String(uso.patientPackageId) === String(params.packageId)) return null;
  }

  const [pacote] = await db
    .select({
      remainingSessions: patientPackages.remainingSessions,
      status: patientPackages.status,
    })
    .from(patientPackages)
    .where(
      withTenant(patientPackages, params.organizationId, eq(patientPackages.id, params.packageId)),
    )
    .limit(1);

  if (!pacote) {
    return { error: "O pacote informado não existe nesta clínica." };
  }
  if ((pacote.remainingSessions ?? 0) <= 0) {
    return {
      error:
        "O pacote escolhido não tem sessões restantes. Registre um novo pacote ou cobre a sessão como avulsa.",
    };
  }
  return null;
}

/** Debita a sessão do pacote, devolve quando deixa de ser por pacote, e troca o débito se o pacote mudou. */
async function reconciliarPacote(
  db: any,
  params: Parameters<typeof applyPaymentSideEffects>[1],
  pago: boolean,
) {
  const devePorPacote = pago && Boolean(params.packageId);

  try {
    const [uso] = await db
      .select({ id: packageUsage.id, patientPackageId: packageUsage.patientPackageId })
      .from(packageUsage)
      .where(eq(packageUsage.appointmentId, params.appointmentId))
      .limit(1);

    const usoObsoleto = uso && (!devePorPacote || uso.patientPackageId !== params.packageId);

    if (usoObsoleto) {
      await devolverSessao(db, params.organizationId, uso.patientPackageId);
      await db.delete(packageUsage).where(eq(packageUsage.id, uso.id));
    }

    if (devePorPacote && (!uso || usoObsoleto)) {
      await debitarSessao(db, params);
    }
  } catch (err: any) {
    console.error("[Appointments/Payment] Falha ao reconciliar pacote:", err?.message ?? err);
  }
}

async function debitarSessao(db: any, params: Parameters<typeof applyPaymentSideEffects>[1]) {
  const [pacote] = await db
    .select()
    .from(patientPackages)
    .where(
      withTenant(patientPackages, params.organizationId, eq(patientPackages.id, params.packageId!)),
    )
    .limit(1);

  if (!pacote || (pacote.remainingSessions ?? 0) <= 0) return;

  const restantes = (pacote.remainingSessions ?? 0) - 1;
  await db
    .update(patientPackages)
    .set({
      usedSessions: (pacote.usedSessions ?? 0) + 1,
      remainingSessions: restantes,
      lastUsedAt: new Date(),
      status: restantes <= 0 ? "used" : pacote.status,
      updatedAt: new Date(),
    })
    .where(
      withTenant(patientPackages, params.organizationId, eq(patientPackages.id, params.packageId!)),
    );

  await db.insert(packageUsage).values({
    organizationId: params.organizationId,
    patientPackageId: params.packageId,
    patientId: params.patientId,
    appointmentId: params.appointmentId,
    usedAt: new Date(),
    createdBy: params.userId,
  });
}

/** Devolve a sessão ao saldo e reabre o pacote se ele havia sido esgotado por ela. */
async function devolverSessao(db: any, organizationId: string, patientPackageId: string) {
  const [pacote] = await db
    .select()
    .from(patientPackages)
    .where(withTenant(patientPackages, organizationId, eq(patientPackages.id, patientPackageId)))
    .limit(1);

  if (!pacote) return;

  const restantes = (pacote.remainingSessions ?? 0) + 1;
  await db
    .update(patientPackages)
    .set({
      usedSessions: Math.max((pacote.usedSessions ?? 0) - 1, 0),
      remainingSessions: restantes,
      status: pacote.status === "used" && restantes > 0 ? "active" : pacote.status,
      updatedAt: new Date(),
    })
    .where(withTenant(patientPackages, organizationId, eq(patientPackages.id, patientPackageId)));
}

/** Cria, atualiza ou remove a receita do atendimento em `financial_accounts`. */
async function reconciliarReceita(
  db: any,
  params: Parameters<typeof applyPaymentSideEffects>[1],
  pago: boolean,
) {
  const valor = Number(params.paymentAmount);
  // Pagamento por pacote não gera receita nova: ela foi reconhecida na venda.
  const porPacote = params.paymentMethod === "package" || Boolean(params.packageId);
  const deveTerReceita = pago && !porPacote && Number.isFinite(valor) && valor > 0;

  try {
    const [lancamento] = await db
      .select({ id: financialAccounts.id })
      .from(financialAccounts)
      .where(eq(financialAccounts.appointmentId, params.appointmentId))
      .limit(1);

    if (!deveTerReceita) {
      if (lancamento) {
        await db.delete(financialAccounts).where(eq(financialAccounts.id, lancamento.id));
      }
      return;
    }

    const campos = {
      type: "receita",
      amount: String(valor),
      status: "pago",
      description: "Sessão de fisioterapia",
      // Competência é a data do atendimento; caixa é o dia em que se registrou.
      // Importa para atendimento antigo cobrado hoje: a receita entra hoje.
      dueDate: params.date,
      paidAt: hojeYMD(),
      patientId: params.patientId,
      appointmentId: params.appointmentId,
      category: "atendimento",
      paymentMethod: params.paymentMethod,
      notes: params.installments > 1 ? `Parcelado em ${params.installments}x` : null,
      updatedAt: new Date(),
    };

    if (lancamento) {
      await db
        .update(financialAccounts)
        .set(campos)
        .where(eq(financialAccounts.id, lancamento.id));
    } else {
      await db.insert(financialAccounts).values({ organizationId: params.organizationId, ...campos });
    }
  } catch (err: any) {
    console.error("[Appointments/Payment] Falha ao reconciliar receita:", err?.message ?? err);
  }
}

function hojeYMD(): string {
  return new Date().toISOString().slice(0, 10);
}
