import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb, createPool } from "../lib/db";
import { requireAuth, type AuthUser } from "../lib/auth";
import { broadcastToOrg } from "../lib/realtime";
import { extFromContentType } from "../lib/media-mirror";
import { logEvent } from "../lib/logger";
import { maskPhone } from "../lib/phone";
import {
  getInboxConversations,
  getConversationWithMessages,
  addMessage,
  findOrCreateConversation as findOrCreateConversationSvc,
  assignConversation as assignConversationSvc,
  transferConversation as transferConversationSvc,
  addInternalNote,
  updateConversationStatus,
  getConversationMetrics,
  resolveProfileUuid,
  updateConversationFields,
  markConversationDeleted,
  restoreConversation,
  editMessageContent,
  markMessageDeleted,
  getDeleteForEveryoneDeadline,
  canDeleteForEveryone,
  WHATSAPP_DELETE_FOR_EVERYONE_WINDOW_HOURS,
} from "../lib/whatsapp-conversations";
import { sendReplyButtons, sendListMessage, sendFlowMessage } from "../lib/whatsapp-interactive";
import { resolveOrCreateContact, linkContactToPatient } from "../lib/whatsapp-identity";
import { isUuid } from "../lib/validators";
import { runAi, readAiText } from "../lib/ai-native";
import { WORKERS_AI_MODELS } from "../lib/workersAi";
import { computeLeadScore } from "../lib/leadScore";
import { computeFunnelConversion } from "../lib/funnelReport";
import {
  buildAiHistory,
  SUMMARY_SYSTEM_PROMPT,
  SUGGEST_SYSTEM_PROMPT,
  NEXT_ACTION_SYSTEM_PROMPT,
  SUGGEST_KB_SYSTEM_PROMPT,
  lastInboundText,
  buildKbContextBlock,
} from "../lib/inboxAi";
import { searchAiSearch } from "../lib/cloudflareAiSearch";
import { writeEvent } from "../lib/analytics";
import { WhatsAppService, sendWhatsAppReadReceipt } from "../lib/whatsapp";
import { AUTOMATION_TEMPLATES, automationTemplatePayload } from "../lib/whatsappAutomationTemplates";
import { DEFAULT_REMINDER_CONFIG, resolveReminderConfig } from "../lib/reminderScheduling";
import {
  InstagramApiError,
  backfillInstagramProfilesForOrganization,
  isTokenLikelyExpired,
  persistInstagramProfileSyncState,
  readInstagramProfileSyncState,
} from "../lib/instagram-profile";
import {
  getInstagramSendError,
  isInstagramOutsideWindowError,
  sendInstagramMessage,
  sendInstagramText,
} from "./instagram-webhook";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env; Variables: { user: AuthUser } }>();

// ─── Config do CRM·WhatsApp (armazenada em organizations.settings.crm_whatsapp) ───
export const CONCIERGE_INTENTS = ["scheduling", "information", "urgent", "other"] as const;

const DEFAULT_CONCIERGE_CONFIG = {
  enabled: true,
  autoReplyNewLeads: true,
  approvalIntents: ["urgent"] as string[],
  greetingTone: "acolhedor" as "acolhedor" | "direto" | "formal",
  availabilityAutoReply: false,
  availabilityScope: "organization" as "organization" | "public_profile",
  availabilityProfileSlug: "",
  // SLA de resposta humana (#1 speed-to-lead): alerta se um lead aguarda há X min.
  slaEnabled: true,
  slaMinutes: 10,
  webchatSlaMinutes: 2,
  // Auto-reply do Concierge no chat do site (independente do WhatsApp).
  webchatAutoReply: true,
  webchatReplyDelaySeconds: 10,
  // Auto-reply do Concierge no Instagram (com atraso: dá chance do humano atender primeiro).
  instagramAutoReply: false,
  instagramReplyDelayMinutes: 3,
  // Tempo (em horas) que o Concierge fica em silêncio depois que um atendente
  // humano responde na conversa. 0 = pausa até a conversa ser resolvida/fechada.
  humanReplyPauseHours: 0,
  // Identidade + base de conhecimento do Concierge (vazio = defaults da Activity).
  attendantName: "Rafael",
  clinicName: "Activity Fisioterapia",
  knowledgeBase: "",
  // Divulga que é um assistente virtual na 1ª saudação (transparência). Desligue
  // para manter a persona humana ("Sou o Rafael...").
  discloseAi: true,
};

const DEFAULT_FUNNEL_STAGES = [
  { key: "lead", label: "Novo lead", color: "264 50% 50%" },
  { key: "contact", label: "Aguardando", color: "28 70% 48%" },
  { key: "evaluation", label: "Avaliação", color: "211 100% 50%" },
  { key: "treatment", label: "Em tratamento", color: "142 55% 40%" },
  { key: "alta", label: "Alta", color: "220 9% 50%" },
];

async function loadOrgSettings(pool: any, orgId: string): Promise<Record<string, unknown>> {
  try {
    const res = await pool.query(`SELECT settings FROM organizations WHERE id = $1 LIMIT 1`, [orgId]);
    const raw = res.rows[0]?.settings;
    if (!raw) return {};
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch (e) {
        console.error("[loadOrgSettings] JSON.parse falhou para org", orgId, e);
        return {};
      }
    }
    return raw;
  } catch (e) {
    console.error("[loadOrgSettings] query falhou para org", orgId, e);
    return {};
  }
}

export function readCrmConfig(settings: Record<string, unknown>) {
  const crm = (settings.crm_whatsapp as Record<string, unknown>) ?? {};
  const conciergeRaw = ((crm.concierge as Record<string, unknown>) ?? {}) as Record<string, unknown>;
  const concierge = {
    ...DEFAULT_CONCIERGE_CONFIG,
    ...conciergeRaw,
    availabilityAutoReply: conciergeRaw.availabilityAutoReply === true,
    availabilityScope:
      conciergeRaw.availabilityScope === "public_profile" ? "public_profile" : "organization",
    availabilityProfileSlug:
      typeof conciergeRaw.availabilityProfileSlug === "string"
        ? conciergeRaw.availabilityProfileSlug.trim()
        : "",
    humanReplyPauseHours:
      typeof conciergeRaw.humanReplyPauseHours === "number" &&
      Number.isFinite(conciergeRaw.humanReplyPauseHours) &&
      conciergeRaw.humanReplyPauseHours >= 0
        ? conciergeRaw.humanReplyPauseHours
        : DEFAULT_CONCIERGE_CONFIG.humanReplyPauseHours,
    discloseAi: conciergeRaw.discloseAi !== false,
  };
  const funnel = Array.isArray(crm.funnel) && crm.funnel.length ? crm.funnel : DEFAULT_FUNNEL_STAGES;
  const reminders = resolveReminderConfig(crm.reminders);
  // Gate mestre das automações de WhatsApp (welcome/feedback/review/lembrete).
  // Só o booleano `true` liga — string/truthy não conta.
  const automationsEnabled = crm.automations_enabled === true;
  const routingRaw = (crm.routing as Record<string, unknown>) ?? {};
  const routing = {
    enabled: routingRaw.enabled === true,
    strategy: routingRaw.strategy === "least_busy" ? "least_busy" : "round_robin",
  } as const;
  return { concierge, funnel, reminders, automationsEnabled, routing };
}

const DEFAULT_WHATSAPP_TAGS = [
  { name: "Agendamento", color: "#0A84FF" },
  { name: "Retorno", color: "#34C759" },
  { name: "Financeiro", color: "#AF52DE" },
  { name: "Exames", color: "#5856D6" },
  { name: "Pós-sessão", color: "#32ADE6" },
  { name: "Lead", color: "#FF9500" },
  { name: "Urgente", color: "#FF3B30" },
  { name: "Dúvida clínica", color: "#8E8E93" },
];

const VALID_CONVERSATION_STATUSES = ["open", "pending", "assigned", "resolved", "closed"];

const VALID_CONVERSATION_PRIORITIES = ["normal", "low", "medium", "high", "urgent"];

const CRM_STAGE_ORDER = ["lead", "contact", "evaluation", "treatment"] as const;
type CrmStage = (typeof CRM_STAGE_ORDER)[number];

function normalizeCrmStage(value: unknown): CrmStage | null {
  if (typeof value !== "string") return null;
  const stage = value.trim().toLowerCase();
  return CRM_STAGE_ORDER.includes(stage as CrmStage) ? (stage as CrmStage) : null;
}

function deriveCrmStage(row: Record<string, unknown>, metadata: Record<string, unknown>): CrmStage {
  const explicitStage =
    normalizeCrmStage(metadata.stage) ||
    normalizeCrmStage(metadata.leadStage) ||
    normalizeCrmStage(metadata.pipelineStage);
  if (explicitStage) return explicitStage;

  const lifecycleStage = String(row.crm_lifecycle_stage ?? "").toLowerCase();
  const leadStage = String(row.crm_lead_stage ?? "").toLowerCase();

  if (leadStage === "avaliacao_agendada" || leadStage === "avaliacao_realizada") {
    return "evaluation";
  }
  if (leadStage === "efetivado") {
    return "treatment";
  }
  if (leadStage === "em_contato") {
    return "contact";
  }

  if (lifecycleStage === "customer") return "treatment";
  if (lifecycleStage === "sql" || lifecycleStage === "opportunity") return "evaluation";
  if (lifecycleStage === "mql") return "contact";

  const patientId = row.patient_id || row.wc_patient_id || row.p_patient_id;
  const status = String(row.status ?? "").toLowerCase();
  const tagNames = Array.isArray(row.tags)
    ? row.tags
        .map((tag) => (tag && typeof tag === "object" ? String((tag as { name?: unknown }).name ?? "").toLowerCase() : ""))
        .filter(Boolean)
    : [];

  if (tagNames.some((tag) => tag.includes("tratamento") || tag.includes("alta"))) {
    return "treatment";
  }
  if (tagNames.some((tag) => tag.includes("avali") || tag.includes("avalia"))) {
    return "evaluation";
  }
  if (tagNames.some((tag) => tag.includes("contato") || tag.includes("agend"))) {
    return "contact";
  }

  if (patientId) {
    return status === "closed" || status === "resolved" ? "treatment" : "evaluation";
  }

  if (status === "assigned" || status === "pending") {
    return "contact";
  }

  return "lead";
}

function deriveNextAction(stage: CrmStage, row: Record<string, unknown>): string {
  const status = String(row.status ?? "").toLowerCase();
  const unreadCount = Number(row.unread_count ?? 0);

  if (status === "resolved" || status === "closed") {
    return "Revisar conversa encerrada e reabrir se houver novo contato";
  }
  if (unreadCount > 0) {
    return "Responder mensagens pendentes no WhatsApp";
  }

  switch (stage) {
    case "lead":
      return "Qualificar lead e confirmar interesse principal";
    case "contact":
      return "Oferecer horarios e conduzir para agendamento";
    case "evaluation":
      return row.patient_id
        ? "Confirmar avaliacao e preparar primeiro atendimento"
        : "Vincular paciente e confirmar horario da avaliacao";
    case "treatment":
      return "Acompanhar tratamento e proxima sessao";
    default:
      return "Atualizar contexto do CRM";
  }
}

function formatInstagramContactName(row: Record<string, unknown>): string {
  const displayName = typeof row.display_name === "string" ? row.display_name.trim() : "";
  const username = typeof row.username === "string" ? row.username.trim() : "";
  const waId = typeof row.wa_id === "string" ? row.wa_id.trim() : "";
  const channel = typeof row.channel === "string" ? row.channel.trim().toLowerCase() : "";

  if (displayName) return displayName;
  if (channel === "instagram" && username) {
    return username.startsWith("@") ? username : `@${username}`;
  }
  if (username) return username;
  if (waId) return waId;
  return "Desconhecido";
}

// #8 — Temperatura do lead (heurística; score IA completo é evolução futura).
// quente = aguardando + atividade recente em estágio inicial; frio = sem atividade há dias.
function deriveTemperature(
  stage: CrmStage,
  row: Record<string, unknown>,
): "quente" | "morno" | "frio" {
  const unread = Number(row.unread_count ?? 0);
  const lastAt = row.last_message_at ? new Date(String(row.last_message_at)).getTime() : 0;
  const ageH = lastAt ? (Date.now() - lastAt) / 3_600_000 : Infinity;
  const lastDir = String(row.last_message_direction ?? "");
  const early = stage === "lead" || stage === "contact";

  if (ageH > 24 * 7) return "frio";
  if ((unread > 0 || lastDir === "inbound") && ageH <= 6 && early) return "quente";
  if (ageH <= 48) return "morno";
  return "frio";
}

function mapConversationRow(row: any) {
  const metadata = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
  const stage = deriveCrmStage(row, metadata);
  const nextAction = deriveNextAction(stage, row);
  const leadScore = computeLeadScore({
    stage: (row.crm_lead_stage as string) || (row.crm_lifecycle_stage as string) || stage,
    origin: row.crm_origin as string,
    lastInboundAt: row.last_message_direction === "inbound" ? row.last_message_at : null,
  });
  const lastMessageType = row.last_message_type || row.message_type;
  const lastMessageContent = row.last_message ?? undefined;
  const lastMessage =
    typeof lastMessageContent === "string"
      ? lastMessageContent
      : lastMessageContent?.text ||
        lastMessageContent?.body ||
        (lastMessageType ? `[${lastMessageType}]` : undefined);

  return {
    id: row.id,
    contactId: row.contact_id,
    channel: row.channel || "whatsapp",
    temperature: deriveTemperature(stage, row),
    contactName: formatInstagramContactName(row),
    contactPhone: row.wa_id || "",
    avatarUrl: row.avatar_url || undefined,
    patientId: row.patient_id || row.wc_patient_id || row.p_patient_id || undefined,
    patientName: row.patient_name || row.patient_full_name || undefined,
    status: row.status,
    assignedTo: row.assigned_to || undefined,
    assignedToName: row.assigned_to_name || undefined,
    team: row.team || undefined,
    lastMessage,
    lastMessageContent,
    lastMessageType: lastMessageType || undefined,
    lastMessageAt: row.last_message_at || undefined,
    lastMessageDirection: row.last_message_direction || undefined,
    unreadCount: row.unread_count || 0,
    inboundMessageCount: row.inbound_message_count || 0,
    tags: row.tags || [],
    priority: row.priority || undefined,
    slaDeadline: row.sla_deadline || undefined,
    slaBreached: row.sla_breached || false,
    deletedAt: metadata.deleted_at || undefined,
    deletedBy: metadata.deleted_by || undefined,
    metadata: {
      ...metadata,
      stage,
      leadStage:
        typeof row.crm_lead_stage === "string" && row.crm_lead_stage
          ? row.crm_lead_stage
          : metadata.leadStage,
      lifecycleStage:
        typeof row.crm_lifecycle_stage === "string" && row.crm_lifecycle_stage
          ? row.crm_lifecycle_stage
          : metadata.lifecycleStage,
      source:
        typeof row.crm_origin === "string" && row.crm_origin ? row.crm_origin : metadata.source,
      campaign:
        typeof row.crm_campaign_id === "string" && row.crm_campaign_id
          ? row.crm_campaign_id
          : metadata.campaign,
      interest:
        typeof row.crm_interest === "string" && row.crm_interest
          ? row.crm_interest
          : metadata.interest,
      scoreTemperature:
        typeof row.crm_score_temperature === "string" && row.crm_score_temperature
          ? row.crm_score_temperature
          : metadata.scoreTemperature,
      leadScore,
      nextAction,
    },
    leadScore,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMessageRow(row: any): any {
  const metadata = typeof row.metadata === "object" && row.metadata !== null ? row.metadata : {};
  const messageType = row.message_type || row.type || "text";
  const timestamp = row.created_at || row.timestamp;
  const isInternalNote =
    row.is_internal_note === true || messageType === "note" || row.direction === "internal";
  const content =
    typeof row.content === "string"
      ? (() => {
          try {
            return JSON.parse(row.content);
          } catch {
            return row.content;
          }
        })()
      : row.content;
  const isDeleted = Boolean(metadata.deleted_at || metadata.deleted_for_everyone_at);
  const deleteScope = metadata.delete_scope as string | undefined;
  const deleteForEveryoneDeadline = getDeleteForEveryoneDeadline(row.created_at);
  const mappedContent = isDeleted
    ? deleteScope === "everyone"
      ? "Mensagem apagada para todos"
      : "Mensagem apagada no atendimento"
    : content;

  return {
    id: row.id,
    conversationId: row.conversation_id,
    direction: row.direction === "internal" ? "outbound" : row.direction,
    type: messageType,
    messageType,
    content: mappedContent,
    senderId: row.sender_id || undefined,
    senderName: row.sender_name || undefined,
    senderType: row.sender_type || undefined,
    timestamp,
    createdAt: timestamp,
    status: row.status || undefined,
    metaMessageId: row.meta_message_id || undefined,
    mediaUrl: row.media_url || undefined,
    mediaType: row.media_type || undefined,
    isInternalNote,
    editedAt: metadata.edited_at || undefined,
    editedBy: metadata.edited_by || undefined,
    deletedAt: metadata.deleted_at || undefined,
    deletedBy: metadata.deleted_by || undefined,
    deleteScope,
    deletedForEveryone: deleteScope === "everyone",
    canDeleteForEveryone: canDeleteForEveryone(row),
    deleteForEveryoneExpiresAt: deleteForEveryoneDeadline?.toISOString() || undefined,
    deleteForEveryoneWindowHours: WHATSAPP_DELETE_FOR_EVERYONE_WINDOW_HOURS,
    metadata,
    interactiveData: row.interactive_data || undefined,
    templateName: row.template_name || undefined,
    templateParams: undefined,
  };
}

function mapContactRow(row: any) {
  return {
    id: row.contact_id || row.id || row.patient_id,
    displayName: row.patient_name || formatInstagramContactName(row),
    phoneE164: row.wa_id || row.patient_phone || row.phone_e164 || "",
    avatarUrl: row.avatar_url || undefined,
    username: row.username || undefined,
    patientId: row.patient_id || row.wc_patient_id || row.p_patient_id || undefined,
    patientName: row.patient_name || undefined,
    isPatientOnly: !row.contact_id && !!row.p_patient_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

function getMetaError(metaData: any) {
  const metaError = metaData?.error;
  if (!metaError) return undefined;
  return {
    type: metaError.type,
    code: metaError.code,
    errorSubcode: metaError.error_subcode,
    message: metaError.message,
    traceId: metaError.fbtrace_id,
  };
}

function getChannelSendErrorLabel(channel: string) {
  if (channel === "instagram") return "Mensagem nao enviada no Instagram";
  if (channel === "webchat") return "Mensagem nao enviada no chat";
  return "Mensagem nao enviada pelo WhatsApp";
}

function getChannelSendErrorStatus(
  channel: string,
  sendError: { kind: string; message?: string; metaError?: { message?: string } },
) {
  if (channel === "instagram" && isInstagramOutsideWindowError(sendError.metaError ?? sendError.message)) {
    return 422;
  }
  if (
    sendError.kind === "missing_recipient" ||
    sendError.kind === "missing_credentials" ||
    sendError.kind === "unsupported_message_type"
  ) {
    return 400;
  }
  return 502;
}

function logWhatsAppInboxEvent(
  c: any,
  level: "info" | "warn" | "error",
  message: string,
  data: Record<string, unknown>,
) {
  const payload = {
    level,
    message,
    type: "whatsapp_inbox_send",
    ...data,
  };

  if (level === "error") {
    console.error(`[WhatsApp Inbox] ${message}`, payload);
  } else if (level === "warn") {
    console.warn(`[WhatsApp Inbox] ${message}`, payload);
  } else {
    console.info(`[WhatsApp Inbox] ${message}`, payload);
  }

  logEvent(c.env, c.executionCtx, payload);
}

app.get("/conversations", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const {
    status,
    assignedTo,
    priority,
    team,
    search,
    tagId,
    includeDeleted,
    page = "1",
    limit = "1000",
  } = c.req.query();

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(5000, Math.max(1, parseInt(limit) || 1000));
  const offset = (pageNum - 1) * limitNum;

  try {
    const resolvedAssignedTo =
      assignedTo === "me"
        ? user.uid
        : assignedTo === "unassigned"
          ? "unassigned"
          : (assignedTo ?? undefined);

    const { data: conversations, total } = await getInboxConversations(pool, user.organizationId, {
      status: status ?? undefined,
      assignedTo: resolvedAssignedTo,
      priority: priority ?? undefined,
      team: team ?? undefined,
      search: search ?? undefined,
      tagId: tagId ?? undefined,
      limit: limitNum,
      offset,
      includeDeleted: includeDeleted === "true",
    });

    return c.json({
      data: conversations.map(mapConversationRow),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /conversations error:", err);
    const isProd = c.env.ENVIRONMENT === "production";
    return c.json(
      {
        error: "Failed to fetch conversations",
        message: err instanceof Error ? err.message : String(err),
        stack: !isProd ? (err instanceof Error ? err.stack : undefined) : undefined,
      },
      500,
    );
  }
});

app.post("/conversations", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { contactId?: string };

  if (!body.contactId) {
    return c.json({ error: "contactId is required" }, 400);
  }

  try {
    const contactResult = await pool.query(
      `SELECT id FROM whatsapp_contacts WHERE id = $1 AND organization_id = $2 LIMIT 1`,
      [body.contactId, user.organizationId],
    );

    if (contactResult.rows.length === 0) {
      return c.json({ error: "Contact not found" }, 404);
    }

    const conversation = await findOrCreateConversationSvc(
      pool,
      user.organizationId,
      body.contactId,
    );

    const conversationResult = await pool.query(
      `SELECT c.*, wc.wa_id, wc.display_name, wc.username, wc.avatar_url, wc.bsuid, wc.patient_id, p.full_name AS patient_name
       FROM wa_conversations c
       LEFT JOIN whatsapp_contacts wc ON wc.id = c.contact_id
       LEFT JOIN patients p ON p.id = c.patient_id
       WHERE c.id = $1 AND c.organization_id = $2
       LIMIT 1`,
      [conversation.id, user.organizationId],
    );

    if (conversationResult.rows.length === 0) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    return c.json(mapConversationRow(conversationResult.rows[0]));
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations error:", err);
    return c.json({ error: "Failed to open conversation" }, 500);
  }
});

app.post("/conversations/bulk", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    ids: string[];
    action: "resolve" | "close" | "assign" | "tag" | "snooze";
    payload?: { assignedTo?: string; tagId?: string; until?: string };
  };

  if (!body.ids?.length || !body.action) {
    return c.json({ error: "ids and action are required" }, 400);
  }
  if (body.ids.length > 100) {
    return c.json({ error: "Maximum 100 conversations per bulk action" }, 400);
  }

  try {
    if (body.action === "resolve") {
      const idPlaceholders = body.ids.map((_, i) => `$${i + 2}`).join(", ");
      await pool.query(
        `UPDATE wa_conversations SET status = 'resolved', resolved_at = NOW(), updated_at = NOW()
	         WHERE id IN (${idPlaceholders}) AND organization_id = $1`,
        [user.organizationId, ...body.ids],
      );
    } else if (body.action === "close") {
      const idPlaceholders = body.ids.map((_, i) => `$${i + 2}`).join(", ");
      await pool.query(
        `UPDATE wa_conversations SET status = 'closed', closed_at = NOW(), updated_at = NOW()
	         WHERE id IN (${idPlaceholders}) AND organization_id = $1`,
        [user.organizationId, ...body.ids],
      );
    } else if (body.action === "assign" && body.payload?.assignedTo) {
      const targetAssignee = await resolveProfileUuid(
        pool,
        body.payload.assignedTo,
        user.organizationId,
      );

      if (!targetAssignee) {
        return c.json({ error: "Invalid assignee ID or profile not found" }, 400);
      }

      const idPlaceholders = body.ids.map((_, i) => `$${i + 3}`).join(", ");
      await pool.query(
        `UPDATE wa_conversations SET assigned_to = $2, status = 'assigned', updated_at = NOW()
	         WHERE id IN (${idPlaceholders}) AND organization_id = $1`,
        [user.organizationId, targetAssignee, ...body.ids],
      );
    } else if (body.action === "tag" && body.payload?.tagId) {
      await pool.query(
        `INSERT INTO wa_conversation_tags (conversation_id, tag_id, organization_id)
					 SELECT c.id, $2, c.organization_id
					 FROM wa_conversations c
					 WHERE c.id = ANY($1) AND c.organization_id = $3
					 ON CONFLICT DO NOTHING`,
        [body.ids, body.payload.tagId, user.organizationId],
      );
    } else if (body.action === "snooze" && body.payload?.until) {
      const idPlaceholders = body.ids.map((_, i) => `$${i + 3}`).join(", ");
      await pool.query(
        `UPDATE wa_conversations SET snoozed_until = $2, status = 'pending', updated_at = NOW()
	         WHERE id IN (${idPlaceholders}) AND organization_id = $1`,
        [user.organizationId, body.payload.until, ...body.ids],
      );
    } else {
      return c.json({ error: "Invalid action or missing payload" }, 400);
    }

    return c.json({ data: { affected: body.ids.length, action: body.action } });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/bulk error:", err);
    return c.json({ error: "Bulk action failed" }, 500);
  }
});

app.get("/conversations/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const { beforeId, limit = "50" } = c.req.query();
  const pool = await createPool(c.env);

  try {
    const result = await getConversationWithMessages(
      pool,
      id,
      user.organizationId,
      Math.min(100, parseInt(limit) || 50),
      beforeId ?? undefined,
    );

    if (!result) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    // Marca a conversa como lida (last_read_at = agora) e broadcasta o evento.
    await pool.query(
      `UPDATE wa_conversations SET last_read_at = NOW()
       WHERE id = $1 AND organization_id = $2
         AND (last_read_at IS NULL OR last_read_at < NOW())`,
      [id, user.organizationId],
    );

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_read",
      conversationId: id,
      readBy: user.uid,
    });

    // Espelha a leitura na Meta: o contato passa a ver os tiques azuis.
    // Best-effort e fora do caminho crítico da resposta.
    const lastInbound = await pool.query(
      `SELECT m.meta_message_id
         FROM wa_messages m
         JOIN wa_conversations c ON c.id = m.conversation_id
        WHERE m.conversation_id = $1
          AND c.organization_id = $2
          AND m.direction = 'inbound'
          AND m.meta_message_id IS NOT NULL
          AND COALESCE(c.channel, 'whatsapp') = 'whatsapp'
        ORDER BY m.created_at DESC
        LIMIT 1`,
      [id, user.organizationId],
    );
    const lastInboundMetaId = lastInbound.rows[0]?.meta_message_id as string | undefined;
    if (lastInboundMetaId) {
      const receipt = sendWhatsAppReadReceipt(c.env, lastInboundMetaId);
      if (c.executionCtx?.waitUntil) c.executionCtx.waitUntil(receipt);
      else await receipt;
    }

    // Refetch para retornar o unread_count atualizado (0 após marcar lido).
    const refreshed = await getConversationWithMessages(
      pool,
      id,
      user.organizationId,
      Math.min(100, parseInt(limit) || 50),
      beforeId ?? undefined,
    );

    return c.json({
      conversation: mapConversationRow(refreshed ?? result),
      messages: ((refreshed ?? result).messages || []).map(mapMessageRow),
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /conversations/:id error:", err);
    return c.json({ error: "Failed to fetch conversation" }, 500);
  }
});

/** IA do inbox: helper comum que carrega o histórico e chama o gateway. */
async function runInboxAi(
  c: any,
  systemPrompt: string,
  event: string,
): Promise<Response> {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  try {
    const convo = await getConversationWithMessages(pool, id, user.organizationId, 40);
    if (!convo) return c.json({ error: "Conversation not found" }, 404);
    const history = buildAiHistory(convo.messages || [], 20);
    if (history.length === 0) return c.json({ error: "Sem mensagens para analisar" }, 400);

    const response = await runAi(
      c.env,
      WORKERS_AI_MODELS.llama_3_1_8b,
      {
        messages: [{ role: "system", content: systemPrompt }, ...history],
        temperature: 0.3,
      },
      { cache: false },
    );
    const text = readAiText(response).trim();
    writeEvent(c.env, {
      event,
      orgId: user.organizationId,
      route: "/api/whatsapp/inbox/ai",
      method: "POST",
      status: text ? 200 : 502,
    });
    if (!text) return c.json({ error: "IA não retornou texto" }, 502);
    return c.json({ data: { text } });
  } catch (err) {
    console.error(`[WhatsApp Inbox] ${event} error:`, err);
    return c.json({ error: "Falha ao consultar a IA" }, 500);
  }
}

app.post("/conversations/:id/ai/summary", requireAuth, (c) =>
  runInboxAi(c, SUMMARY_SYSTEM_PROMPT, "inbox_ai_summary"),
);

// Sugerir resposta ao atendente, fundamentada na base de conhecimento clínico.
// O rascunho é revisado pelo humano antes de enviar; o prompt seguro impede
// diagnóstico/prescrição/jargão no texto voltado ao paciente. Fallback gracioso
// para o prompt padrão quando a KB não retorna apoio.
app.post("/conversations/:id/ai/suggest-reply", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  try {
    const convo = await getConversationWithMessages(pool, id, user.organizationId, 40);
    if (!convo) return c.json({ error: "Conversation not found" }, 404);
    const history = buildAiHistory(convo.messages || [], 20);
    if (history.length === 0) return c.json({ error: "Sem mensagens para analisar" }, 400);

    let system = SUGGEST_SYSTEM_PROMPT;
    const query = lastInboundText(history);
    if (c.env.AI_SEARCH && query.length >= 3) {
      try {
        const { sources } = await searchAiSearch(c.env, { query, maxNumResults: 4 });
        const block = buildKbContextBlock(sources.map((s) => String(s.content ?? "").slice(0, 500)));
        if (block) system = `${SUGGEST_KB_SYSTEM_PROMPT}\n\n${block}`;
      } catch {
        /* mantém o prompt padrão */
      }
    }

    const response = await runAi(
      c.env,
      WORKERS_AI_MODELS.llama_3_1_8b,
      { messages: [{ role: "system", content: system }, ...history], temperature: 0.3 },
      { cache: false },
    );
    const text = readAiText(response).trim();
    writeEvent(c.env, {
      event: "inbox_ai_suggest",
      orgId: user.organizationId,
      route: "/api/whatsapp/inbox/ai",
      method: "POST",
      status: text ? 200 : 502,
    });
    if (!text) return c.json({ error: "IA não retornou texto" }, 502);
    return c.json({ data: { text } });
  } catch (err) {
    console.error("[WhatsApp Inbox] inbox_ai_suggest error:", err);
    return c.json({ error: "Falha ao consultar a IA" }, 500);
  }
});

// Next-best-action: gera a sugestão E persiste em metadata.nextAction (o adapter
// já consome esse campo no card do lead).
app.post("/conversations/:id/ai/next-action", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  try {
    const convo = await getConversationWithMessages(pool, id, user.organizationId, 40);
    if (!convo) return c.json({ error: "Conversation not found" }, 404);
    const history = buildAiHistory(convo.messages || [], 20);
    if (history.length === 0) return c.json({ error: "Sem mensagens para analisar" }, 400);

    const response = await runAi(
      c.env,
      WORKERS_AI_MODELS.llama_3_1_8b,
      {
        messages: [{ role: "system", content: NEXT_ACTION_SYSTEM_PROMPT }, ...history],
        temperature: 0.3,
      },
      { cache: false },
    );
    const text = readAiText(response).trim().slice(0, 200);
    writeEvent(c.env, {
      event: "inbox_ai_next_action",
      orgId: user.organizationId,
      route: "/api/whatsapp/inbox/ai",
      method: "POST",
      status: text ? 200 : 502,
    });
    if (!text) return c.json({ error: "IA não retornou texto" }, 502);

    await pool.query(
      `UPDATE wa_conversations
          SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{nextAction}', to_jsonb($2::text), true),
              updated_at = now()
        WHERE id = $1 AND organization_id = $3`,
      [id, text, user.organizationId],
    );
    return c.json({ data: { text } });
  } catch (err) {
    console.error("[WhatsApp Inbox] next-action error:", err);
    return c.json({ error: "Falha ao consultar a IA" }, 500);
  }
});

app.patch("/conversations/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    status?: string;
    priority?: string;
    assignedTo?: string | null;
    team?: string | null;
    patientId?: string | null;
    metadata?: Record<string, unknown>;
  };
  const hasField = (key: keyof typeof body) => Object.prototype.hasOwnProperty.call(body, key);

  if (
    !hasField("status") &&
    !hasField("priority") &&
    !hasField("assignedTo") &&
    !hasField("team") &&
    !hasField("patientId") &&
    !hasField("metadata")
  ) {
    return c.json({ error: "No conversation updates provided" }, 400);
  }

  if (body.status !== undefined && !VALID_CONVERSATION_STATUSES.includes(body.status)) {
    return c.json(
      {
        error: `status must be one of: ${VALID_CONVERSATION_STATUSES.join(", ")}`,
      },
      400,
    );
  }

  if (body.priority !== undefined && !VALID_CONVERSATION_PRIORITIES.includes(body.priority)) {
    return c.json(
      {
        error: `priority must be one of: ${VALID_CONVERSATION_PRIORITIES.join(", ")}`,
      },
      400,
    );
  }

  if (body.patientId && !isUuid(body.patientId)) {
    return c.json({ error: "patientId must be a valid UUID or null" }, 400);
  }

  if (
    body.metadata !== undefined &&
    (!body.metadata || typeof body.metadata !== "object" || Array.isArray(body.metadata))
  ) {
    return c.json({ error: "metadata must be an object" }, 400);
  }

  try {
    const existing = await getConversationWithMessages(pool, id, user.organizationId, 0);
    if (!existing) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    if (body.patientId) {
      const patient = await pool.query(
        `SELECT id FROM patients WHERE id = $1 AND organization_id = $2 LIMIT 1`,
        [body.patientId, user.organizationId],
      );
      if (patient.rows.length === 0) {
        return c.json({ error: "Patient not found" }, 404);
      }
    }

    const result = await updateConversationFields(pool, id, user.organizationId, {
      status: hasField("status") ? body.status : undefined,
      priority: hasField("priority") ? body.priority : undefined,
      assignedTo: hasField("assignedTo") ? (body.assignedTo ?? null) : undefined,
      team: hasField("team") ? (body.team ?? null) : undefined,
      patientId: hasField("patientId") ? (body.patientId ?? null) : undefined,
      metadata: body.metadata,
      updatedBy: user.uid,
    });

    if (result.error === "assignee_not_found") {
      return c.json({ error: "Invalid assignee ID or profile not found" }, 400);
    }
    if (!result.row) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_conversation_updated",
      conversationId: id,
      updatedBy: user.uid,
    });

    const updated = await getConversationWithMessages(pool, id, user.organizationId, 0);
    return c.json(mapConversationRow(updated ?? result.row));
  } catch (err) {
    console.error("[WhatsApp Inbox] PATCH /conversations/:id error:", err);
    return c.json({ error: "Failed to update conversation" }, 500);
  }
});

app.delete("/conversations/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json().catch(() => ({}))) as { reason?: string };

  try {
    const result = await markConversationDeleted(
      pool,
      id,
      user.organizationId,
      user.uid,
      body.reason,
    );

    if (!result) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_conversation_deleted",
      conversationId: id,
      deletedBy: user.uid,
    });

    return c.json({ data: mapConversationRow(result) });
  } catch (err) {
    console.error("[WhatsApp Inbox] DELETE /conversations/:id error:", err);
    return c.json({ error: "Failed to delete conversation" }, 500);
  }
});

app.post("/conversations/:id/restore", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  try {
    const result = await restoreConversation(pool, id, user.organizationId, user.uid);

    if (!result) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_conversation_restored",
      conversationId: id,
      restoredBy: user.uid,
    });

    return c.json({ data: mapConversationRow(result) });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/restore error:", err);
    return c.json({ error: "Failed to restore conversation" }, 500);
  }
});

app.post("/conversations/:id/read", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `UPDATE wa_conversations
          SET last_read_at = now()
        WHERE id = $1 AND organization_id = $2
        RETURNING last_read_at`,
      [id, user.organizationId],
    );

    if (result.rows.length === 0) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_read",
      conversationId: id,
      readBy: user.uid,
    });

    return c.json({ data: { lastReadAt: result.rows[0].last_read_at } });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/read error:", err);
    return c.json({ error: "Failed to mark conversation as read" }, 500);
  }
});

/**
 * Mostra "digitando…" para o contato no WhatsApp enquanto o atendente escreve.
 * A Meta só aceita o indicador junto de um read receipt da última mensagem
 * recebida, e ele expira sozinho em ~25s ou quando a resposta é enviada.
 */
app.post("/conversations/:id/typing", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `SELECT m.meta_message_id
         FROM wa_messages m
         JOIN wa_conversations c ON c.id = m.conversation_id
        WHERE m.conversation_id = $1
          AND c.organization_id = $2
          AND m.direction = 'inbound'
          AND m.meta_message_id IS NOT NULL
          AND COALESCE(c.channel, 'whatsapp') = 'whatsapp'
        ORDER BY m.created_at DESC
        LIMIT 1`,
      [id, user.organizationId],
    );

    const metaMessageId = result.rows[0]?.meta_message_id as string | undefined;
    if (!metaMessageId) return c.json({ data: { sent: false, reason: "no_inbound_message" } });

    const receipt = await sendWhatsAppReadReceipt(c.env, metaMessageId, { typing: true });
    return c.json({ data: { sent: receipt.ok, reason: receipt.reason } });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/typing error:", err);
    return c.json({ error: "Failed to send typing indicator" }, 500);
  }
});

app.post("/conversations/:id/messages", requireAuth, async (c) => {
  const requestId = crypto.randomUUID();
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    content: string;
    type?: string;
    messageType?: string;
    templateName?: string;
    templateLanguage?: string;
    interactiveType?: string;
    sentVia?: string;
    attachmentUrl?: string;
  };

  if (!body.content && !body.attachmentUrl) {
    logWhatsAppInboxEvent(c, "warn", "send validation failed", {
      requestId,
      conversationId: id,
      organizationId: user.organizationId,
      userId: user.uid,
      reason: "missing_content_or_attachment",
    });
    return c.json({ error: "content or attachmentUrl is required", requestId }, 400);
  }

  try {
    const convResult = await pool.query(
      `SELECT c.*, wc.wa_id, wc.bsuid, p.full_name AS patient_name
			 FROM wa_conversations c
			 LEFT JOIN whatsapp_contacts wc ON wc.id = c.contact_id
			 LEFT JOIN patients p ON p.id = c.patient_id
			 WHERE c.id = $1 AND c.organization_id = $2`,
      [id, user.organizationId],
    );
    if (convResult.rows.length === 0) {
      logWhatsAppInboxEvent(c, "warn", "conversation not found for send", {
        requestId,
        conversationId: id,
        organizationId: user.organizationId,
        userId: user.uid,
      });
      return c.json({ error: "Conversation not found", requestId }, 404);
    }

    const conv = convResult.rows[0];
    const to = conv.wa_id;
    const phoneId = c.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = c.env.WHATSAPP_ACCESS_TOKEN;
    const messageType = body.messageType || body.type || (body.attachmentUrl ? "image" : "text");
    const logContext = {
      requestId,
      conversationId: id,
      organizationId: conv.organization_id,
      contactId: conv.contact_id,
      userId: user.uid,
      messageType,
      hasAttachment: Boolean(body.attachmentUrl),
      recipient: maskPhone(to),
      contentLength: body.content?.length ?? 0,
    };

    let metaMessageId: string | null = null;
    let metaStatusCode: number | undefined;
    let metaData: any;
    let instagramHumanAgentTagUsed = false;
    let sendError: {
      kind: string;
      message: string;
      statusCode?: number;
      metaError?: ReturnType<typeof getMetaError>;
      cause?: ReturnType<typeof serializeError>;
    } | null = null;

    const channel = (conv.channel as string) || "whatsapp";

    if (channel === "webchat") {
      // Chat do site: sem envio externo — o visitante recebe a resposta via polling.
      metaMessageId = `web_${crypto.randomUUID()}`;
    } else if (channel === "instagram") {
      // Instagram Direct: envia via Graph API do Instagram (janela de 24h).
      const igRes = await pool.query(
        `SELECT settings->>'instagram_business_account_id' AS ig,
                settings->>'instagram_access_token' AS ig_token
         FROM organizations WHERE id = $1`,
        [conv.organization_id],
      );
      const igId = igRes.rows[0]?.ig;
      const igToken = igRes.rows[0]?.ig_token || undefined;
      if (!to) {
        sendError = { kind: "missing_recipient", message: "Conversa do Instagram sem destinatário" };
      } else if (body.templateName) {
        sendError = { kind: "unsupported_message_type", message: "Templates não são suportados no canal Instagram." };
      } else if (!igId || !(igToken || c.env.IG_ACCESS_TOKEN)) {
        sendError = { kind: "missing_credentials", message: "Instagram não configurado" };
      } else {
        try {
          const attachmentType =
            body.attachmentUrl && messageType === "image"
              ? "image"
              : body.attachmentUrl && messageType === "audio"
                ? "audio"
                : body.attachmentUrl && messageType === "video"
                  ? "video"
                  : body.attachmentUrl && messageType === "document"
                    ? "file"
                    : null;

          if (body.attachmentUrl && !attachmentType) {
            sendError = {
              kind: "unsupported_message_type",
              message: `Tipo de mídia não suportado no Instagram: ${messageType}.`,
            };
          } else {
            const sendInstagramWithRetry = async (
              payload:
                | { kind: "text"; text: string }
                | { kind: "attachment"; attachmentUrl: string; attachmentType: "image" | "audio" | "video" | "file" },
            ) => {
              let response =
                payload.kind === "text"
                  ? await sendInstagramText(c.env, String(igId), to, payload.text, igToken)
                  : await sendInstagramMessage(
                      c.env,
                      String(igId),
                      {
                        recipientIgsid: to,
                        attachmentUrl: payload.attachmentUrl,
                        attachmentType: payload.attachmentType,
                      },
                      igToken,
                    );

              const initialError = getInstagramSendError(response);
              if (initialError && isInstagramOutsideWindowError(initialError)) {
                instagramHumanAgentTagUsed = true;
                response =
                  payload.kind === "text"
                    ? await sendInstagramText(c.env, String(igId), to, payload.text, igToken, {
                        humanAgentTag: true,
                      })
                    : await sendInstagramMessage(
                        c.env,
                        String(igId),
                        {
                          recipientIgsid: to,
                          attachmentUrl: payload.attachmentUrl,
                          attachmentType: payload.attachmentType,
                        },
                        igToken,
                        { humanAgentTag: true },
                      );
              }
              return response;
            };

            if (body.attachmentUrl && attachmentType) {
              const mediaRes = (await sendInstagramWithRetry({
                kind: "attachment",
                attachmentUrl: body.attachmentUrl,
                attachmentType,
              })) as any;
              metaMessageId = mediaRes?.message_id ?? null;
              metaStatusCode = mediaRes?.status;
              metaData = mediaRes;

              const mediaError = getInstagramSendError(mediaRes);
              if (mediaError) {
                const outsideWindow = isInstagramOutsideWindowError(mediaError);
                sendError = {
                  kind: outsideWindow ? "instagram_outside_window" : "instagram_api_error",
                  message: outsideWindow
                    ? "A conversa do Instagram está fora da janela permitida. Se o recurso Human Agent não estiver liberado ou a última mensagem do cliente tiver mais de 7 dias, o Instagram bloqueia a resposta."
                    : mediaError.message || JSON.stringify(mediaError),
                  statusCode: mediaRes?.status,
                  metaError: {
                    type: mediaError.type,
                    code: mediaError.code,
                    errorSubcode: mediaError.error_subcode,
                    message: mediaError.message,
                    traceId: mediaError.fbtrace_id,
                  },
                };
              } else if ((body.content || "").trim()) {
                const textRes = (await sendInstagramWithRetry({
                  kind: "text",
                  text: String(body.content || "").trim(),
                })) as any;
                metaData = {
                  media: mediaRes,
                  text: textRes,
                };
                metaStatusCode = textRes?.status ?? metaStatusCode;
                const textError = getInstagramSendError(textRes);
                if (textError) {
                  const outsideWindow = isInstagramOutsideWindowError(textError);
                  sendError = {
                    kind: outsideWindow ? "instagram_outside_window" : "instagram_api_error",
                    message: outsideWindow
                      ? "A mídia foi enviada, mas o texto complementar ficou fora da janela permitida do Instagram."
                      : textError.message || JSON.stringify(textError),
                    statusCode: textRes?.status,
                    metaError: {
                      type: textError.type,
                      code: textError.code,
                      errorSubcode: textError.error_subcode,
                      message: textError.message,
                      traceId: textError.fbtrace_id,
                    },
                  };
                }
              }
            } else {
              let r = (await sendInstagramWithRetry({
                kind: "text",
                text: body.content || "",
              })) as any;
              metaMessageId = r?.message_id ?? null;
              metaStatusCode = r?.status;
              metaData = r;

              const instagramError = getInstagramSendError(r);
              if (instagramError) {
                const outsideWindow = isInstagramOutsideWindowError(instagramError);
                sendError = {
                  kind: outsideWindow ? "instagram_outside_window" : "instagram_api_error",
                  message: outsideWindow
                    ? "A conversa do Instagram está fora da janela permitida. Se o recurso Human Agent não estiver liberado ou a última mensagem do cliente tiver mais de 7 dias, o Instagram bloqueia a resposta."
                    : instagramError.message || JSON.stringify(instagramError),
                  statusCode: r?.status,
                  metaError: {
                    type: instagramError.type,
                    code: instagramError.code,
                    errorSubcode: instagramError.error_subcode,
                    message: instagramError.message,
                    traceId: instagramError.fbtrace_id,
                  },
                };
              }
            }
          }
        } catch (error) {
          sendError = {
            kind: "network_or_runtime_error",
            message: error instanceof Error ? error.message : "Erro desconhecido",
            cause: serializeError(error),
          };
        }
      }
    } else if (!to) {
      sendError = {
        kind: "missing_recipient",
        message: "Contato sem numero de WhatsApp cadastrado",
      };
    } else if (!phoneId || !token) {
      sendError = {
        kind: "missing_credentials",
        message: "Credenciais do WhatsApp Business nao configuradas",
      };
    } else {
      try {
        let metaPayload: Record<string, unknown>;

        if (messageType === "template" && body.templateName) {
          metaPayload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: to.replace(/\D/g, ""),
            type: "template",
            template: {
              name: body.templateName,
              language: { code: body.templateLanguage ?? "pt_BR" },
              components: [
                {
                  type: "body",
                  parameters: [],
                },
              ],
            },
          };
        } else if (body.attachmentUrl) {
          const mediaType = messageType === "image" ? "image" : "document";
          metaPayload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: to.replace(/\D/g, ""),
            type: mediaType,
            [mediaType]: {
              link: body.attachmentUrl,
              caption: body.content || undefined,
            },
          };
        } else {
          metaPayload = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: to.replace(/\D/g, ""),
            type: "text",
            text: { body: body.content },
          };
        }

        console.info(
          `[WhatsApp] Sending message to ${to.replace(/\D/g, "")} via PhoneID ${phoneId}`,
        );

        const metaRes = await fetch(`https://graph.facebook.com/v25.0/${phoneId}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(metaPayload),
        });
        metaStatusCode = metaRes.status;
        metaData = await metaRes.json().catch(() => ({}));
        metaMessageId = metaData?.messages?.[0]?.id ?? null;

        if (!metaRes.ok) {
          console.error("[WhatsApp] Meta API Error Details:", JSON.stringify(metaData, null, 2));
          sendError = {
            kind: "meta_api_error",
            message: metaData?.error?.message ?? `Meta Graph API returned HTTP ${metaRes.status}`,
            statusCode: metaRes.status,
            metaError: getMetaError(metaData),
          };
        } else {
          console.info(`[WhatsApp] Message sent successfully. MetaID: ${metaMessageId}`);
        }
      } catch (error) {
        console.error("[WhatsApp] Runtime error during send:", error);
        sendError = {
          kind: "network_or_runtime_error",
          message: error instanceof Error ? error.message : "Erro desconhecido",
          cause: serializeError(error),
        };
      }
    }

    const sendStatus = sendError ? "failed" : "sent";

    // Resolve o nome legível do operador autenticado para auditoria interna
    let senderName = "Equipe";
    try {
      const userProfileRes = await pool.query(
        `SELECT full_name, role, roles, gender, crefito FROM profiles WHERE user_id = $1 OR id::text = $1 LIMIT 1`,
        [user.uid],
      );
      const profileRow = userProfileRes.rows[0];
      const isFisio =
        profileRow?.role === "fisioterapeuta" ||
        (Array.isArray(profileRow?.roles) && profileRow.roles.includes("fisioterapeuta")) ||
        Boolean(profileRow?.crefito && String(profileRow.crefito).trim());
      const isFemale = profileRow?.gender === "F" || profileRow?.gender === "feminino";
      const baseName = profileRow?.full_name || user.email?.split("@")[0] || "Equipe";
      senderName = isFisio
        ? `${isFemale ? "Dra." : "Dr."} ${baseName.replace(/^Dr\.\s*|^Dra\.\s*/i, "")}`
        : baseName.replace(/^Dr\.\s*|^Dra\.\s*/i, "");
    } catch {
      senderName = user.email?.split("@")[0] || "Equipe";
    }

    const savedMsg = await addMessage(
      pool,
      id,
      conv.organization_id,
      conv.contact_id,
      "outbound",
      "agent",
      user.uid,
      messageType,
      body.content || "",
      metaMessageId ?? undefined,
      {
        templateName: body.templateName,
        mediaUrl: body.attachmentUrl,
        mediaType: body.attachmentUrl ? messageType : undefined,
        status: sendStatus,
        metadata: {
          requestId,
          sentVia: body.sentVia ?? "inbox",
          senderName,
          senderId: user.uid,
          whatsappSend: {
            channel,
            status: sendStatus,
            metaStatusCode,
            metaMessageId,
            humanAgentTagUsed: instagramHumanAgentTagUsed || undefined,
            error: sendError,
          },
        },
      },
    );
    savedMsg.status = sendStatus;
    savedMsg.sender_name = senderName;

    await broadcastToOrg(c.env, conv.organization_id, {
      type: sendError ? "whatsapp_message_failed" : "whatsapp_message",
      conversationId: id,
      message: savedMsg,
      requestId,
    });

    if (sendError) {
      logWhatsAppInboxEvent(c, "error", "message send failed", {
        ...logContext,
        messageId: savedMsg.id,
        metaMessageId,
        metaStatusCode,
        sendError,
      });

      return c.json(
        {
          ...mapMessageRow(savedMsg),
          error: getChannelSendErrorLabel(channel),
          details: sendError.message,
          channel,
          requestId,
        },
        getChannelSendErrorStatus(channel, sendError),
      );
    }

    await pool.query(
      `UPDATE wa_conversations
			 SET status = CASE WHEN status IN ('open', 'assigned') THEN 'pending' ELSE status END,
			     last_message_at = now(),
			     last_message_out_at = now(),
			     updated_at = now()
			 WHERE id = $1 AND organization_id = $2`,
      [id, conv.organization_id],
    );

    if (body.templateName || messageType === "template") {
      const templateName = body.templateName || "";
      const isEvento = Boolean(
        templateName &&
          /evento|juventus|corrida|torneio|maratona|recovery|reativacao/i.test(
            templateName,
          ),
      );
      const source = isEvento ? "Template de Evento" : "Template WhatsApp";
      const campaign = templateName;
      await pool.query(
        `UPDATE wa_conversations
         SET metadata = jsonb_set(
           jsonb_set(COALESCE(metadata, '{}'::jsonb), '{source}', to_jsonb($2::text), true),
           '{campaign}', to_jsonb($3::text), true
         )
         WHERE id = $1 AND (metadata->>'source' IS NULL OR metadata->>'source' = '' OR metadata->>'source' = 'Não informado')`,
        [id, source, campaign],
      );
    }

    logWhatsAppInboxEvent(c, "info", "message sent successfully", {
      ...logContext,
      messageId: savedMsg.id,
      metaMessageId,
      metaStatusCode,
    });

    return c.json(mapMessageRow(savedMsg), 201);
  } catch (err) {
    console.error("[WhatsApp Inbox] Route Crash Error:", err);
    logWhatsAppInboxEvent(c, "error", "message send route crashed", {
      requestId,
      conversationId: id,
      organizationId: user.organizationId,
      userId: user.uid,
      error: serializeError(err),
    });
    return c.json(
      {
        error: "Failed to send message",
        message: err instanceof Error ? err.message : String(err),
        requestId,
      },
      500,
    );
  }
});

app.patch("/conversations/:id/messages/:messageId", requireAuth, async (c) => {
  const user = c.get("user");
  const { id, messageId } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    content?: string | Record<string, unknown>;
  };

  if (
    body.content === undefined ||
    (typeof body.content === "string" && !body.content.trim()) ||
    (typeof body.content !== "string" &&
      (!body.content || typeof body.content !== "object" || Array.isArray(body.content)))
  ) {
    return c.json({ error: "content is required" }, 400);
  }

  try {
    const result = await editMessageContent(
      pool,
      id,
      messageId,
      user.organizationId,
      user.uid,
      typeof body.content === "string" ? body.content.trim() : body.content,
    );

    if (result.error === "not_found") {
      return c.json({ error: "Message not found" }, 404);
    }
    if (result.error === "deleted") {
      return c.json({ error: "Deleted messages cannot be edited" }, 409);
    }
    if (!result.row) {
      return c.json({ error: "Message not found" }, 404);
    }

    const mapped = mapMessageRow(result.row);
    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_message_updated",
      conversationId: id,
      messageId,
      message: mapped,
      updatedBy: user.uid,
    });

    return c.json(mapped);
  } catch (err) {
    console.error("[WhatsApp Inbox] PATCH /conversations/:id/messages/:messageId error:", err);
    return c.json({ error: "Failed to edit message" }, 500);
  }
});

app.delete("/conversations/:id/messages/:messageId", requireAuth, async (c) => {
  const user = c.get("user");
  const { id, messageId } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json().catch(() => ({}))) as {
    scope?: "local" | "everyone";
    reason?: string;
  };
  const scope = body.scope ?? "local";

  if (!["local", "everyone"].includes(scope)) {
    return c.json({ error: "scope must be local or everyone" }, 400);
  }

  try {
    const result = await markMessageDeleted(
      pool,
      id,
      messageId,
      user.organizationId,
      user.uid,
      scope,
      c.env,
      body.reason,
    );

    if (result.error === "not_found") {
      return c.json({ error: "Message not found" }, 404);
    }
    if (result.error === "not_outbound") {
      return c.json({ error: "Only outbound messages can be deleted for everyone" }, 400);
    }
    if (result.error === "delete_for_everyone_window_expired") {
      return c.json(
        {
          error: "Delete for everyone window expired",
          deleteForEveryoneExpiresAt: result.deleteForEveryoneExpiresAt,
          windowHours: WHATSAPP_DELETE_FOR_EVERYONE_WINDOW_HOURS,
        },
        409,
      );
    }
    if (!result.row) {
      return c.json({ error: "Message not found" }, 404);
    }

    const mapped = mapMessageRow(result.row);
    await broadcastToOrg(c.env, user.organizationId, {
      type:
        scope === "everyone" ? "whatsapp_message_deleted_for_everyone" : "whatsapp_message_deleted",
      conversationId: id,
      messageId,
      message: mapped,
      deletedBy: user.uid,
      scope,
    });

    return c.json({
      data: mapped,
      provider: result.provider,
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] DELETE /conversations/:id/messages/:messageId error:", err);
    return c.json({ error: "Failed to delete message" }, 500);
  }
});

app.post("/conversations/:id/interactive", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    type: "button" | "list" | "flow";
    bodyText: string;
    buttons?: Array<{ id: string; title: string }>;
    buttonText?: string;
    sections?: Array<{
      title: string;
      rows: Array<{ id: string; title: string; description?: string }>;
    }>;
    flowId?: string;
    flowCta?: string;
    flowToken?: string;
    flowAction?: string;
    flowActionPayload?: Record<string, unknown>;
    header?: string;
    footer?: string;
  };

  try {
    const convResult = await pool.query(
      `SELECT c.*, wc.wa_id, wc.bsuid, p.full_name AS patient_name
       FROM wa_conversations c
       LEFT JOIN whatsapp_contacts wc ON wc.id = c.contact_id
       LEFT JOIN patients p ON p.id = c.patient_id
       WHERE c.id = $1`,
      [id],
    );
    if (convResult.rows.length === 0) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    const conv = convResult.rows[0];
    const to = conv.wa_id;
    let metaResult: any;

    if (body.type === "button" && body.buttons) {
      metaResult = await sendReplyButtons(c.env, to, body.bodyText, body.buttons, {
        header: body.header,
        footer: body.footer,
        bsuid: conv.bsuid,
      });
    } else if (body.type === "list" && body.sections) {
      metaResult = await sendListMessage(
        c.env,
        to,
        body.bodyText,
        body.buttonText ?? "Opcoes",
        body.sections,
        {
          header: body.header,
          footer: body.footer,
          bsuid: conv.bsuid,
        },
      );
    } else if (body.type === "flow" && body.flowId) {
      metaResult = await sendFlowMessage(
        c.env,
        to,
        body.flowId,
        body.flowCta ?? "Iniciar",
        body.bodyText,
        {
          flowToken: body.flowToken,
          flowAction: body.flowAction,
          flowActionPayload: body.flowActionPayload,
          header: body.header,
          footer: body.footer,
          bsuid: conv.bsuid,
        },
      );
    } else {
      return c.json({ error: "Invalid interactive message type or missing parameters" }, 400);
    }

    const metaMessageId = metaResult?.messages?.[0]?.id ?? null;

    let senderName = "Equipe";
    try {
      const userProfileRes = await pool.query(
        `SELECT full_name, role, roles, gender, crefito FROM profiles WHERE user_id = $1 OR id::text = $1 LIMIT 1`,
        [user.uid],
      );
      const profileRow = userProfileRes.rows[0];
      const isFisio =
        profileRow?.role === "fisioterapeuta" ||
        (Array.isArray(profileRow?.roles) && profileRow.roles.includes("fisioterapeuta")) ||
        Boolean(profileRow?.crefito && String(profileRow.crefito).trim());
      const isFemale = profileRow?.gender === "F" || profileRow?.gender === "feminino";
      const baseName = profileRow?.full_name || user.email?.split("@")[0] || "Equipe";
      senderName = isFisio
        ? `${isFemale ? "Dra." : "Dr."} ${baseName.replace(/^Dr\.\s*|^Dra\.\s*/i, "")}`
        : baseName.replace(/^Dr\.\s*|^Dra\.\s*/i, "");
    } catch {
      senderName = user.email?.split("@")[0] || "Equipe";
    }

    const savedMsg = await addMessage(
      pool,
      id,
      conv.organization_id,
      conv.contact_id,
      "outbound",
      "agent",
      user.uid,
      "interactive",
      JSON.stringify({ type: body.type, bodyText: body.bodyText, metaResult }),
      metaMessageId ?? undefined,
      {
        metadata: {
          senderName,
          senderId: user.uid,
        },
      },
    );
    savedMsg.sender_name = senderName;

    await broadcastToOrg(c.env, conv.organization_id, {
      type: "whatsapp_message",
      conversationId: id,
      message: savedMsg,
    });

    return c.json(mapMessageRow(savedMsg), 201);
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/interactive error:", err);
    return c.json({ error: "Failed to send interactive message" }, 500);
  }
});

app.post("/conversations/:id/assign", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    assignedTo: string;
    team?: string;
    reason?: string;
  };

  if (!body.assignedTo) {
    return c.json({ error: "assignedTo is required" }, 400);
  }

  try {
    const existing = await getConversationWithMessages(pool, id, user.organizationId, 0);
    if (!existing) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    const result = await assignConversationSvc(
      pool,
      id,
      body.assignedTo,
      user.uid,
      body.team ?? null,
      body.reason,
    );

    const updated = await getConversationWithMessages(pool, id, user.organizationId, 0);

    if (updated) {
      await broadcastToOrg(c.env, user.organizationId, {
        type: "whatsapp_assignment",
        conversationId: id,
        assignedTo: body.assignedTo,
        assignedBy: user.uid,
      });
      return c.json(mapConversationRow(updated));
    }

    return c.json({ data: result });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/assign error:", err);
    return c.json({ error: "Failed to assign conversation" }, 500);
  }
});

app.post("/conversations/:id/transfer", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    newAssignee: string;
    team?: string;
    reason?: string;
  };

  if (!body.newAssignee) {
    return c.json({ error: "newAssignee is required" }, 400);
  }

  try {
    const existing = await getConversationWithMessages(pool, id, user.organizationId, 0);
    if (!existing) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    const result = await transferConversationSvc(
      pool,
      id,
      body.newAssignee,
      user.uid,
      body.team,
      body.reason,
    );

    const updated = await getConversationWithMessages(pool, id, user.organizationId, 0);

    if (updated) {
      await broadcastToOrg(c.env, user.organizationId, {
        type: "whatsapp_transfer",
        conversationId: id,
        newAssignee: body.newAssignee,
        transferredBy: user.uid,
      });
      return c.json(mapConversationRow(updated));
    }

    return c.json({ data: result });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/transfer error:", err);
    return c.json({ error: "Failed to transfer conversation" }, 500);
  }
});

app.post("/conversations/:id/notes", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { content: string };

  if (!body.content) {
    return c.json({ error: "content is required" }, 400);
  }

  try {
    const result = await addInternalNote(pool, id, user.organizationId, user.uid, body.content);

    if (!result) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_note",
      conversationId: id,
      note: result,
    });

    return c.json(mapMessageRow(result), 201);
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/notes error:", err);
    return c.json({ error: "Failed to add note" }, 500);
  }
});

app.put("/conversations/:id/status", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { status: string };

  if (!body.status || !VALID_CONVERSATION_STATUSES.includes(body.status)) {
    return c.json(
      {
        error: `status must be one of: ${VALID_CONVERSATION_STATUSES.join(", ")}`,
      },
      400,
    );
  }

  try {
    const existing = await getConversationWithMessages(pool, id, user.organizationId, 0);
    if (!existing) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    const result = await updateConversationStatus(pool, id, body.status);

    if (!result) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    await broadcastToOrg(c.env, user.organizationId, {
      type: "whatsapp_status_update",
      conversationId: id,
      status: body.status,
    });

    const updated = await getConversationWithMessages(pool, id, user.organizationId, 0);
    if (updated) {
      return c.json(mapConversationRow(updated));
    }
    return c.json(mapConversationRow(result));
  } catch (err) {
    console.error("[WhatsApp Inbox] PUT /conversations/:id/status error:", err);
    return c.json({ error: "Failed to update status" }, 500);
  }
});

app.post("/contacts/resolve", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    phone?: string;
    displayName?: string;
    patientId?: string;
  };

  let phone = String(body.phone ?? "").replace(/\D/g, "");
  let displayName = body.displayName?.trim() || null;

  try {
    if (body.patientId) {
      const patientResult = await pool.query(
        `SELECT id, full_name, phone
         FROM patients
         WHERE id = $1 AND organization_id = $2
         LIMIT 1`,
        [body.patientId, user.organizationId],
      );

      if (patientResult.rows.length === 0) {
        return c.json({ error: "Patient not found" }, 404);
      }

      const patient = patientResult.rows[0];
      if (!displayName) displayName = patient.full_name || null;
      if (!phone && patient.phone) {
        phone = String(patient.phone).replace(/\D/g, "");
      }
    }

    if (phone.length < 10) {
      return c.json({ error: "A valid phone is required" }, 400);
    }

    const contact = await resolveOrCreateContact(
      pool,
      user.organizationId,
      phone,
      null,
      null,
      null,
      displayName,
    );

    const resolvedContact = body.patientId
      ? ((await linkContactToPatient(pool, contact.id, body.patientId)) ?? contact)
      : contact;

    return c.json({ data: mapContactRow(resolvedContact) });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /contacts/resolve error:", err);
    return c.json({ error: "Failed to resolve contact" }, 500);
  }
});

app.get("/contacts", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { search, page = "1", limit = "1000" } = c.req.query();

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(5000, Math.max(1, parseInt(limit) || 1000));
  const offset = (pageNum - 1) * limitNum;

  try {
    let query = "";
    let params: any[] = [user.organizationId];

    if (search) {
      params.push(`%${search}%`);
      query = `
				SELECT
					wc.id as contact_id,
					wc.display_name,
					wc.wa_id,
					wc.username,
					wc.patient_id as wc_patient_id,
					p.id as p_patient_id,
					p.full_name as patient_name,
					p.phone as patient_phone,
					COALESCE(wc.created_at, p.created_at) as created_at,
					COALESCE(wc.updated_at, p.updated_at) as updated_at
				FROM whatsapp_contacts wc
				FULL OUTER JOIN patients p ON p.id = wc.patient_id AND p.organization_id = wc.organization_id
				WHERE (wc.organization_id = $1 OR p.organization_id = $1)
				AND (
					unaccent(wc.display_name) ILIKE unaccent($2) OR
					unaccent(wc.wa_id) ILIKE unaccent($2) OR
					unaccent(wc.username) ILIKE unaccent($2) OR
					unaccent(p.full_name) ILIKE unaccent($2) OR
					unaccent(p.phone) ILIKE unaccent($2)
				)
				ORDER BY COALESCE(wc.updated_at, p.updated_at) DESC NULLS LAST
				LIMIT $3 OFFSET $4
			`;
      params.push(limitNum, offset);
    } else {
      query = `
				SELECT
					wc.id as contact_id,
					wc.display_name,
					wc.wa_id,
					wc.username,
					wc.patient_id as wc_patient_id,
					p.id as p_patient_id,
					p.full_name as patient_name,
					p.phone as patient_phone,
					COALESCE(wc.created_at, p.created_at) as created_at,
					COALESCE(wc.updated_at, p.updated_at) as updated_at
				FROM whatsapp_contacts wc
				FULL OUTER JOIN patients p ON p.id = wc.patient_id AND p.organization_id = wc.organization_id
				WHERE (wc.organization_id = $1 OR p.organization_id = $1)
				ORDER BY COALESCE(wc.updated_at, p.updated_at) DESC NULLS LAST
				LIMIT $2 OFFSET $3
			`;
      params.push(limitNum, offset);
    }

    const result = await pool.query(query, params);

    return c.json({
      data: result.rows.map(mapContactRow),
      pagination: { page: pageNum, limit: limitNum, offset },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /contacts error:", err);
    return c.json({ error: "Failed to fetch contacts" }, 500);
  }
});

app.get("/contacts/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `SELECT * FROM whatsapp_contacts WHERE id = $1 AND organization_id = $2`,
      [id, user.organizationId],
    );

    if (result.rows.length === 0) {
      return c.json({ error: "Contact not found" }, 404);
    }

    return c.json({ data: mapContactRow(result.rows[0]) });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /contacts/:id error:", err);
    return c.json({ error: "Failed to fetch contact" }, 500);
  }
});

app.get("/metrics", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  try {
    const metrics = await getConversationMetrics(pool, user.organizationId);
    return c.json({ data: metrics });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /metrics error:", err);
    return c.json({ error: "Failed to fetch metrics" }, 500);
  }
});

// Funil de conversão: conta as conversas por estágio e calcula % + win rate.
app.get("/metrics/funnel", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  try {
    const { data: rows } = await getInboxConversations(pool, user.organizationId, {
      limit: 500,
      offset: 0,
    });
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const mapped = mapConversationRow(row);
      const stage = (mapped.metadata?.stage as string) || "lead";
      counts[stage] = (counts[stage] ?? 0) + 1;
    }
    return c.json({ data: computeFunnelConversion(counts, [...CRM_STAGE_ORDER]) });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /metrics/funnel error:", err);
    return c.json({ error: "Failed to fetch funnel" }, 500);
  }
});

app.get("/unread-count", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS unread
       FROM wa_messages m
       JOIN wa_conversations c ON c.id = m.conversation_id
       WHERE c.organization_id = $1
         AND (c.metadata->>'deleted_at') IS NULL
         AND c.status <> 'closed'
         AND m.direction = 'inbound'
         AND (c.last_read_at IS NULL OR m.created_at > c.last_read_at)`,
      [user.organizationId],
    );
    return c.json({ data: { unread: result.rows[0]?.unread ?? 0 } });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /unread-count error:", err);
    return c.json({ error: "Failed to fetch unread count" }, 500);
  }
});

app.get("/tags", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  try {
    let result = await pool.query(
      `SELECT * FROM wa_tags WHERE organization_id = $1 ORDER BY name`,
      [user.organizationId],
    );
    if (result.rows.length === 0) {
      for (const tag of DEFAULT_WHATSAPP_TAGS) {
        await pool.query(
          `INSERT INTO wa_tags (organization_id, name, color)
					 VALUES ($1, $2, $3)`,
          [user.organizationId, tag.name, tag.color],
        );
      }
      result = await pool.query(`SELECT * FROM wa_tags WHERE organization_id = $1 ORDER BY name`, [
        user.organizationId,
      ]);
    }
    return c.json({ data: result.rows });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /tags error:", err);
    return c.json({ error: "Failed to fetch tags" }, 500);
  }
});

app.post("/tags", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { name: string; color?: string };

  if (!body.name) {
    return c.json({ error: "name is required" }, 400);
  }

  try {
    const result = await pool.query(
      `INSERT INTO wa_tags (organization_id, name, color) VALUES ($1, $2, $3) RETURNING *`,
      [user.organizationId, body.name, body.color ?? null],
    );
    return c.json({ data: result.rows[0] }, 201);
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /tags error:", err);
    return c.json({ error: "Failed to create tag" }, 500);
  }
});

app.post("/conversations/:id/tags", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { tagIds: string[] };

  if (!body.tagIds || !Array.isArray(body.tagIds)) {
    return c.json({ error: "tagIds array is required" }, 400);
  }

  try {
    for (const tagId of body.tagIds) {
      await pool.query(
        `INSERT INTO wa_conversation_tags (conversation_id, tag_id, organization_id)
				 SELECT c.id, $2, c.organization_id
				 FROM wa_conversations c
				 WHERE c.id = $1 AND c.organization_id = $3
				 ON CONFLICT DO NOTHING`,
        [id, tagId, user.organizationId],
      );
    }
    return c.json({ data: { conversationId: id, tagIds: body.tagIds } });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/tags error:", err);
    return c.json({ error: "Failed to add tags" }, 500);
  }
});

app.delete("/conversations/:id/tags/:tagId", requireAuth, async (c) => {
  const user = c.get("user");
  const { id, tagId } = c.req.param();
  const pool = await createPool(c.env);

  try {
    await pool.query(
      `DELETE FROM wa_conversation_tags
			 WHERE conversation_id = $1
			   AND tag_id = $2
			   AND (organization_id = $3 OR organization_id IS NULL)`,
      [id, tagId, user.organizationId],
    );
    return c.json({ data: { removed: true } });
  } catch (err) {
    console.error("[WhatsApp Inbox] DELETE /conversations/:id/tags/:tagId error:", err);
    return c.json({ error: "Failed to remove tag" }, 500);
  }
});

app.get("/quick-replies", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const { team } = c.req.query();

  try {
    const conditions = ["organization_id = $1"];
    const params: any[] = [user.organizationId];
    let idx = 2;

    if (team) {
      conditions.push(`team = $${idx++}`);
      params.push(team);
    }

    const result = await pool.query(
      `SELECT * FROM wa_quick_replies WHERE ${conditions.join(" AND ")} ORDER BY title`,
      params,
    );
    return c.json({ data: result.rows });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /quick-replies error:", err);
    return c.json({ error: "Failed to fetch quick replies" }, 500);
  }
});

app.post("/quick-replies", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    title: string;
    content: string;
    team?: string;
    category?: string;
    variables?: string[];
  };

  if (!body.title || !body.content) {
    return c.json({ error: "title and content are required" }, 400);
  }

  try {
    const result = await pool.query(
      `INSERT INTO wa_quick_replies (organization_id, title, content, team, category, variables, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        user.organizationId,
        body.title,
        body.content,
        body.team ?? null,
        body.category ?? null,
        body.variables ?? [],
        user.uid,
      ],
    );
    return c.json({ data: result.rows[0] }, 201);
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /quick-replies error:", err);
    return c.json({ error: "Failed to create quick reply" }, 500);
  }
});

// ─── PUT/DELETE respostas rápidas ───
app.put("/quick-replies/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    title?: string;
    content?: string;
    team?: string | null;
    category?: string | null;
  };

  const sets: string[] = [];
  const params: any[] = [];
  let idx = 1;
  for (const [col, val] of [
    ["title", body.title],
    ["content", body.content],
    ["team", body.team],
    ["category", body.category],
  ] as const) {
    if (val !== undefined) {
      sets.push(`${col} = $${idx++}`);
      params.push(val);
    }
  }
  if (sets.length === 0) return c.json({ error: "Nenhum campo para atualizar" }, 400);

  params.push(id, user.organizationId);
  try {
    const result = await pool.query(
      `UPDATE wa_quick_replies SET ${sets.join(", ")} WHERE id = $${idx++} AND organization_id = $${idx} RETURNING *`,
      params,
    );
    if (result.rows.length === 0) return c.json({ error: "Resposta rápida não encontrada" }, 404);
    return c.json({ data: result.rows[0] });
  } catch (err) {
    console.error("[WhatsApp Inbox] PUT /quick-replies/:id error:", err);
    return c.json({ error: "Failed to update quick reply" }, 500);
  }
});

app.delete("/quick-replies/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  try {
    await pool.query(`DELETE FROM wa_quick_replies WHERE id = $1 AND organization_id = $2`, [
      id,
      user.organizationId,
    ]);
    return c.json({ data: { removed: true } });
  } catch (err) {
    console.error("[WhatsApp Inbox] DELETE /quick-replies/:id error:", err);
    return c.json({ error: "Failed to delete quick reply" }, 500);
  }
});

// ─── PUT/DELETE etiquetas ───
app.put("/tags/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { name?: string; color?: string };

  const sets: string[] = [];
  const params: any[] = [];
  let idx = 1;
  if (body.name !== undefined) {
    sets.push(`name = $${idx++}`);
    params.push(body.name);
  }
  if (body.color !== undefined) {
    sets.push(`color = $${idx++}`);
    params.push(body.color);
  }
  if (sets.length === 0) return c.json({ error: "Nenhum campo para atualizar" }, 400);

  params.push(id, user.organizationId);
  try {
    const result = await pool.query(
      `UPDATE wa_tags SET ${sets.join(", ")} WHERE id = $${idx++} AND organization_id = $${idx} RETURNING *`,
      params,
    );
    if (result.rows.length === 0) return c.json({ error: "Etiqueta não encontrada" }, 404);
    return c.json({ data: result.rows[0] });
  } catch (err) {
    console.error("[WhatsApp Inbox] PUT /tags/:id error:", err);
    return c.json({ error: "Failed to update tag" }, 500);
  }
});

app.delete("/tags/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  try {
    await pool.query(`DELETE FROM wa_conversation_tags WHERE tag_id = $1 AND organization_id = $2`, [
      id,
      user.organizationId,
    ]);
    await pool.query(`DELETE FROM wa_tags WHERE id = $1 AND organization_id = $2`, [
      id,
      user.organizationId,
    ]);
    return c.json({ data: { removed: true } });
  } catch (err) {
    console.error("[WhatsApp Inbox] DELETE /tags/:id error:", err);
    return c.json({ error: "Failed to delete tag" }, 500);
  }
});

// ─── Configurações do CRM·WhatsApp ───
app.get("/crm-settings", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  try {
    const settings = await loadOrgSettings(pool, user.organizationId);
    const { concierge, funnel, reminders, automationsEnabled, routing } = readCrmConfig(settings);
    const pendingRes = await pool.query(
      `SELECT COUNT(DISTINCT wc.id)::int AS pending
       FROM whatsapp_contacts wc
       JOIN wa_conversations c ON c.contact_id = wc.id
       WHERE wc.organization_id = $1
         AND c.organization_id = $1
         AND c.channel = 'instagram'
         AND wc.wa_id IS NOT NULL
         AND (
           wc.username IS NULL
           OR wc.display_name IS NULL
           OR wc.avatar_url IS NULL
         )`,
      [user.organizationId],
    );
    const instagramProfileSync = readInstagramProfileSyncState(settings);
    const pendingCount = Number(pendingRes.rows[0]?.pending ?? 0);
    const connection = {
      phoneNumberId: (settings.whatsapp_phone_number_id as string) ?? null,
      businessAccountId: (settings.whatsapp_business_account_id as string) ?? null,
      phoneNumber: (settings.whatsapp_phone_number as string) ?? null,
      displayName: (settings.whatsapp_display_name as string) ?? null,
      webhookUrl: `${new URL(c.req.url).origin}/api/whatsapp/webhook`,
      connected: Boolean(settings.whatsapp_phone_number_id),
    };
    return c.json({
      data: {
        connection,
        concierge,
        funnel,
        reminders,
        automationsEnabled,
        routing,
        intents: CONCIERGE_INTENTS,
        instagramProfileSync,
        instagramProfilePendingCount: pendingCount,
      },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /crm-settings error:", err);
    return c.json({ error: "Failed to load settings" }, 500);
  }
});

app.patch("/crm-settings", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    concierge?: Partial<typeof DEFAULT_CONCIERGE_CONFIG>;
    funnel?: Array<{ key: string; label: string; color: string }>;
    reminders?: Partial<typeof DEFAULT_REMINDER_CONFIG>;
    automationsEnabled?: boolean;
    routing?: { enabled?: boolean; strategy?: "round_robin" | "least_busy" };
  };
  try {
    const settings = await loadOrgSettings(pool, user.organizationId);
    const current = readCrmConfig(settings);
    const automationsEnabled =
      typeof body.automationsEnabled === "boolean"
        ? body.automationsEnabled
        : current.automationsEnabled;
    const routing = body.routing
      ? {
          enabled:
            typeof body.routing.enabled === "boolean"
              ? body.routing.enabled
              : current.routing.enabled,
          strategy:
            body.routing.strategy === "least_busy" || body.routing.strategy === "round_robin"
              ? body.routing.strategy
              : current.routing.strategy,
        }
      : current.routing;
    const nextCrm = {
      ...(settings.crm_whatsapp as object),
      concierge: body.concierge ? { ...current.concierge, ...body.concierge } : current.concierge,
      funnel: body.funnel ?? current.funnel,
      reminders: body.reminders
        ? resolveReminderConfig({ ...current.reminders, ...body.reminders })
        : current.reminders,
      automations_enabled: automationsEnabled,
      routing,
    };
    const nextSettings = { ...settings, crm_whatsapp: nextCrm };
    await pool.query(
      `UPDATE organizations SET settings = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(nextSettings), user.organizationId],
    );
    return c.json({
      data: {
        concierge: nextCrm.concierge,
        funnel: nextCrm.funnel,
        reminders: nextCrm.reminders,
        automationsEnabled,
        routing,
      },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] PATCH /crm-settings error:", err);
    return c.json({ error: "Failed to save settings" }, 500);
  }
});

// Últimos disparos das automações (welcome/feedback/review/lembrete) — alimenta a
// lista de monitoramento na aba Automações.
app.get("/crm-settings/automation-log", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  try {
    const res = await pool.query(
      `SELECT template_key, phone, accepted, error, created_at
         FROM whatsapp_automation_log
        WHERE organization_id = $1
        ORDER BY created_at DESC
        LIMIT 20`,
      [user.organizationId],
    );
    return c.json({ data: res.rows });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /crm-settings/automation-log error:", err);
    return c.json({ error: "Failed to load automation log" }, 500);
  }
});

app.post("/crm-settings/test", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json()) as {
    to?: string;
    templateName?: string;
    language?: string;
  };
  const to = (body.to ?? "").replace(/\D/g, "");
  if (to.length < 10) return c.json({ error: "Número de destino inválido" }, 400);
  void user;
  try {
    const whatsapp = new WhatsAppService(c.env);
    const result = await whatsapp.sendTemplateMessage(
      to,
      body.templateName ?? "hello_world",
      body.language ?? "en_US",
      [],
    );
    const accepted = Boolean((result as any)?.messages?.[0]?.id);
    return c.json({ data: { accepted, raw: result } }, accepted ? 200 : 502);
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /crm-settings/test error:", err);
    return c.json({ error: "Falha ao enviar mensagem de teste" }, 500);
  }
});

app.get("/pending-confirmations", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "read");
  const { limit = "100" } = c.req.query();

  const today = new Date().toISOString().split("T")[0];

  try {
    const result = await db.execute(sql`
      SELECT a.id, a.patient_id, a.therapist_id, a.date, a.start_time, a.status,
             p.full_name, p.phone
      FROM (
        SELECT id, patient_id, therapist_id, date, start_time, status
        FROM appointments
        WHERE organization_id = ${user.organizationId}
          AND date >= ${today}
          AND status::text IN ('agendado', 'presenca_confirmada', 'scheduled', 'confirmed')
        ORDER BY date ASC, start_time ASC
        LIMIT ${Number(limit)}
      ) a
      LEFT JOIN patients p ON p.id = a.patient_id
    `);

    const rows = result.rows.map((row: any) => ({
      appointment_id: row.id,
      appointment_date:
        row.date instanceof Date
          ? row.date.toISOString().split("T")[0]
          : row.date?.length >= 10
            ? row.date.slice(0, 10)
            : null,
      appointment_time: row.start_time,
      confirmation_status: "pending",
      patient: row.patient_id
        ? {
            id: row.patient_id,
            name: row.full_name ?? null,
            phone: row.phone ?? null,
          }
        : null,
      therapist_id: row.therapist_id,
    }));

    return c.json({ data: rows });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /pending-confirmations error:", err);
    return c.json({ error: "Failed to fetch pending confirmations" }, 500);
  }
});

app.put("/conversations/:id/priority", requireAuth, async (c) => {
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { priority: string };
  const valid = ["low", "medium", "high", "urgent"];
  if (!body.priority || !valid.includes(body.priority)) {
    return c.json({ error: `priority must be one of: ${valid.join(", ")}` }, 400);
  }
  try {
    const result = await pool.query(
      `UPDATE wa_conversations SET priority = $1, updated_at = NOW() WHERE id = $2 RETURNING id, priority`,
      [body.priority, id],
    );
    if (result.rows.length === 0) {
      return c.json({ error: "Conversation not found" }, 404);
    }
    return c.json({ data: result.rows[0] });
  } catch (err) {
    console.error("[WhatsApp Inbox] PUT /conversations/:id/priority error:", err);
    return c.json({ error: "Failed to update priority" }, 500);
  }
});

app.post("/broadcast", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as {
    contactIds: string[];
    content: string;
    templateName?: string;
    templateLanguage?: string;
  };

  if (!body.contactIds?.length) {
    return c.json({ error: "contactIds array is required" }, 400);
  }
  if (!body.content && !body.templateName) {
    return c.json({ error: "content or templateName is required" }, 400);
  }
  if (body.contactIds.length > 200) {
    return c.json({ error: "Maximum 200 contacts per broadcast" }, 400);
  }

  const phoneId = c.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = c.env.WHATSAPP_ACCESS_TOKEN;
  const results: Array<{ contactId: string; status: "sent" | "failed"; error?: string }> = [];

  for (const contactId of body.contactIds) {
    try {
      const contactResult = await pool.query(
        `SELECT id, wa_id, bsuid FROM whatsapp_contacts WHERE id = $1 AND organization_id = $2 LIMIT 1`,
        [contactId, user.organizationId],
      );

      if (contactResult.rows.length === 0) {
        results.push({ contactId, status: "failed", error: "Contact not found" });
        continue;
      }

      const contact = contactResult.rows[0];
      const to = contact.wa_id;

      if (!to) {
        results.push({ contactId, status: "failed", error: "No phone number" });
        continue;
      }

      const conversation = await findOrCreateConversationSvc(pool, user.organizationId, contactId);

      let metaMessageId: string | null = null;
      let sendStatus: "sent" | "failed" = "failed";

      if (phoneId && token) {
        let metaPayload: Record<string, unknown>;
        const toClean = to.replace(/\D/g, "");

        if (body.templateName) {
          metaPayload = {
            messaging_product: "whatsapp",
            to: toClean,
            type: "template",
            template: {
              name: body.templateName,
              language: { code: body.templateLanguage ?? "pt_BR" },
            },
          };
        } else {
          metaPayload = {
            messaging_product: "whatsapp",
            to: toClean,
            type: "text",
            text: { body: body.content },
          };
        }

        if (contact.bsuid) (metaPayload as any).recipient = contact.bsuid;

        const metaRes = await fetch(`https://graph.facebook.com/v25.0/${phoneId}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(metaPayload),
        });

        const metaData = (await metaRes.json()) as any;
        metaMessageId = metaData.messages?.[0]?.id ?? null;
        sendStatus = metaRes.ok ? "sent" : "failed";
      } else {
        sendStatus = "sent";
      }

      await addMessage(
        pool,
        conversation.id,
        user.organizationId,
        contactId,
        "outbound",
        "agent",
        user.uid,
        body.templateName ? "template" : "text",
        body.content || `[Template: ${body.templateName}]`,
        metaMessageId ?? undefined,
        { templateName: body.templateName },
      );

      results.push({ contactId, status: sendStatus });
    } catch (err) {
      console.error("[WhatsApp Inbox] Broadcast error for contact", contactId, err);
      results.push({ contactId, status: "failed", error: String(err) });
    }
  }

  const sent = results.filter((r) => r.status === "sent").length;
  const failed = results.filter((r) => r.status === "failed").length;

  return c.json({ data: { sent, failed, total: results.length, results } });
});

app.post("/conversations/:id/snooze", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);
  const body = (await c.req.json()) as { until: string };

  if (!body.until) {
    return c.json({ error: "until (ISO date) is required" }, 400);
  }

  try {
    const result = await pool.query(
      `UPDATE wa_conversations
       SET snoozed_until = $1, status = 'pending', updated_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING id, snoozed_until, status`,
      [body.until, id, user.organizationId],
    );

    if (result.rows.length === 0) {
      return c.json({ error: "Conversation not found" }, 404);
    }

    return c.json({ data: result.rows[0] });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /conversations/:id/snooze error:", err);
    return c.json({ error: "Failed to snooze conversation" }, 500);
  }
});

app.get("/conversations/:id/activity", requireAuth, async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const pool = await createPool(c.env);

  try {
    const [assignments, messages] = await Promise.all([
      pool.query(
        `SELECT
	           a.id,
	           a.created_at,
	           'assignment' AS activity_type,
	           a.assigned_to,
	           a.assigned_by,
	           a.assigned_team AS team,
	           a.reason,
	           COALESCE(p_to.full_name, p_to.name, p_to.email, a.assigned_to::text) AS assigned_to_name,
	           COALESCE(p_by.full_name, p_by.name, p_by.email, a.assigned_by::text) AS assigned_by_name
	         FROM wa_assignments a
	         LEFT JOIN profiles p_to ON p_to.user_id = a.assigned_to::text
	         LEFT JOIN profiles p_by ON p_by.user_id = a.assigned_by::text
	         WHERE a.conversation_id = $1 AND a.organization_id = $2
	         ORDER BY a.created_at DESC
	         LIMIT 50`,
        [id, user.organizationId],
      ),
      pool.query(
        `SELECT m.id,
					        m.created_at,
					        m.direction,
					        m.message_type,
					        m.sender_id,
					        COALESCE(p.full_name, p.name, p.email, m.sender_id) AS sender_name,
					        m.status
	         FROM wa_messages m
	         LEFT JOIN profiles p ON p.user_id = m.sender_id
	         WHERE m.conversation_id = $1
	           AND m.organization_id = $2
	           AND (m.is_internal_note = true OR m.message_type = 'template')
	         ORDER BY m.created_at DESC
	         LIMIT 20`,
        [id, user.organizationId],
      ),
    ]);

    const activities = [
      ...assignments.rows.map((r) => ({
        id: r.id,
        type: "assignment",
        timestamp: r.created_at,
        description: `Atribuído para ${r.assigned_to_name || r.assigned_to}${r.reason ? ` — ${r.reason}` : ""}`,
        by: r.assigned_by_name || r.assigned_by,
      })),
      ...messages.rows.map((r) => ({
        id: r.id,
        type: r.message_type === "template" ? "template_sent" : "internal_note",
        timestamp: r.created_at,
        description: r.message_type === "template" ? "Template enviado" : "Nota interna adicionada",
        by: r.sender_name || r.sender_id,
      })),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return c.json({ data: activities });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /conversations/:id/activity error:", err);
    return c.json({ error: "Failed to fetch activity log" }, 500);
  }
});

app.post("/instagram/backfill-profiles", requireAuth, async (c) => {
  const user = c.get("user");
  let pool: Awaited<ReturnType<typeof createPool>>;
  try {
    pool = await createPool(c.env);
  } catch (dbErr) {
    console.error("[WhatsApp Inbox] POST /instagram/backfill-profiles: createPool falhou:", dbErr);
    return c.json({ error: "Falha ao conectar ao banco de dados", details: String(dbErr) }, 503);
  }

  const body = (await c.req.json().catch(() => ({}))) as {
    limit?: number;
    force?: boolean;
  };

  const limit = Math.min(Math.max(Number(body.limit ?? 100), 1), 300);
  const force = body.force === true;

  try {
    const settings = await loadOrgSettings(pool, user.organizationId);
    const igToken =
      (typeof settings.instagram_access_token === "string" && settings.instagram_access_token) ||
      c.env.IG_ACCESS_TOKEN;
    const tokenExpires =
      typeof settings.instagram_token_expires === "string" ? settings.instagram_token_expires : null;

    if (!igToken) {
      return c.json({ error: "Instagram não configurado para esta organização" }, 400);
    }

    if (isTokenLikelyExpired(tokenExpires)) {
      console.warn(
        `[WhatsApp Inbox] Instagram token expirado para org=${user.organizationId} (expires=${tokenExpires})`,
      );
      return c.json(
        {
          error: "Token do Instagram expirado",
          hint: "Execute o cron de refresh ou reconfigure o token nas configurações da organização",
          expiredAt: tokenExpires,
        },
        400,
      );
    }

    let result;
    try {
      result = await backfillInstagramProfilesForOrganization(pool, user.organizationId, igToken, {
        limit,
        force,
        env: c.env,
      });
    } catch (igErr) {
      if (igErr instanceof InstagramApiError) {
        if (igErr.isAuthError) {
          return c.json(
            {
              error: "Token do Instagram inválido ou expirado",
              hint: "O token foi rejeitado pela API do Instagram. Reconfigure o token ou aguarde o cron de refresh.",
              igStatus: igErr.statusCode,
            },
            401,
          );
        }
        if (igErr.isRateLimit) {
          return c.json(
            {
              error: "Rate limit do Instagram atingido",
              hint: "Aguarde alguns minutos antes de tentar novamente",
            },
            429,
          );
        }
      }
      throw igErr; // re-throw para o catch externo
    }

    // Pending count query — defensivo para não crashar todo o endpoint
    let pendingCount = 0;
    try {
      const pendingRes = await pool.query(
        `SELECT COUNT(DISTINCT wc.id)::int AS pending
         FROM whatsapp_contacts wc
         JOIN wa_conversations c ON c.contact_id = wc.id
         WHERE wc.organization_id = $1
           AND c.organization_id = $1
           AND c.channel = 'instagram'
           AND wc.wa_id IS NOT NULL
           AND (
             wc.username IS NULL
             OR wc.display_name IS NULL
             OR wc.avatar_url IS NULL
           )`,
        [user.organizationId],
      );
      pendingCount = Number(pendingRes.rows[0]?.pending ?? 0);
    } catch (pendingErr) {
      console.error("[WhatsApp Inbox] POST /instagram/backfill-profiles: pending count query falhou:", pendingErr);
    }

    // Persist sync state — defensivo, resultado válido mesmo se persistir falhar
    let syncState: Awaited<ReturnType<typeof persistInstagramProfileSyncState>> = null;
    try {
      syncState = await persistInstagramProfileSyncState(
        pool,
        user.organizationId,
        result,
        pendingCount,
      );
    } catch (persistErr) {
      console.error("[WhatsApp Inbox] POST /instagram/backfill-profiles: persist sync state falhou:", persistErr);
    }

    return c.json({
      data: { ...result, syncState },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /instagram/backfill-profiles error:", err);
    const message = err instanceof Error ? err.message : String(err);
    return c.json(
      {
        error: "Failed to backfill Instagram profiles",
        details: message,
      },
      500,
    );
  }
});

app.get("/agents/workload", requireAuth, async (c) => {
  const user = c.get("user");
  const pool = await createPool(c.env);

  try {
    const result = await pool.query(
      `SELECT
	         om.user_id,
	         COALESCE(p.full_name, p.name, p.email, om.user_id) AS agent_name,
	         COUNT(CASE WHEN c.status IN ('open', 'assigned', 'pending') THEN 1 END)::int AS open_conversations,
	         COUNT(CASE WHEN c.status = 'resolved' AND DATE(c.resolved_at) = CURRENT_DATE THEN 1 END)::int AS resolved_today
	       FROM organization_members om
	       LEFT JOIN profiles p ON p.user_id = om.user_id
	       LEFT JOIN wa_conversations c ON c.assigned_to::text = om.user_id AND c.organization_id = $1
	       WHERE om.organization_id = $1
	       GROUP BY om.user_id, p.full_name, p.name, p.email
	       ORDER BY open_conversations DESC`,
      [user.organizationId],
    );

    return c.json({
      data: result.rows.map((r) => ({
        agentId: r.user_id,
        agentName: r.agent_name,
        openConversations: r.open_conversations,
        resolvedToday: r.resolved_today,
      })),
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] GET /agents/workload error:", err);
    return c.json({ error: "Failed to fetch workload" }, 500);
  }
});

/**
 * Registra (uma vez) o template de reengajamento na Meta para reabrir conversas
 * fora da janela de 24h. Idempotente: se já existir, a Meta retorna erro e nós
 * repassamos. Requer WHATSAPP_ACCESS_TOKEN com permissão whatsapp_business_management
 * e organizations.settings->>'whatsapp_business_account_id'.
 */
export const REENGAGEMENT_TEMPLATE = {
  name: "reengajamento",
  language: "pt_BR",
  // Sem variáveis para casar com o envio padrão do inbox (parameters vazios).
  body:
    "Olá! 👋 Aqui é a Activity Fisioterapia. Notamos que nossa conversa ficou pausada. " +
    "Podemos continuar seu atendimento por aqui? É só responder esta mensagem que retomamos. 😊",
};

app.post("/templates/reengagement/register", requireAuth, async (c) => {
  const user = c.get("user");
  const token = c.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) {
    return c.json({ error: "WHATSAPP_ACCESS_TOKEN não configurado" }, 500);
  }

  const pool = await createPool(c.env);
  const wabaRes = await pool.query(
    `SELECT settings->>'whatsapp_business_account_id' AS waba FROM organizations WHERE id = $1`,
    [user.organizationId],
  );
  const wabaId = wabaRes.rows[0]?.waba;
  if (!wabaId) {
    return c.json({ error: "whatsapp_business_account_id não configurado na organização" }, 400);
  }

  const payload = {
    name: REENGAGEMENT_TEMPLATE.name,
    category: "MARKETING",
    language: REENGAGEMENT_TEMPLATE.language,
    components: [{ type: "BODY", text: REENGAGEMENT_TEMPLATE.body }],
  };

  const res = await fetch(`https://graph.facebook.com/v25.0/${wabaId}/message_templates`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return c.json({ ok: res.ok, status: res.status, meta: data }, res.ok ? 200 : 502);
});

/**
 * Upload de anexo do CRM (multipart) direto para o R2 (binding). Retorna a URL
 * pública estável + o tipo de mensagem inferido, para usar como attachmentUrl
 * no envio (WhatsApp/Instagram).
 */
app.post("/upload", requireAuth, async (c) => {
  const user = c.get("user");
  if (!c.env.MEDIA_BUCKET || !c.env.R2_PUBLIC_URL) {
    return c.json({ error: "Armazenamento de mídia não configurado" }, 500);
  }
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "Envio inválido (multipart esperado)" }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return c.json({ error: "Arquivo (campo 'file') é obrigatório" }, 400);
  }
  // Limite defensivo (16MB — limite de mídia do WhatsApp Cloud).
  if (file.size > 16 * 1024 * 1024) {
    return c.json({ error: "Arquivo excede o limite de 16MB" }, 413);
  }

  const contentType = file.type || "application/octet-stream";
  const ext = extFromContentType(contentType);
  const key = `crm/uploads/${user.organizationId}/${crypto.randomUUID()}${ext}`;
  try {
    await c.env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" },
    });
  } catch (err) {
    console.error("[WhatsApp Inbox] POST /upload error:", err);
    return c.json({ error: "Falha ao enviar arquivo" }, 500);
  }

  const kind = contentType.startsWith("image/")
    ? "image"
    : contentType.startsWith("video/")
      ? "video"
      : contentType.startsWith("audio/")
        ? "audio"
        : "document";

  return c.json({
    data: { url: `${c.env.R2_PUBLIC_URL}/${key}`, type: kind, contentType, name: file.name },
  });
});

/**
 * Registra (submete à Meta) os 4 templates de automação (welcome, feedback,
 * lembrete de exercícios, avaliação Google). A APROVAÇÃO é assíncrona pela Meta;
 * só após aprovados + com `settings.crm_whatsapp.automations_enabled` ligado os
 * fluxos passam a enviar. Retorna o status por template.
 */
app.post("/templates/automation/register", requireAuth, async (c) => {
  const user = c.get("user");
  const token = c.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) {
    return c.json({ error: "WHATSAPP_ACCESS_TOKEN não configurado" }, 500);
  }

  const pool = await createPool(c.env);
  const wabaRes = await pool.query(
    `SELECT settings->>'whatsapp_business_account_id' AS waba FROM organizations WHERE id = $1`,
    [user.organizationId],
  );
  const wabaId = wabaRes.rows[0]?.waba;
  if (!wabaId) {
    return c.json({ error: "whatsapp_business_account_id não configurado na organização" }, 400);
  }

  const results: Array<{ name: string; ok: boolean; status: number; meta: unknown }> = [];
  for (const template of Object.values(AUTOMATION_TEMPLATES)) {
    const res = await fetch(`https://graph.facebook.com/v25.0/${wabaId}/message_templates`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(automationTemplatePayload(template)),
    });
    const meta = await res.json().catch(() => ({}));
    results.push({ name: template.name, ok: res.ok, status: res.status, meta });
  }

  const allOk = results.every((r) => r.ok);
  return c.json({ ok: allOk, results }, allOk ? 200 : 502);
});

export { app as whatsappInboxRoutes };
