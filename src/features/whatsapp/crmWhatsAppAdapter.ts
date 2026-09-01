import type { QuickReply } from "@/services/whatsapp-api";
import type { Conversation } from "@/services/whatsapp-api";
import { onlyDigits, formatBrazilPhone } from "@/lib/phone";
import { cleanMarkdownLinks } from "./messageDisplay";

export type CrmStage = "lead" | "contact" | "evaluation" | "treatment";

export const CRM_PIPELINE_ORDER: CrmStage[] = ["lead", "contact", "evaluation", "treatment"];

export interface CrmStageMeta {
  key: CrmStage;
  label: string;
  chipClassName: string;
  dotClassName: string;
  progressIndex: number;
}

export interface CrmConversationViewModel {
  id: string;
  channel: "whatsapp" | "instagram" | "webchat";
  temperature: "quente" | "morno" | "frio";
  name: string;
  initials: string;
  phone: string;
  patientId?: string;
  avatarUrl: string | null;
  avatarGradient: string;
  presenceLabel: string;
  lastMessage: string;
  lastMessageAt: string | null;
  /** Prévia exibida no card da lista. */
  preview: string;
  previewDirection: "inbound" | "outbound" | null;
  /** "14:32" hoje, "Ontem", ou "10/06". */
  displayTime: string;
  unreadCount: number;
  /** Última mensagem é do contato → a equipe ainda não respondeu. */
  awaitingReply: boolean;
  assignedTo?: string;
  snoozedUntil: string | null;
  /** Lembrete agendado que já venceu → precisa voltar ao topo. */
  isSnoozeDue: boolean;
  tags: { id: string; name: string; color: string }[];
  stage: CrmStageMeta;
  sourceLabel: string;
  campaignLabel: string;
  insuranceLabel: string;
  interestLabel: string;
  firstContactLabel: string;
  ownerLabel: string;
  nextActionTitle: string;
  nextActionBody: string;
  leadScore?: number;
  instagramHandle?: string;
  hoursSinceLastMessage: number;
  isCoolingDown: boolean;
  /** Identifica se o lead é fruto de template/campanha de disparo. */
  isTemplate: boolean;
  /** Se o lead/contato de template interagiu/respondeu. */
  hasResponded: boolean;
  /** Status granular de template: não é template, respondeu ou sem resposta. */
  templateStatus: "not_template" | "responded" | "no_response";
  metadata: Record<string, unknown> | undefined;
}

export interface CrmQuickReplyViewModel {
  id: string;
  label: string;
  content: string;
  prominent: boolean;
}

const STAGE_META: Record<CrmStage, CrmStageMeta> = {
  lead: {
    key: "lead",
    label: "Novo lead",
    chipClassName: "bg-[hsl(264_60%_94%)] text-[hsl(264_50%_42%)]",
    dotClassName: "bg-[hsl(264_50%_50%)]",
    progressIndex: 0,
  },
  contact: {
    key: "contact",
    label: "Aguardando",
    chipClassName: "bg-[hsl(28_92%_93%)] text-[hsl(25_70%_34%)]",
    dotClassName: "bg-[hsl(28_70%_48%)]",
    progressIndex: 1,
  },
  evaluation: {
    key: "evaluation",
    label: "Avaliação",
    chipClassName: "bg-[hsl(211_100%_93%)] text-[hsl(211_100%_35%)]",
    dotClassName: "bg-[hsl(211_100%_50%)]",
    progressIndex: 2,
  },
  treatment: {
    key: "treatment",
    label: "Em tratamento",
    chipClassName: "bg-[hsl(142_60%_92%)] text-[hsl(142_55%_28%)]",
    dotClassName: "bg-[hsl(142_55%_40%)]",
    progressIndex: 3,
  },
};

export function getStageMeta(stage: CrmStage): CrmStageMeta {
  return STAGE_META[stage];
}

// Gradientes de avatar (135deg) extraídos do design CRM · WhatsApp.
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,hsl(264 55% 62%),hsl(264 55% 48%))",
  "linear-gradient(135deg,hsl(211 100% 60%),hsl(211 100% 42%))",
  "linear-gradient(135deg,hsl(28 85% 58%),hsl(28 85% 46%))",
  "linear-gradient(135deg,hsl(340 70% 60%),hsl(340 70% 48%))",
  "linear-gradient(135deg,hsl(180 50% 48%),hsl(180 50% 36%))",
  "linear-gradient(135deg,hsl(142 50% 50%),hsl(142 50% 38%))",
  "linear-gradient(135deg,hsl(220 12% 58%),hsl(220 12% 44%))",
];

export function getAvatarGradient(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

function resolveStage(conversation: Conversation): CrmStage {
  const meta = conversation.metadata;
  if (meta && typeof meta === "object" && "stage" in meta) {
    const raw = (meta as Record<string, unknown>).stage;
    if (typeof raw === "string" && raw in STAGE_META) return raw as CrmStage;
  }
  return "lead";
}

function readStringMetadata(metadata: Record<string, unknown> | undefined, keys: string[]) {
  if (!metadata) return undefined;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function formatInitials(name: string) {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function formatDateTime(value?: string | null) {
  if (!value) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Não informado";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatPresenceLabel(conversation: Conversation) {
  const lastMessageAt = conversation.lastMessageAt ? new Date(conversation.lastMessageAt) : null;
  if (lastMessageAt && !Number.isNaN(lastMessageAt.getTime())) {
    const elapsedMinutes = (Date.now() - lastMessageAt.getTime()) / 60000;
    if (elapsedMinutes <= 15) return "Ativo agora";
    return `Atualizado em ${formatDateTime(conversation.lastMessageAt)}`;
  }

  if (conversation.status === "resolved" || conversation.status === "closed") {
    return "Conversa encerrada";
  }

  return "Sem atividade recente";
}

/** Horário curto no padrão WhatsApp: hoje → HH:mm, ontem → "Ontem", antes → dd/MM. */
function formatDisplayTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  if (date.getTime() >= startOfToday.getTime()) {
    return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);
  }

  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 3600 * 1000);
  if (date.getTime() >= startOfYesterday.getTime()) return "Ontem";

  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(date);
}

function formatLabel(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim();
  return normalized || fallback;
}

function formatCampaignReadable(raw: string): string {
  if (!raw) return "";
  const cleaned = raw.trim();
  if (cleaned.toLowerCase() === "eventos_realizados_reativacao") return "Reativação de Eventos";
  if (cleaned.toLowerCase() === "juventus_reativacao_recovery") return "Evento Juventus (Recovery)";
  if (cleaned.toLowerCase() === "boas_vindas_paciente") return "Boas-vindas";
  if (cleaned.toLowerCase() === "avaliacao_google") return "Avaliação Google";
  if (cleaned.toLowerCase() === "lembrete_consulta") return "Lembrete de Consulta";
  if (cleaned.toLowerCase() === "reativacao_inativos") return "Reativação de Inativos";

  if (cleaned.includes("_") || cleaned.includes("-")) {
    return cleaned
      .split(/[_-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }

  return cleaned;
}

export function resolveSourceAndCampaign(
  metadata: Record<string, unknown> | undefined,
  channel: "whatsapp" | "instagram" | "webchat" = "whatsapp",
  messages?: Array<{
    type?: string;
    templateName?: string;
    content?: string;
    direction?: string;
    metadata?: Record<string, unknown>;
  }>,
) {
  const attribution = (metadata?.attribution as any) || undefined;
  const utm = attribution?.utm || {};

  let source =
    utm.source ||
    readStringMetadata(metadata, [
      "source",
      "leadSource",
      "origin",
      "origem",
      "sourceLabel",
      "channel_source",
    ]) ||
    "";

  let campaign =
    utm.campaign ||
    readStringMetadata(metadata, [
      "campaign",
      "campaignName",
      "utm_campaign",
      "campanha",
      "event_name",
      "eventName",
      "evento",
    ]) ||
    "";

  if (
    source.toLowerCase().trim() === "não informado" ||
    source.toLowerCase().trim() === "nao informado"
  ) {
    source = "";
  }
  if (
    campaign.toLowerCase().trim() === "não informado" ||
    campaign.toLowerCase().trim() === "nao informado"
  ) {
    campaign = "";
  }

  let templateName = readStringMetadata(metadata, [
    "template_name",
    "templateName",
    "template_key",
    "templateKey",
    "template",
  ]);

  // Se o metadata não tiver template direto, inspeciona o histórico de mensagens da conversa
  if (!templateName && messages && messages.length > 0) {
    for (const msg of messages) {
      const msgMeta = msg.metadata;
      const msgTemplate =
        msg.templateName ||
        (msgMeta ? (msgMeta.template_name as string) || (msgMeta.templateName as string) : undefined);
      if (msgTemplate && typeof msgTemplate === "string" && msgTemplate.trim()) {
        templateName = msgTemplate.trim();
        break;
      }
      if (msg.type === "template" && msg.content && typeof msg.content === "string") {
        const match = msg.content.match(/\[Modelo:\s*([^\]]+)\]/i);
        if (match && match[1]) {
          templateName = match[1].trim();
          break;
        }
      }
      if (
        msg.direction === "outbound" &&
        msg.content &&
        /juventus|corrida|recovery|workshop|torneio|maratona/i.test(msg.content)
      ) {
        templateName = "juventus_reativacao_recovery";
        break;
      }
    }
  }

  const leadType = readStringMetadata(metadata, ["lead_type", "leadType", "category", "categoria"]);

  const isEventRelated = Boolean(
    (templateName && /evento|juventus|corrida|torneio|recovery|reativacao|maratona|workshop/i.test(templateName)) ||
    (campaign && /evento|juventus|corrida|torneio|maratona|workshop/i.test(campaign)) ||
    (leadType && /evento/i.test(leadType)) ||
    (source && /evento/i.test(source))
  );

  const isTemplateRelated = Boolean(
    templateName ||
    (source && /template/i.test(source)) ||
    (leadType && /template/i.test(leadType))
  );

  if (!source) {
    if (isEventRelated) {
      source = "Template de Evento";
    } else if (isTemplateRelated) {
      source = "Template WhatsApp";
    } else if (channel === "webchat") {
      source = "Site Oficial";
    } else if (channel === "instagram") {
      source = "Instagram Direct";
    }
  } else {
    const s = source.toLowerCase().trim();
    if (s === "template_evento" || s === "template-evento" || s === "evento" || (s === "template" && isEventRelated)) {
      source = "Template de Evento";
    } else if (s === "template" || s === "template_whatsapp" || s === "template-whatsapp") {
      source = "Template WhatsApp";
    } else if (s === "instagram" || s === "ig") {
      source = "Instagram Direct";
    } else if (s === "instagram_ads" || s === "ig_ads") {
      source = "Instagram Ads";
    } else if (s === "webchat" || s === "site") {
      source = "Site Oficial";
    } else if (s === "indicacao" || s === "referral") {
      source = "Indicação";
    } else if (s === "google" || s === "google_ads") {
      source = "Google Ads";
    }
  }

  if (!campaign && templateName) {
    campaign = formatCampaignReadable(templateName);
  } else if (campaign) {
    campaign = formatCampaignReadable(campaign);
  }

  return {
    source: formatLabel(source, "Não informado"),
    campaign: formatLabel(campaign, "Não informado"),
  };
}

export function toCrmConversationViewModel(
  conversation: Conversation,
  messages?: Array<{
    type?: string;
    templateName?: string;
    content?: string;
    direction?: string;
    metadata?: Record<string, unknown>;
  }>,
): CrmConversationViewModel {
  const stage = resolveStage(conversation);
  const metadata = conversation.metadata ?? undefined;
  const channelValue = conversation.channel ?? "whatsapp";
  const { source: sourceLabel, campaign: campaignLabel } = resolveSourceAndCampaign(
    metadata,
    channelValue,
    messages,
  );
  const insurance = readStringMetadata(metadata, ["insurance", "convenio", "healthPlan"]);
  const interest = readStringMetadata(metadata, ["interest", "complaint", "serviceInterest"]);
  const nextAction = readStringMetadata(metadata, ["nextAction", "next_action"]);
  const patientId = conversation.patientId ?? undefined;
  const name = conversation.contactName ?? conversation.patientName ?? conversation.id;
  const phone = conversation.contactPhone || "";

  const derivedNextActionTitle =
    stage === "lead"
      ? "Pendente"
      : stage === "contact"
        ? "Aguardando resposta"
        : stage === "evaluation"
          ? "Confirmar avaliação"
          : "Acompanhar tratamento";

  const derivedNextActionBody =
    nextAction ??
    (stage === "lead"
      ? "Qualificar lead e responder a primeira mensagem."
      : stage === "contact"
        ? "Oferecer horários e conduzir para agendamento."
        : stage === "evaluation"
          ? patientId
            ? "Confirmar a avaliação e preparar o primeiro atendimento."
            : "Vincular paciente e confirmar horário da avaliação."
          : "Acompanhar a evolução e a próxima sessão.");

  // Telefone no WhatsApp usa o próprio número. No Webchat, se capturado (phone_e164 ou lead_phone), exibe formatado.
  const rawWebchatPhone = readStringMetadata(metadata, ["lead_phone", "phone"]) || phone;
  const phoneDigits =
    channelValue === "whatsapp"
      ? onlyDigits(phone)
      : channelValue === "webchat" && rawWebchatPhone && !rawWebchatPhone.startsWith("web:")
        ? onlyDigits(rawWebchatPhone)
        : "";
  const phoneLabel = phoneDigits ? formatBrazilPhone(phoneDigits) : "";

  const lastMsgTime = conversation.lastMessageAt ? new Date(conversation.lastMessageAt).getTime() : 0;
  const hoursSinceLastMessage = lastMsgTime > 0 ? Math.round((Date.now() - lastMsgTime) / 3600000) : 0;
  const isCoolingDown =
    hoursSinceLastMessage >= 24 &&
    conversation.status !== "resolved" &&
    conversation.status !== "closed";

  const snoozedRaw = readStringMetadata(metadata, ["snoozedUntil", "snoozed_until"]);
  const snoozedUntil =
    snoozedRaw && !Number.isNaN(new Date(snoozedRaw).getTime()) ? snoozedRaw : null;

  const instagramHandle =
    channelValue === "instagram"
      ? readStringMetadata(metadata, ["username", "authorUsername", "instagramHandle"]) ||
        (name.startsWith("@") ? name : `@${name.toLowerCase().replace(/\s+/g, ".")}`)
      : undefined;

  const rawTemplateName = readStringMetadata(metadata, [
    "template_name",
    "templateName",
    "template_key",
    "templateKey",
    "template",
  ]);

  const hasTemplateInMessages = Boolean(
    messages &&
      messages.some(
        (m) =>
          m.type === "template" ||
          m.templateName ||
          Boolean(m.metadata && (m.metadata.template_name || m.metadata.templateName)) ||
          (m.direction === "outbound" && m.content && /\[Modelo:\s*[^\]]+\]/i.test(m.content)),
      ),
  );

  const rawLastMessageType =
    (conversation as any).lastMessageType || (conversation as any).last_message_type;
  const isTemplateMessageType =
    rawLastMessageType === "template" ||
    (typeof conversation.lastMessage === "string" && conversation.lastMessage.startsWith("[Modelo:"));

  const isTemplate = Boolean(
    rawTemplateName ||
    hasTemplateInMessages ||
    isTemplateMessageType ||
    sourceLabel.toLowerCase().includes("template") ||
    Boolean(metadata?.campaign_id) ||
    Boolean(metadata?.campaign && /juventus|evento|corrida|recovery|workshop|reativacao|maratona/i.test(String(metadata.campaign))) ||
    Boolean((conversation as any).crm_campaign_id) ||
    Boolean((conversation as any).crm_origin && String((conversation as any).crm_origin).toLowerCase().includes("template")),
  );

  const inboundCount =
    conversation.inboundMessageCount ??
    (conversation as any).inbound_message_count ??
    0;
  const hasInboundInMessages = Boolean(
    messages && messages.some((m) => m.direction === "inbound"),
  );
  const metadataHasResponded = Boolean(
    metadata &&
      (metadata.has_responded === true ||
        metadata.responded === true ||
        metadata.has_inbound_reply === true),
  );

  const hasResponded = Boolean(
    inboundCount > 0 ||
    conversation.lastMessageDirection === "inbound" ||
    (conversation.unreadCount || 0) > 0 ||
    hasInboundInMessages ||
    metadataHasResponded ||
    (stage !== "lead" && stage !== "contact" ? true : false) ||
    (stage === "contact" && (conversation.lastMessageDirection === "inbound" || inboundCount > 0 || hasInboundInMessages)),
  );

  const templateStatus: "not_template" | "responded" | "no_response" = !isTemplate
    ? "not_template"
    : hasResponded
      ? "responded"
      : "no_response";

  return {
    id: conversation.id,
    channel: channelValue,
    temperature: conversation.temperature ?? "morno",
    name,
    initials: formatInitials(name),
    phone,
    phoneDigits,
    phoneLabel,
    patientId,
    avatarUrl: conversation.avatarUrl ?? null,
    avatarGradient: getAvatarGradient(phone || name || conversation.id),
    presenceLabel: formatPresenceLabel(conversation),
    lastMessage: conversation.lastMessage ?? "",
    lastMessageAt: conversation.lastMessageAt ?? null,
    preview: cleanMarkdownLinks((conversation.lastMessage ?? "").trim()),
    previewDirection: conversation.lastMessageDirection ?? null,
    displayTime: formatDisplayTime(conversation.lastMessageAt ?? conversation.createdAt),
    unreadCount: conversation.unreadCount ?? 0,
    awaitingReply: conversation.lastMessageDirection === "inbound",
    assignedTo: conversation.assignedTo ?? undefined,
    snoozedUntil,
    isSnoozeDue: snoozedUntil ? new Date(snoozedUntil).getTime() <= Date.now() : false,
    tags: (conversation.tags ?? []).map((tag) => ({
      id: tag.id,
      name: tag.name,
      color: tag.color ?? "#6b7280",
    })),
    stage: STAGE_META[stage],
    sourceLabel,
    campaignLabel,
    insuranceLabel: formatLabel(insurance, "Não informado"),
    interestLabel: formatLabel(interest, "Não informado"),
    firstContactLabel: formatDateTime(conversation.createdAt),
    ownerLabel: conversation.assignedToName ?? "Não atribuído",
    nextActionTitle: nextAction ? "Próxima ação" : derivedNextActionTitle,
    nextActionBody: derivedNextActionBody,
    leadScore:
      typeof conversation.leadScore === "number"
        ? conversation.leadScore
        : typeof (metadata?.leadScore as number) === "number"
          ? (metadata?.leadScore as number)
          : undefined,
    instagramHandle,
    hoursSinceLastMessage,
    isCoolingDown,
    isTemplate,
    hasResponded,
    templateStatus,
    metadata,
  };
}

export function toCrmQuickReplies(quickReplies: QuickReply[]): CrmQuickReplyViewModel[] {
  // A API retorna a coluna `title`; versões antigas do tipo usavam `name`.
  // Sem o fallback as pílulas saíam vazias no rodapé do chat.
  return quickReplies
    .map((qr) => ({
      id: qr.id,
      label: (qr.title ?? qr.name ?? "").trim(),
      content: qr.content,
    }))
    .filter((item) => item.label.length > 0)
    .slice(0, 4)
    .map((item, index) => ({ ...item, prominent: index === 0 }));
}
