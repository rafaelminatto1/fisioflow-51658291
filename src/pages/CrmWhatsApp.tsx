import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarPlus,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  Clock3,
  Copy,
  Edit3,
  Flame,
  Globe,
  ListTodo,
  MessageCircle,
  MessageCirclePlus,
  MessageSquarePlus,
  Mic,
  MoreVertical,
  PanelRight,
  Paperclip,
  Phone,
  Pin,
  Reply,
  Search,
  Send,
  Settings,
  Smile,
  Sparkles,
  StickyNote,
  Trash2,
  UserPlus,
  Zap,
  Calendar,
  RotateCw,
} from "lucide-react";
import { Instagram } from "@/components/icons/InstagramIcon";
import { toast } from "sonner";
import { PageLayout, PageContainer } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TaskQuickCreateModal } from "@/components/tarefas/v2/TaskQuickCreateModal";
import { QuickBookingCard } from "@/components/whatsapp/QuickBookingCard";
import {
  addTags,
  deleteConversation,
  deleteMessage,
  fetchCrmSettings,
  fetchQuickReplies,
  fetchTags,
  findOrCreateConversation,
  markConversationRead,
  uploadAttachment,
  markConversationUnread,
  muteConversation,
  pinConversation,
  removeTag,
  resolveContact,
  sendTypingIndicator,
  updateConversation,
  updateMessage,
  type FunnelStage,
  type Message,
  fetchConversation,
  type QuickReply,
  type Tag,
} from "@/services/whatsapp-api";
import { useQueryClient } from "@tanstack/react-query";
import { saveCachedMessages } from "@/features/whatsapp/whatsappInboxCache";
import { useWhatsAppConversation, useWhatsAppInbox } from "@/hooks/useWhatsApp";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import {
  CRM_PIPELINE_ORDER,
  getStageMeta,
  toCrmConversationViewModel,
  toCrmQuickReplies,
  type CrmQuickReplyViewModel,
  type CrmStage,
  type CrmStageMeta,
} from "@/features/whatsapp/crmWhatsAppAdapter";
import {
  applyInboxFilters,
  EMPTY_INBOX_FILTERS,
  resolveSnoozeTarget,
  sortInboxCards,
  type InboxFilters,
  type SnoozeOption,
} from "@/features/whatsapp/inboxFilters";
import { InboxFiltersPopover } from "@/components/whatsapp/InboxFiltersPopover";
import { InboxNotificationsPopover } from "@/components/whatsapp/InboxNotificationsPopover";
import { InboxSyncBar } from "@/components/whatsapp/InboxSyncBar";
import {
  resolveMessageDisplayText,
  renderFormattedMessageText,
  parseInstagramAttachment,
  type InstagramAttachmentData,
} from "@/features/whatsapp/messageDisplay";
import { InstagramCollabCard } from "@/components/whatsapp/InstagramCollabCard";
import { InstagramCollabModal } from "@/components/whatsapp/InstagramCollabModal";
import {
  summarizeConversation,
  suggestReply,
  suggestNextAction,
} from "@/services/whatsapp-api";
import { CrmPatient360Panel } from "@/components/crm/CrmPatient360Panel";
import { cn } from "@/lib/utils";
import {
  isWhatsAppWindowOpen,
  getWhatsAppWindowStatus,
  type WhatsAppWindowStatus,
  REENGAGEMENT_TEMPLATE_NAME,
  REENGAGEMENT_TEMPLATE_LANGUAGE,
  REENGAGEMENT_TEMPLATE_TEXT,
} from "@/lib/whatsappWindow";
import {
  onlyDigits,
  looksLikePhone,
  canonicalBrazilPhone,
  formatBrazilPhone,
  extractPhoneAndText,
} from "@/lib/phone";
import { WhatsAppWindowWarningDialog } from "@/components/whatsapp/WhatsAppWindowWarningDialog";

type PipelineFilter = "all" | "lead" | "contact" | "evaluation" | "treatment";
type PlatformFilter = "all" | "whatsapp" | "instagram" | "webchat";

const PIPELINE_DEFAULT_LABELS: Record<PipelineFilter, string> = {
  all: "Todos",
  lead: "Novos leads",
  contact: "Aguardando",
  evaluation: "Avaliação",
  treatment: "Em tratamento",
};

const PLATFORM_FILTERS: Array<{ key: PlatformFilter; label: string }> = [
  { key: "all", label: "Todas" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "instagram", label: "Instagram" },
  { key: "webchat", label: "Site" },
];

const PROGRESS_DEFAULT_LABELS = [
  "Lead",
  "Contato",
  "Avaliação",
  "Tratamento",
  "Alta",
];
const PROGRESS_STAGE_KEYS = [
  "lead",
  "contact",
  "evaluation",
  "treatment",
  "alta",
] as const;

// Resolve rótulo + estilo de um estágio a partir da config do funil (organizations.settings.crm_whatsapp.funnel).
// Sem override → usa as classes Tailwind padrão do STAGE_META.
type StageView = {
  label: string;
  chipClassName?: string;
  dotClassName?: string;
  chipStyle?: CSSProperties;
  dotStyle?: CSSProperties;
};

function resolveStageView(
  meta: CrmStageMeta,
  funnelMap: Map<string, FunnelStage>,
): StageView {
  const override = funnelMap.get(meta.key);
  if (override?.color) {
    return {
      label: override.label || meta.label,
      chipStyle: {
        backgroundColor: `hsl(${override.color} / 0.16)`,
        color: `hsl(${override.color})`,
      },
      dotStyle: { backgroundColor: `hsl(${override.color})` },
    };
  }
  return {
    label: override?.label || meta.label,
    chipClassName: meta.chipClassName,
    dotClassName: meta.dotClassName,
  };
}

function StageChip({
  view,
  uppercase,
  className,
}: {
  view: StageView;
  uppercase?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full",
        view.chipClassName,
        className,
      )}
      style={view.chipStyle}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", view.dotClassName)}
        style={view.dotStyle}
      />
      {uppercase ? view.label.toUpperCase() : view.label}
    </span>
  );
}

const QUICK_REPLY_FALLBACKS: Array<{ label: string; content: string }> = [
  {
    label: "🔑 Enviar Chave PIX",
    content:
      "Chave PIX da Clínica (CNPJ): 51.658.291/0001-00 — Activity Fisioterapia. Após efetuar o pagamento, por favor envie o comprovante por aqui para darmos baixa na sua ficha de sessões!",
  },
  {
    label: "📝 Ficha de Triagem / Inscrição",
    content:
      "Olá! Para agilizar seu atendimento e personalizarmos seu plano (Recovery ou Reabilitação), por favor preencha sua ficha rápida de triagem: https://moocafisio.com.br/inscricao",
  },
  {
    label: "📅 Confirmação de Horário",
    content:
      "Olá! Lembrando da sua sessão na Activity Fisioterapia. Por favor responda 1 para CONFIRMAR ou 2 caso precise REAGENDAR.",
  },
  {
    label: "Horários disponíveis",
    content:
      "Tenho horários disponíveis esta semana pela manhã e à tarde. Prefere qual período?",
  },
  {
    label: "Endereço Mooca",
    content:
      "Estamos na Mooca, São Paulo. Se quiser, eu já te envio o endereço completo e a localização.",
  },
  {
    label: "Tabela de valores",
    content:
      "Posso te passar os valores das sessões avulsas e dos pacotes de 10 sessões de Reabilitação ou Recovery.",
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Bipe curto via WebAudio — evita carregar um asset de áudio só para isso. */
function playNewMessageSound() {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.24);
    oscillator.onended = () => void ctx.close();
  } catch {
    // Autoplay bloqueado ou WebAudio indisponível: silencia sem quebrar o inbox.
  }
}

function getMessageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (isRecord(content)) {
    if (typeof content.text === "string") return content.text;
    if (typeof content.body === "string") return content.body;
  }
  return "";
}

function getMessageMediaUrl(message: Message): string | null {
  if (typeof message.mediaUrl === "string" && message.mediaUrl.trim())
    return message.mediaUrl;
  if (
    isRecord(message.metadata) &&
    typeof message.metadata.mediaUrl === "string" &&
    message.metadata.mediaUrl.trim()
  ) {
    return message.metadata.mediaUrl;
  }
  if (isRecord(message.content)) {
    if (typeof message.content.url === "string" && message.content.url.trim())
      return message.content.url;
    if (typeof message.content.link === "string" && message.content.link.trim())
      return message.content.link;
  }
  return null;
}

function getMessageTimeLabel(timestamp?: string) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getMessageDateLabel(timestamp?: string) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const today = getDayKey(now);
  const yesterday = getDayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
  );
  const key = getDayKey(date);
  if (key === today) return "Hoje";
  if (key === yesterday) return "Ontem";
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function buildQuotedMessageText(message: Message) {
  const text = getMessageText(message.content).trim();
  const time = getMessageTimeLabel(message.timestamp);
  return [
    time ? `Mensagem ${time}:` : "Mensagem:",
    text ? `"${text}"` : "[mensagem sem texto]",
  ].join("\n");
}

const ContactAvatar = memo(function ContactAvatar({
  name,
  avatarUrl,
  avatarGradient,
  initials,
  className,
  fallbackClassName,
}: {
  name: string;
  avatarUrl?: string | null;
  avatarGradient: string;
  initials: string;
  className?: string;
  fallbackClassName?: string;
}) {
  return (
    <Avatar className={className}>
      {avatarUrl ? (
        <AvatarImage src={avatarUrl} alt={name} className="object-cover" />
      ) : null}
      <AvatarFallback
        className={cn("text-white", fallbackClassName)}
        style={{ backgroundImage: avatarGradient }}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
});

function buildQuickReplies(
  allQuickReplies: QuickReply[],
): CrmQuickReplyViewModel[] {
  const mapped = toCrmQuickReplies(allQuickReplies);
  if (mapped.length === 4) return mapped;

  const existingLabels = new Set(
    mapped.map((item) => item.label.toLowerCase()),
  );
  const fallbacks = QUICK_REPLY_FALLBACKS.filter(
    (item) => !existingLabels.has(item.label.toLowerCase()),
  ).map((item, index) => ({
    id: `fallback-${index}`,
    label: item.label,
    content: item.content,
    prominent: mapped.length === 0 && index === 0,
  }));

  return [...mapped, ...fallbacks].slice(0, 4);
}

const CHANNEL_META: Record<
  "whatsapp" | "instagram" | "webchat",
  { icon: typeof MessageCircle; className: string; label: string }
> = {
  whatsapp: {
    icon: MessageCircle,
    className: "bg-[hsl(142_70%_42%)]",
    label: "WhatsApp",
  },
  instagram: {
    icon: Camera,
    className: "bg-gradient-to-br from-[hsl(330_75%_55%)] to-[hsl(28_85%_55%)]",
    label: "Instagram",
  },
  webchat: {
    icon: Globe,
    className: "bg-[hsl(211_100%_50%)]",
    label: "Chat do site",
  },
};

const ChannelBadge = memo(function ChannelBadge({
  channel,
}: {
  channel: "whatsapp" | "instagram" | "webchat";
}) {
  const meta = CHANNEL_META[channel] ?? CHANNEL_META.whatsapp;
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-card",
        meta.className,
      )}
      title={meta.label}
      aria-label={meta.label}
    >
      <Icon className="h-2.5 w-2.5 text-white" />
    </span>
  );
});

type CrmConversationViewModel = ReturnType<typeof toCrmConversationViewModel>;

/** "Hoje 15:30" / "Amanhã 09:00" / "24/07 09:00" para o chip de lembrete. */
function formatSnoozeLabel(value: string) {
  const date = new Date(value);
  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday.getTime() + 24 * 3600 * 1000);
  const startOfDayAfter = new Date(startOfToday.getTime() + 48 * 3600 * 1000);

  if (date < startOfTomorrow) return `HOJE ${time}`;
  if (date < startOfDayAfter) return `AMANHÃ ${time}`;
  return `${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(date)} ${time}`;
}

function formatMessageTime(timestamp?: string | number | Date | null): string {
  if (!timestamp) return "";
  try {
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "";
  }
}

const ConversationCard = memo(function ConversationCard({
  item,
  isSelected,
  isNew,
  funnelMap,
  onSelect,
  onHover,
  onContextMenu,
  registerRef,
}: {
  item: CrmConversationViewModel;
  isSelected: boolean;
  isNew?: boolean;
  funnelMap: Map<string, FunnelStage>;
  onSelect: (id: string) => void;
  onHover?: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
  registerRef?: (id: string, node: HTMLButtonElement | null) => void;
}) {
  const isPinned = isRecord(item.metadata) && item.metadata.pinned === true;
  const isMuted =
    isRecord(item.metadata) && typeof item.metadata.mutedUntil === "string";

  return (
    <button
      type="button"
      ref={(node) => registerRef?.(item.id, node)}
      onClick={() => onSelect(item.id)}
      onMouseEnter={() => onHover?.(item.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(e, item.id);
      }}
      className={cn(
        "relative flex w-full gap-3 border-b border-border/60 px-3.5 py-3 text-left transition-colors hover:bg-muted/40",
        isSelected && "bg-primary/[0.07]",
        isNew && "animate-pulse bg-green-500/5",
      )}
    >
      {isSelected && (
        <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" />
      )}
      <div className="relative shrink-0">
        <ContactAvatar
          name={item.name}
          avatarUrl={item.channel !== "webchat" ? item.avatarUrl : null}
          avatarGradient={item.avatarGradient}
          initials={item.initials}
          className="h-[42px] w-[42px]"
          fallbackClassName="text-sm font-extrabold"
        />
        <ChannelBadge channel={item.channel} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-bold">{item.name}</span>
          {isPinned && (
            <Pin
              className="h-3 w-3 shrink-0 text-muted-foreground"
              aria-label="Fixada"
            />
          )}
          {isMuted && (
            <BellOff
              className="h-3 w-3 shrink-0 text-muted-foreground"
              aria-label="Silenciada"
            />
          )}
          {item.temperature === "quente" && (
            <Flame
              className="h-3 w-3 shrink-0 text-orange-500"
              aria-label="Lead quente"
            />
          )}
          <span className="ml-auto shrink-0 text-[10px] font-semibold text-muted-foreground">
            {item.displayTime}
          </span>
        </div>
        <div
          className={cn(
            "mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground",
            item.unreadCount > 0 && "font-semibold text-foreground",
          )}
        >
          {item.previewDirection === "outbound" && (
            <CheckCheck className="h-[13px] w-[13px] shrink-0 text-sky-500" />
          )}
          <span className="truncate">{item.preview}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <StageChip
            view={resolveStageView(item.stage, funnelMap)}
            uppercase
            className="px-2 py-0.5 text-[9px] font-extrabold tracking-[0.03em]"
          />
          {item.channel === "webchat" && (
            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-extrabold text-blue-600 dark:text-blue-400 border border-blue-500/20">
              🌐 Site / Webchat
            </span>
          )}
          {item.snoozedUntil && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-extrabold border",
                item.isSnoozeDue
                  ? "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "border-border bg-muted text-muted-foreground",
              )}
              title={`Lembrete: ${new Date(item.snoozedUntil).toLocaleString("pt-BR")}`}
            >
              <Clock3 className="h-2.5 w-2.5" />
              {item.isSnoozeDue
                ? "LEMBRETE VENCIDO"
                : formatSnoozeLabel(item.snoozedUntil)}
            </span>
          )}
          {item.tags.slice(0, 2).map((tag) => (
            <span
              key={tag.id}
              className="rounded-full px-2 py-0.5 text-[9px] font-extrabold"
              style={{ backgroundColor: `${tag.color}22`, color: tag.color }}
            >
              {tag.name}
            </span>
          ))}
          {item.tags.length > 2 && (
            <span className="text-[9px] font-bold text-muted-foreground">
              +{item.tags.length - 2}
            </span>
          )}
        </div>
      </div>
      {item.unreadCount > 0 && (
        <div className="self-center flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 dark:bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
          {item.unreadCount}
        </div>
      )}
    </button>
  );
});

/**
 * Recibo estilo WhatsApp: ✓ enviada, ✓✓ entregue, ✓✓ azul lida, ⚠ falhou.
 * Antes exibia sempre ✓✓ azul, o que dava falsa sensação de leitura.
 */
function DeliveryReceipt({ status }: { status?: Message["status"] | "pending" }) {
  if (status === "failed") {
    return (
      <span
        className="text-[9px] font-bold text-destructive"
        title="Falha no envio"
      >
        ⚠ falhou
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span title="Enviando..." aria-label="Enviando...">
        <Clock3 className="h-[12px] w-[12px] text-muted-foreground animate-pulse" />
      </span>
    );
  }
  if (status === "read") {
    return (
      <CheckCheck
        className="h-[13px] w-[13px] text-sky-500"
        aria-label="Lida"
      />
    );
  }
  if (status === "delivered") {
    return (
      <CheckCheck
        className="h-[13px] w-[13px] text-muted-foreground"
        aria-label="Entregue"
      />
    );
  }
  if (status === "deleted") return null;
  return (
    <Check
      className="h-[13px] w-[13px] text-muted-foreground"
      aria-label="Enviada"
    />
  );
}

function MessageBubble({
  message,
  isOutbound,
  isTemplate,
  isImage,
  mediaUrl,
  text,
  timeLabel,
  isReplying,
  searchHit,
  currentSearchHit,
  channel,
  contactName,
  onContextMenu,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  onAcceptCollab,
  onDeclineCollab,
  onReplyCollab,
  onOpenCollabModal,
}: {
  message: Message;
  isOutbound: boolean;
  isTemplate: boolean;
  isImage: boolean;
  mediaUrl: string | null;
  text: string;
  timeLabel: string;
  isReplying: boolean;
  searchHit?: boolean;
  currentSearchHit?: boolean;
  channel?: string;
  contactName?: string;
  onContextMenu: (e: React.MouseEvent) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  onAcceptCollab?: () => void;
  onDeclineCollab?: () => void;
  onReplyCollab?: (draft: string) => void;
  onOpenCollabModal?: (data: InstagramAttachmentData) => void;
}) {
  const isVideo = message.type === "video" || message.mediaType === "video";
  const isAudio = message.type === "audio" || message.mediaType === "audio";
  const isFile = message.type === "file" || message.mediaType === "file";

  const igAttachment = useMemo(
    () => parseInstagramAttachment(message, channel, contactName),
    [message, channel, contactName],
  );

  if (igAttachment) {
    return (
      <div
        onContextMenu={onContextMenu}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        className={cn(
          "relative my-1 max-w-[85%] sm:max-w-[360px]",
          isOutbound ? "ml-auto" : "mr-auto",
          isReplying && "ring-2 ring-primary/35 rounded-xl",
        )}
      >
        <InstagramCollabCard
          data={igAttachment}
          isOutbound={isOutbound}
          onAccept={onAcceptCollab}
          onDecline={onDeclineCollab}
          onReply={onReplyCollab}
          onOpenModal={() => onOpenCollabModal?.(igAttachment)}
        />
        <div
          className={cn(
            "mt-1 flex items-center justify-end gap-1 text-[9px] text-muted-foreground",
            isOutbound && "text-[hsl(142_40%_38%)]",
          )}
        >
          {timeLabel}
          {isOutbound && <DeliveryReceipt status={message.status} />}
        </div>
      </div>
    );
  }

  return (
    <div
      onContextMenu={onContextMenu}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      className={cn(
        // break-words/pre-wrap: links longos sem espaço não podem estourar a
        // largura do chat (gerava scroll horizontal na conversa).
        "relative max-w-[88%] sm:max-w-[80%] md:max-w-[72%] lg:max-w-[65%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-[13px] leading-[1.45] shadow-[0_1px_1px_rgba(0,0,0,0.06)]",
        isOutbound
          ? isTemplate
            ? "ml-auto rounded-tr-[3px] border border-[hsl(142_50%_75%)] bg-white"
            : "ml-auto rounded-tr-[3px] bg-[hsl(142_65%_88%)]"
          : "rounded-tl-[3px] bg-white",
        isReplying && "ring-2 ring-primary/35",
        searchHit && "ring-2 ring-amber-400/60",
        currentSearchHit && "ring-2 ring-amber-500",
      )}
    >
      {isTemplate && (
        <div className="mb-1 flex items-center gap-1 text-[9px] font-extrabold tracking-[0.04em] text-[hsl(142_55%_32%)]">
          <Zap className="h-[11px] w-[11px]" />
          RESPOSTA RÁPIDA
          {message.templateName ? ` · ${message.templateName}` : ""}
        </div>
      )}
      {message.editedAt && (
        <div className="mb-1 text-[9px] font-semibold text-muted-foreground/70">
          editada
        </div>
      )}
      {isImage && mediaUrl ? (
        <div className="space-y-2">
          <img
            src={mediaUrl}
            alt={text || "Imagem recebida"}
            className="max-h-[280px] w-full rounded-lg object-cover"
            loading="lazy"
          />
          {text ? <div>{renderFormattedMessageText(text)}</div> : null}
        </div>
      ) : isImage ? (
        <div className="space-y-2">
          <div className="rounded-lg border border-dashed border-border/70 bg-muted/35 px-3 py-6 text-center text-xs font-semibold text-muted-foreground">
            Imagem recebida
          </div>
          {text ? <div>{renderFormattedMessageText(text)}</div> : null}
        </div>
      ) : isVideo && mediaUrl ? (
        <div className="space-y-2">
          <video
            src={mediaUrl}
            controls
            preload="metadata"
            className="max-h-[280px] w-full rounded-lg"
          />
          {text ? <div>{renderFormattedMessageText(text)}</div> : null}
        </div>
      ) : isAudio && mediaUrl ? (
        <div className="space-y-2">
          <audio
            src={mediaUrl}
            controls
            preload="metadata"
            className="w-full"
          />
          {text ? <div>{renderFormattedMessageText(text)}</div> : null}
        </div>
      ) : isFile && mediaUrl ? (
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/35 px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/60"
        >
          <Paperclip className="h-[13px] w-[13px]" />
          {text || "Abrir arquivo"}
        </a>
      ) : (
        <div>
          {renderFormattedMessageText(
            resolveMessageDisplayText(message.type, text),
          )}
        </div>
      )}
      <div
        className={cn(
          "mt-1 flex items-center justify-end gap-1 text-[9px] text-muted-foreground",
          isOutbound && "text-[hsl(142_40%_38%)]",
        )}
      >
        {timeLabel}
        {isOutbound && <DeliveryReceipt status={message.status} />}
      </div>
    </div>
  );
}

const MemoMessageBubble = memo(MessageBubble);

export default function CrmWhatsApp({ embedded = false }: { embedded?: boolean } = {}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [pipelineFilter, setPipelineFilter] = useState<PipelineFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Deep-link: /crm-whatsapp?conversation=<id> (link de volta das tarefas)
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const deepLinked = searchParams.get("conversation");
    if (deepLinked) {
      setSelectedId(deepLinked);
      searchParams.delete("conversation");
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [composer, setComposer] = useState("");
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [funnel, setFunnel] = useState<FunnelStage[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [aiBusy, setAiBusy] = useState<
    null | "summary" | "suggest" | "nextaction"
  >(null);
  const [aiNextAction, setAiNextAction] = useState<string | null>(null);
  const [savingStage, setSavingStage] = useState(false);
  const [replyMessage, setReplyMessage] = useState<Message | null>(null);
  const [igModalOpen, setIgModalOpen] = useState(false);
  const [igModalData, setIgModalData] =
    useState<InstagramAttachmentData | null>(null);
  const [showQuickBooking, setShowQuickBooking] = useState(false);
  const [showContactSidebar, setShowContactSidebar] = useState(false);
  const [mobileContactSheetOpen, setMobileContactSheetOpen] = useState(false);

  const handleToggleContactInfo = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setMobileContactSheetOpen((prev) => !prev);
    } else {
      setShowContactSidebar((prev) => !prev);
    }
  }, []);
  const [dismissedCoolingBanners, setDismissedCoolingBanners] = useState<
    Set<string>
  >(new Set());
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskInitialData, setTaskInitialData] = useState<{
    titulo: string;
    descricao: string;
    linked_entity_type?: string;
    linked_entity_id?: string;
  } | null>(null);
  const [messageMenu, setMessageMenu] = useState<{
    message: Message;
    x: number;
    y: number;
  } | null>(null);
  const [conversationMenu, setConversationMenu] = useState<{
    conversationId: string;
    x: number;
    y: number;
  } | null>(null);
  const [inboxFilters, setInboxFilters] =
    useState<InboxFilters>(EMPTY_INBOX_FILTERS);
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem("crm:newMessageSound") !== "off",
  );
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [messageMatchIndex, setMessageMatchIndex] = useState(0);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [newConversationQuery, setNewConversationQuery] = useState("");
  const [startingConversation, setStartingConversation] = useState(false);
  const [windowWarningOpen, setWindowWarningOpen] = useState(false);
  const [windowStatus, setWindowStatus] = useState<WhatsAppWindowStatus | null>(null);
  const skipWindowWarningForSession = useRef(
    typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem("crm:skipWhatsAppWindowWarning") === "true",
  );
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [conversationIdToDelete, setConversationIdToDelete] = useState<string | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  const {
    isRecording: isAudioRecording,
    startRecording: startAudioRecording,
    stopRecording: stopAudioRecording,
  } = useAudioRecorder();
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composerRef = useRef<HTMLInputElement>(null);
  const conversationRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const registerMessageRef = useCallback(
    (id: string, node: HTMLDivElement | null) => {
      messageRefs.current[id] = node;
    },
    [],
  );
  const lastTypingSentAt = useRef(0);

  const {
    conversations,
    loading,
    refetch,
    newMessageIds,
    clearUnreadBadge,
    syncStatus,
    syncNow,
  } = useWhatsAppInbox({
    search: search || undefined,
    limit: 100,
  });
  const {
    conversation,
    messages,
    loading: loadingConversation,
    sendMessage,
    addNote,
    updateStatus,
    updateConversation: patchConversation,
    refetch: refetchConversation,
  } = useWhatsAppConversation(selectedId);

  const queryClient = useQueryClient();
  const prefetchConversation = useCallback(
    (id: string) => {
      if (!id) return;
      queryClient.prefetchQuery({
        queryKey: ["whatsapp", "conversation", id],
        queryFn: async () => {
          const res = await fetchConversation(id, {
            includeMessages: true,
            messageLimit: 100,
          });
          if (res?.messages && id) {
            saveCachedMessages(id, res.messages).catch(() => {});
          }
          return res;
        },
        staleTime: 60_000,
      });
    },
    [queryClient],
  );

  useEffect(() => {
    if (loadingConversation) return;
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [selectedId, loadingConversation, messages.length]);

  useEffect(() => {
    fetchTags()
      .then(setAvailableTags)
      .catch(() => {});
    fetchQuickReplies()
      .then(setQuickReplies)
      .catch(() => {});
    fetchCrmSettings()
      .then((cfg) => {
        setFunnel(cfg.funnel);
      })
      .catch(() => {});
  }, []);

  const funnelMap = useMemo(
    () => new Map(funnel.map((stage) => [stage.key, stage])),
    [funnel],
  );

  const pipelineLabels = useMemo<Record<PipelineFilter, string>>(
    () => ({
      all: PIPELINE_DEFAULT_LABELS.all,
      lead: funnelMap.get("lead")?.label || PIPELINE_DEFAULT_LABELS.lead,
      contact:
        funnelMap.get("contact")?.label || PIPELINE_DEFAULT_LABELS.contact,
      evaluation:
        funnelMap.get("evaluation")?.label ||
        PIPELINE_DEFAULT_LABELS.evaluation,
      treatment:
        funnelMap.get("treatment")?.label || PIPELINE_DEFAULT_LABELS.treatment,
    }),
    [funnelMap],
  );

  const progressLabels = useMemo(
    () =>
      PROGRESS_STAGE_KEYS.map(
        (key, index) =>
          funnelMap.get(key)?.label || PROGRESS_DEFAULT_LABELS[index],
      ),
    [funnelMap],
  );

  const conversationCards = useMemo(
    () => conversations.map(toCrmConversationViewModel),
    [conversations],
  );

  // Busca estilo WhatsApp na "Nova conversa": casa contatos existentes por nome
  // ou número (canônico BR, tolera 55 e o 9º dígito) para evitar duplicar conversa.
  const newConvParsed = useMemo(
    () => extractPhoneAndText(newConversationQuery),
    [newConversationQuery],
  );
  const newConvQueryDigits = newConvParsed.phone;
  const newConvIsPhone = looksLikePhone(newConversationQuery);
  const newConvCanon = newConvIsPhone
    ? canonicalBrazilPhone(newConvQueryDigits)
    : "";
  const newConversationMatches = useMemo(() => {
    const term = newConversationQuery.trim().toLowerCase();
    if (!term) return conversationCards;
    return conversationCards.filter((card) => {
      const nameMatch = card.name?.toLowerCase().includes(term);
      const phoneDigits = onlyDigits(card.phone || "");
      const phoneMatch =
        phoneDigits.length > 0 &&
        (newConvIsPhone
          ? canonicalBrazilPhone(phoneDigits) === newConvCanon ||
            phoneDigits.includes(newConvQueryDigits)
          : false);
      return nameMatch || phoneMatch;
    });
  }, [
    conversationCards,
    newConversationQuery,
    newConvIsPhone,
    newConvCanon,
    newConvQueryDigits,
  ]);
  const newConvHasExactMatch =
    newConvIsPhone &&
    newConversationMatches.some(
      (card) =>
        canonicalBrazilPhone(onlyDigits(card.phone || "")) === newConvCanon,
    );

  const filteredConversations = useMemo(() => {
    let list =
      pipelineFilter === "all"
        ? conversationCards
        : conversationCards.filter((item) => item.stage.key === pipelineFilter);

    if (platformFilter !== "all") {
      list = list.filter((item) => item.channel === platformFilter);
    }

    if (search.trim()) {
      const term = search.trim().toLowerCase();
      list = list.filter((item) => {
        // Busca por nome, telefone ou preview da última mensagem
        const nameMatch = item.name?.toLowerCase().includes(term);
        const phoneMatch = item.phone?.toLowerCase().includes(term);
        const previewMatch = item.preview?.toLowerCase().includes(term);
        return nameMatch || phoneMatch || previewMatch;
      });
    }

    return sortInboxCards(applyInboxFilters(list, inboxFilters));
  }, [conversationCards, pipelineFilter, platformFilter, search, inboxFilters]);

  // Opções dos filtros derivadas das conversas carregadas.
  const assigneeOptions = useMemo(() => {
    const byId = new Map<string, string>();
    conversationCards.forEach((card) => {
      if (card.assignedTo) byId.set(card.assignedTo, card.ownerLabel);
    });
    return [...byId.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [conversationCards]);

  const unreadCards = useMemo(
    () => conversationCards.filter((card) => card.unreadCount > 0).slice(0, 20),
    [conversationCards],
  );

  const unreadCardsCount = useMemo(
    () => conversationCards.filter((card) => card.unreadCount > 0).length,
    [conversationCards],
  );

  const awaitingReplyCount = useMemo(
    () => conversationCards.filter((card) => card.awaitingReply).length,
    [conversationCards],
  );
  const selectedCard = useMemo(
    () =>
      filteredConversations.find((item) => item.id === selectedId) ??
      conversationCards.find((item) => item.id === selectedId) ??
      null,
    [conversationCards, filteredConversations, selectedId],
  );

  useEffect(() => {
    if (!selectedId && filteredConversations.length > 0) {
      setSelectedId(filteredConversations[0].id);
    }
  }, [filteredConversations, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    // Some o badge na hora (WhatsApp Web-like); o backend confirma em seguida.
    clearUnreadBadge(selectedId);
    markConversationRead(selectedId).catch(() => {});
  }, [selectedId, clearUnreadBadge]);

  // Pré-carrega em segundo plano as 3 primeiras conversas para clique instantâneo (0ms)
  useEffect(() => {
    if (filteredConversations.length > 0) {
      filteredConversations.slice(0, 3).forEach((item) => {
        prefetchConversation(item.id);
      });
    }
  }, [filteredConversations, prefetchConversation]);

  const pipelineCounts = useMemo(() => {
    return {
      all: conversationCards.length,
      lead: conversationCards.filter((item) => item.stage.key === "lead")
        .length,
      contact: conversationCards.filter((item) => item.stage.key === "contact")
        .length,
      evaluation: conversationCards.filter(
        (item) => item.stage.key === "evaluation",
      ).length,
      treatment: conversationCards.filter(
        (item) => item.stage.key === "treatment",
      ).length,
    } satisfies Record<PipelineFilter, number>;
  }, [conversationCards]);

  const platformCounts = useMemo(() => {
    const cardsInSelectedPipeline =
      pipelineFilter === "all"
        ? conversationCards
        : conversationCards.filter((item) => item.stage.key === pipelineFilter);

    return {
      all: cardsInSelectedPipeline.length,
      whatsapp: cardsInSelectedPipeline.filter(
        (item) => item.channel === "whatsapp",
      ).length,
      instagram: cardsInSelectedPipeline.filter(
        (item) => item.channel === "instagram",
      ).length,
      webchat: cardsInSelectedPipeline.filter(
        (item) => item.channel === "webchat",
      ).length,
    } satisfies Record<PlatformFilter, number>;
  }, [conversationCards, pipelineFilter]);

  const handleDirectSend = async (textToSend: string) => {
    if (!textToSend.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage(textToSend.trim());
      await Promise.all([refetch(), refetchConversation()]);
    } catch (err) {
      toast.error("Não foi possível enviar a mensagem no Direct.", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setSending(false);
    }
  };

  const executeSendMessage = async (
    textToSend: string,
    options?: {
      type?: string;
      templateName?: string;
      templateLanguage?: string;
    },
  ) => {
    if (!selectedId || sending) return;
    setSending(true);
    try {
      await sendMessage(textToSend, options);
      setComposer("");
      setReplyMessage(null);
      await Promise.all([refetch(), refetchConversation()]);
    } catch (error) {
      const isTemplate = options?.type === "template";
      toast.error(
        isTemplate
          ? "Não foi possível enviar o modelo da Meta."
          : "Não foi possível enviar a mensagem.",
        {
          description:
            error instanceof Error
              ? error.message
              : "Verifique a conexão ou tente novamente.",
        },
      );
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (bypassWarning = false) => {
    if (!selectedId || !composer.trim() || sending) return;

    const channel = selectedConversationVm?.channel ?? "whatsapp";
    const status = getWhatsAppWindowStatus(messages);

    if (
      channel === "whatsapp" &&
      !status.isOpen &&
      !bypassWarning &&
      !skipWindowWarningForSession.current
    ) {
      setWindowStatus(status);
      setWindowWarningOpen(true);
      return;
    }

    await executeSendMessage(composer.trim());
  };

  const handleConfirmSendFreeText = async (rememberSession: boolean) => {
    if (rememberSession) {
      skipWindowWarningForSession.current = true;
      try {
        sessionStorage.setItem("crm:skipWhatsAppWindowWarning", "true");
      } catch {
        /* ignore */
      }
    }
    setWindowWarningOpen(false);
    await executeSendMessage(composer.trim());
  };

  const handleConfirmSendTemplate = async (rememberSession: boolean) => {
    if (rememberSession) {
      skipWindowWarningForSession.current = true;
      try {
        sessionStorage.setItem("crm:skipWhatsAppWindowWarning", "true");
      } catch {
        /* ignore */
      }
    }
    setWindowWarningOpen(false);
    await executeSendMessage(REENGAGEMENT_TEMPLATE_TEXT, {
      type: "template",
      templateName: REENGAGEMENT_TEMPLATE_NAME,
      templateLanguage: REENGAGEMENT_TEMPLATE_LANGUAGE,
    });
  };

  const handleAttachClick = () => {
    if (sending) return;
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // permite re-selecionar o mesmo arquivo
    if (!file || !selectedId || sending) return;

    const channel = selectedConversationVm?.channel ?? "whatsapp";
    if (channel === "whatsapp" && !isWhatsAppWindowOpen(messages)) {
      const cleanPhone = selectedConversationVm?.phone?.replace(/\D/g, "");
      toast.error("Janela de 24h fechada", {
        description:
          "A Meta não permite envio de anexos fora da janela de 24h ou para novos contatos sem modelo aprovado.",
        action: cleanPhone
          ? {
              label: "Abrir WhatsApp Web",
              onClick: () => {
                window.open(
                  `https://wa.me/${cleanPhone}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              },
            }
          : undefined,
      });
      return;
    }

    setSending(true);
    try {
      const uploaded = await uploadAttachment(file);
      await sendMessage(composer.trim() || "", {
        type: uploaded.type,
        attachmentUrl: uploaded.url,
      });
      setComposer("");
      setReplyMessage(null);
      await Promise.all([refetch(), refetchConversation()]);
    } catch (error) {
      toast.error("Não foi possível enviar a mídia.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleStartAudioRecording = async () => {
    if (sending || isAudioRecording) return;
    try {
      await startAudioRecording();
      setRecordingSeconds(0);
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      toast.error("Permissão de microfone negada", {
        description:
          "Permita o acesso ao microfone no navegador para gravar áudio.",
      });
    }
  };

  const handleStopAndSendAudio = async () => {
    if (!isAudioRecording || !selectedId) return;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    const channel = selectedConversationVm?.channel ?? "whatsapp";
    if (channel === "whatsapp" && !isWhatsAppWindowOpen(messages)) {
      const cleanPhone = selectedConversationVm?.phone?.replace(/\D/g, "");
      toast.error("Janela de 24h fechada", {
        description:
          "A Meta não permite envio de áudios fora da janela de 24h ou para novos contatos.",
        action: cleanPhone
          ? {
              label: "Abrir WhatsApp Web",
              onClick: () => {
                window.open(
                  `https://wa.me/${cleanPhone}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              },
            }
          : undefined,
      });
      try {
        await stopAudioRecording();
      } catch {
        /* ignore */
      }
      return;
    }

    setUploadingAudio(true);
    setSending(true);
    try {
      const audioBlob = await stopAudioRecording();
      if (!audioBlob || audioBlob.size === 0) return;
      const file = new File([audioBlob], `audio_${Date.now()}.webm`, {
        type: "audio/webm",
      });
      const uploaded = await uploadAttachment(file);
      await sendMessage("", {
        type: "audio",
        attachmentUrl: uploaded.url,
      });
      await Promise.all([refetch(), refetchConversation()]);
      toast.success("Áudio enviado com sucesso.");
    } catch (error) {
      toast.error("Não foi possível enviar o áudio.", {
        description:
          error instanceof Error ? error.message : "Tente novamente.",
      });
    } finally {
      setUploadingAudio(false);
      setSending(false);
    }
  };

  const handleCancelAudioRecording = async () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    try {
      await stopAudioRecording();
    } catch {
      /* ignore */
    }
    setRecordingSeconds(0);
    toast.info("Gravação de áudio cancelada.");
  };

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    };
  }, []);

  const handleAddNote = async () => {
    if (!noteDraft.trim()) return;
    await addNote(noteDraft.trim());
    setNoteDraft("");
    setNoteOpen(false);
    await Promise.all([refetch(), refetchConversation()]);
  };

  // Abre uma conversa existente (sem duplicar) a partir da busca.
  const handleOpenExistingConversation = (conversationId: string) => {
    setSelectedId(conversationId);
    setNewConversationOpen(false);
    setNewConversationQuery("");
  };

  const handleStartNewConversation = async (rawInput?: string) => {
    const parsed = extractPhoneAndText(rawInput ?? newConversationQuery);
    const phone = parsed.phone;
    if (phone.length < 10 || startingConversation) return;
    setStartingConversation(true);
    try {
      // resolveContact normaliza p/ E.164 no backend: se já existir contato/conversa
      // para este número, findOrCreateConversation retorna a conversa existente.
      const contact = await resolveContact({ phone });
      const conversation = await findOrCreateConversation(contact.id);
      setNewConversationOpen(false);
      setNewConversationQuery("");
      setSelectedId(conversation.id);
      if (parsed.text) {
        setComposer(parsed.text);
      }
      await refetch();
      toast.success("Conversa iniciada.");
    } catch (error) {
      toast.error("Não foi possível iniciar a conversa.", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setStartingConversation(false);
    }
  };

  const handleStageChange = async (stage: CrmStage) => {
    if (!conversation || savingStage) return;
    setSavingStage(true);
    try {
      await patchConversation({
        metadata: {
          ...(isRecord(conversation.metadata) ? conversation.metadata : {}),
          stage,
        },
      });
      await Promise.all([refetch(), refetchConversation()]);
    } finally {
      setSavingStage(false);
    }
  };

  const handleStatusAction = async (
    status: "pending" | "resolved" | "closed",
  ) => {
    await updateStatus(status);
    await Promise.all([refetch(), refetchConversation()]);
  };

  const handleArchiveConversation = async (conversationId: string) => {
    await markConversationRead(conversationId);
    toast.success("Conversa arquivada.");
    setConversationMenu(null);
    await Promise.all([
      refetch(),
      selectedId === conversationId ? refetchConversation() : Promise.resolve(),
    ]);
  };

  const handleQuickReply = (quickReply: CrmQuickReplyViewModel) => {
    setComposer((prev) =>
      prev.trim() ? `${prev}\n\n${quickReply.content}` : quickReply.content,
    );
  };

  useEffect(() => {
    // Nova conversa selecionada → limpa a sugestão de próxima ação da anterior.
    setAiNextAction(null);
  }, [selectedId]);

  const handleSummarize = async () => {
    if (!selectedId || aiBusy) return;
    setAiBusy("summary");
    try {
      const { text } = await summarizeConversation(selectedId);
      toast(text || "Sem resumo disponível.", { duration: 14000 });
    } catch {
      toast.error("Falha ao resumir a conversa");
    } finally {
      setAiBusy(null);
    }
  };

  const handleSuggestNextAction = async () => {
    if (!selectedId || aiBusy) return;
    setAiBusy("nextaction");
    try {
      const { text } = await suggestNextAction(selectedId);
      if (text) {
        setAiNextAction(text);
        toast.success("Próxima ação sugerida pela IA");
      } else {
        toast.error("A IA não retornou uma sugestão");
      }
    } catch {
      toast.error("Falha ao sugerir a próxima ação");
    } finally {
      setAiBusy(null);
    }
  };

  const handleSuggestReply = async () => {
    if (!selectedId || aiBusy) return;
    setAiBusy("suggest");
    try {
      const { text } = await suggestReply(selectedId);
      if (text) {
        setComposer(text);
        toast.success("Sugestão preenchida — revise antes de enviar");
      } else {
        toast.error("A IA não retornou uma sugestão");
      }
    } catch {
      toast.error("Falha ao sugerir resposta");
    } finally {
      setAiBusy(null);
    }
  };

  const closeMessageMenu = () => {
    setMessageMenu(null);
  };

  const openMessageMenu = (message: Message, x: number, y: number) => {
    setMessageMenu({ message, x, y });
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (message: Message, event: React.PointerEvent) => {
    clearLongPress();
    const x = event.clientX;
    const y = event.clientY;
    longPressTimerRef.current = setTimeout(() => {
      openMessageMenu(message, x, y);
    }, 500);
  };

  const handlePointerUp = () => {
    clearLongPress();
  };

  const handlePointerCancel = () => {
    clearLongPress();
  };

  const handleCopyMessage = async (message: Message) => {
    const text = getMessageText(message.content).trim();
    if (!text) {
      toast.error("Essa mensagem não possui texto para copiar.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Mensagem copiada.");
    } catch {
      toast.error("Não foi possível copiar a mensagem.");
    }
  };

  const handleReplyToMessage = (message: Message) => {
    setReplyMessage(message);
  };

  const handleOpenNoteFromMessage = (message: Message) => {
    setNoteDraft(buildQuotedMessageText(message));
    setNoteOpen(true);
  };

  const handleOpenTaskFromMessage = (message: Message) => {
    const text = getMessageText(message.content).trim();
    const contactName = selectedConversationVm?.name || "contato";
    setTaskInitialData({
      titulo: `Retornar ${contactName}`,
      descricao:
        buildQuotedMessageText(message) + (text ? "\n\nPróximo passo:\n" : ""),
      linked_entity_type: selectedId ? "conversation" : undefined,
      linked_entity_id: selectedId ?? undefined,
    });
    setTaskModalOpen(true);
  };

  const handleOpenTaskFromConversation = () => {
    const contactName = selectedConversationVm?.name || "contato";
    setTaskInitialData({
      titulo: `Follow-up — ${contactName}`,
      descricao: "",
      linked_entity_type: selectedId ? "conversation" : undefined,
      linked_entity_id: selectedId ?? undefined,
    });
    setTaskModalOpen(true);
  };

  const handleAddTag = async (tagId: string) => {
    if (!conversation) return;
    await addTags(conversation.id, [tagId]);
    await Promise.all([refetch(), refetchConversation()]);
  };

  const handleRemoveTag = async (tagId: string) => {
    if (!conversation) return;
    await removeTag(conversation.id, tagId);
    await Promise.all([refetch(), refetchConversation()]);
  };

  // ─── Conversation context menu handlers ───
  const handlePinConversation = async (conversationId: string) => {
    const conv = conversationCards.find((c) => c.id === conversationId);
    const isPinned = isRecord(conv?.metadata) && conv!.metadata.pinned === true;
    await pinConversation(conversationId, !isPinned);
    toast.success(isPinned ? "Conversa desafixada" : "Conversa fixada");
    setConversationMenu(null);
    await refetch();
  };

  const handleMuteConversation = async (conversationId: string) => {
    const conv = conversationCards.find((c) => c.id === conversationId);
    const mutedUntil =
      isRecord(conv?.metadata) && typeof conv!.metadata.mutedUntil === "string"
        ? conv!.metadata.mutedUntil
        : null;
    if (mutedUntil) {
      await muteConversation(conversationId, null);
      toast.success("Notificações reativadas");
    } else {
      const until = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
      await muteConversation(conversationId, until);
      toast.success("Silenciado por 8 horas");
    }
    setConversationMenu(null);
    await refetch();
  };

  const handleMarkUnread = async (conversationId: string) => {
    await markConversationUnread(conversationId);
    toast.success("Marcada como não lida");
    setConversationMenu(null);
    await refetch();
  };

  // Busca dentro da conversa: ids das mensagens que casam com o termo.
  const messageMatches = useMemo(() => {
    const term = messageSearch.trim().toLowerCase();
    if (!term) return [] as string[];
    return messages
      .filter((message) =>
        getMessageText(message.content).toLowerCase().includes(term),
      )
      .map((message) => message.id);
  }, [messages, messageSearch]);

  const goToMatch = useCallback(
    (delta: number) => {
      if (messageMatches.length === 0) return;
      const nextIndex =
        (messageMatchIndex + delta + messageMatches.length) %
        messageMatches.length;
      setMessageMatchIndex(nextIndex);
      messageRefs.current[messageMatches[nextIndex]]?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    },
    [messageMatches, messageMatchIndex],
  );

  const closeMessageSearch = useCallback(() => {
    setMessageSearchOpen(false);
    setMessageSearch("");
    setMessageMatchIndex(0);
  }, []);

  // Ao digitar, salta para a primeira ocorrência.
  useEffect(() => {
    if (messageMatches.length === 0) return;
    messageRefs.current[messageMatches[0]]?.scrollIntoView({
      block: "center",
      behavior: "smooth",
    });
    // Só quando o conjunto de matches muda (novo termo), não a cada navegação.
  }, [messageMatches]);

  // Fecha a busca ao trocar de conversa.
  useEffect(() => {
    closeMessageSearch();
  }, [selectedId, closeMessageSearch]);

  // Identidade estável: o ConversationCard é memo, um inline callback o
  // re-renderizaria a cada digitação na busca.
  const registerConversationRef = useCallback(
    (id: string, node: HTMLButtonElement | null) => {
      conversationRefs.current[id] = node;
    },
    [],
  );

  const handleToggleSound = (enabled: boolean) => {
    setSoundEnabled(enabled);
    localStorage.setItem("crm:newMessageSound", enabled ? "on" : "off");
    if (enabled) playNewMessageSound();
  };

  // Lembrete de follow-up: guarda o instante no metadata da conversa. O card
  // volta ao topo da lista quando o horário vence (sortInboxCards).
  const handleSnoozeConversation = async (
    conversationId: string,
    option: SnoozeOption,
  ) => {
    const conv = conversationCards.find((c) => c.id === conversationId);
    const target = resolveSnoozeTarget(option);
    setConversationMenu(null);
    try {
      await updateConversation(conversationId, {
        metadata: {
          ...(isRecord(conv?.metadata) ? conv!.metadata : {}),
          snoozedUntil: target,
        },
      });
      toast.success(
        target
          ? `Lembrete criado para ${new Intl.DateTimeFormat("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(target))}`
          : "Lembrete removido",
      );
      await refetch();
    } catch (error) {
      toast.error("Não foi possível criar o lembrete.", {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  // Ligação: abre o discador e registra a tentativa na timeline da conversa.
  const handleCallContact = async () => {
    const phone = selectedConversationVm?.phoneDigits;
    if (!phone) return;
    window.open(`tel:+${phone}`, "_self");
    try {
      await addNote(
        `📞 Ligação iniciada para ${selectedConversationVm?.phoneLabel ?? phone}`,
      );
      await refetchConversation();
    } catch {
      // A ligação é o que importa; falha ao registrar a nota não bloqueia.
    }
  };

  const requestDeleteConversation = (conversationId: string) => {
    setConversationIdToDelete(conversationId);
    setConversationMenu(null);
  };

  const executeDeleteConversation = async () => {
    if (!conversationIdToDelete || isDeletingItem) return;
    setIsDeletingItem(true);
    try {
      await deleteConversation(conversationIdToDelete);
      toast.success("Conversa excluída");
      if (selectedId === conversationIdToDelete) setSelectedId(null);
      await refetch();
    } catch {
      toast.error("Não foi possível excluir a conversa");
    } finally {
      setIsDeletingItem(false);
      setConversationIdToDelete(null);
    }
  };

  const handleCopyContactInfo = async (conversationId: string) => {
    const conv = conversationCards.find((c) => c.id === conversationId);
    if (!conv) return;
    const info = [conv.name, conv.phone].filter(Boolean).join(" · ");
    try {
      await navigator.clipboard.writeText(info);
      toast.success("Contato copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
    setConversationMenu(null);
  };

  // ─── Message edit/delete handlers ───
  const handleEditMessage = (message: Message) => {
    setEditingMessage(message);
    setEditDraft(getMessageText(message.content));
    setMessageMenu(null);
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !editDraft.trim()) return;
    try {
      await updateMessage(editingMessage.conversationId, editingMessage.id, {
        content: editDraft.trim(),
      });
      toast.success("Mensagem editada");
    } catch {
      toast.error("Erro ao editar mensagem");
    }
    setEditingMessage(null);
    setEditDraft("");
    await Promise.all([refetch(), refetchConversation()]);
  };

  const requestDeleteMessage = (message: Message) => {
    setMessageToDelete(message);
    setMessageMenu(null);
  };

  const executeDeleteMessage = async () => {
    if (!messageToDelete || isDeletingItem) return;
    setIsDeletingItem(true);
    try {
      await deleteMessage(messageToDelete.conversationId, messageToDelete.id);
      toast.success("Mensagem excluída");
      await Promise.all([refetch(), refetchConversation()]);
    } catch {
      toast.error("Erro ao excluir mensagem");
    } finally {
      setIsDeletingItem(false);
      setMessageToDelete(null);
    }
  };

  const quickReplyItems = useMemo(
    () => buildQuickReplies(quickReplies),
    [quickReplies],
  );
  const selectedConversationVm =
    selectedCard ??
    (conversation ? toCrmConversationViewModel(conversation) : null);

  // "Digitando…" no WhatsApp do contato. A Meta mantém o indicador por ~25s,
  // então basta reavisar a cada 10s enquanto o atendente escreve.
  const notifyTyping = useCallback(() => {
    if (!selectedId) return;
    if (selectedConversationVm?.channel !== "whatsapp") return;
    const now = Date.now();
    if (now - lastTypingSentAt.current < 10_000) return;
    lastTypingSentAt.current = now;
    sendTypingIndicator(selectedId).catch(() => {});
  }, [selectedId, selectedConversationVm?.channel]);

  const availableTagOptions = useMemo(() => {
    const currentTagIds = new Set(
      conversation?.tags.map((tag) => tag.id) ?? [],
    );
    return availableTags.filter((tag) => !currentTagIds.has(tag.id));
  }, [availableTags, conversation?.tags]);

  useEffect(() => {
    if (!messageMenu) return;
    const handleGlobalPointer = () => closeMessageMenu();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMessageMenu();
    };
    window.addEventListener("pointerdown", handleGlobalPointer);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("pointerdown", handleGlobalPointer);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [messageMenu]);

  useEffect(() => {
    if (!conversationMenu) return;
    const handleGlobalPointer = () => setConversationMenu(null);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConversationMenu(null);
    };
    window.addEventListener("pointerdown", handleGlobalPointer);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("pointerdown", handleGlobalPointer);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [conversationMenu]);

  useEffect(() => () => clearLongPress(), []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!selectedId) return;
      // Ctrl+E – archive (mark as read)
      if (e.ctrlKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        void handleArchiveConversation(selectedId);
      }
      // Ctrl+Shift+M – mute/unmute for 8h
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        void handleMuteConversation(selectedId);
      }
      // Ctrl+Backspace – delete conversation
      if (e.ctrlKey && e.key === "Backspace") {
        e.preventDefault();
        requestDeleteConversation(selectedId);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedId]);

  // Navegação da lista pelo teclado (↑/↓ percorre, Enter foca o compositor).
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return (
        el.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)
      );
    };

    const handler = (event: KeyboardEvent) => {
      if (
        event.key !== "ArrowDown" &&
        event.key !== "ArrowUp" &&
        event.key !== "Enter"
      )
        return;
      if (isTypingTarget(event.target)) return;
      if (filteredConversations.length === 0) return;

      if (event.key === "Enter") {
        event.preventDefault();
        composerRef.current?.focus();
        return;
      }

      event.preventDefault();
      const currentIndex = filteredConversations.findIndex(
        (item) => item.id === selectedId,
      );
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex =
        currentIndex === -1
          ? 0
          : Math.min(
              filteredConversations.length - 1,
              Math.max(0, currentIndex + delta),
            );
      setSelectedId(filteredConversations[nextIndex].id);
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [filteredConversations, selectedId]);

  // Som de nova mensagem (desligável pelo sino).
  useEffect(() => {
    const handler = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (!data || data.type !== "whatsapp_new_message") return;
      if (!soundEnabled) return;
      if (data.message?.direction === "outbound") return;
      playNewMessageSound();
    };
    window.addEventListener("websocket_message", handler);
    return () => window.removeEventListener("websocket_message", handler);
  }, [soundEnabled]);

  // Mantém o card selecionado visível ao navegar pelo teclado.
  useEffect(() => {
    if (!selectedId) return;
    conversationRefs.current[selectedId]?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const contactDetailsContent = selectedConversationVm ? (
    <>
      <div className="border-b border-border bg-card px-4 pb-4 pt-5 text-center">
        <ContactAvatar
          name={selectedConversationVm.name}
          avatarUrl={
            selectedConversationVm.channel !== "webchat"
              ? selectedConversationVm.avatarUrl
              : null
          }
          avatarGradient={selectedConversationVm.avatarGradient}
          initials={selectedConversationVm.initials}
          className="mx-auto mb-3 h-16 w-16"
          fallbackClassName="text-[22px] font-extrabold"
        />
        <div className="text-base font-extrabold">
          {selectedConversationVm.name}
        </div>
        <div className="mt-0.5 text-xs font-semibold text-muted-foreground">
          {selectedConversationVm.phoneLabel}
        </div>
        <div className="mt-3 flex justify-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              navigate(
                selectedConversationVm.patientId
                  ? `/patients/${selectedConversationVm.patientId}`
                  : `/patients/new?name=${encodeURIComponent(selectedConversationVm.name)}&phone=${encodeURIComponent(selectedConversationVm.phoneDigits)}`,
              )
            }
            className="h-auto flex-col gap-1 rounded-xl px-3 py-2 text-[10px] font-bold"
          >
            <UserPlus className="h-[18px] w-[18px]" />
            {selectedConversationVm.patientId
              ? "Ver paciente"
              : "Criar paciente"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            title={
              selectedConversationVm.patientId
                ? "Agendar para este paciente"
                : "Criar o paciente para poder agendar"
            }
            onClick={() =>
              selectedConversationVm.patientId
                ? navigate(
                    `/schedule?patientId=${selectedConversationVm.patientId}`,
                  )
                : navigate(
                    `/patients/new?name=${encodeURIComponent(selectedConversationVm.name)}&phone=${encodeURIComponent(selectedConversationVm.phoneDigits)}&next=schedule`,
                  )
            }
            className="h-auto flex-col gap-1 rounded-xl px-3 py-2 text-[10px] font-bold"
          >
            <CalendarPlus className="h-[18px] w-[18px]" />
            Agendar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setNoteDraft("");
              setNoteOpen(true);
            }}
            className="h-auto flex-col gap-1 rounded-xl px-3 py-2 text-[10px] font-bold"
          >
            <StickyNote className="h-[18px] w-[18px]" />
            Nota
          </Button>
        </div>
      </div>

      <div className="space-y-0">
        <section className="border-b border-border px-4 py-4">
          <h4 className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            Estágio no funil
          </h4>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-[10px] border border-border bg-card px-3 py-2.5 text-left"
              >
                <span className="flex items-center gap-2">
                  <StageChip
                    view={resolveStageView(
                      selectedConversationVm.stage,
                      funnelMap,
                    )}
                    className="px-2.5 py-1 text-[11px] font-extrabold"
                  />
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {CRM_PIPELINE_ORDER.map((stage) => {
                const meta = getStageMeta(stage);
                return (
                  <DropdownMenuItem
                    key={stage}
                    onClick={() => void handleStageChange(stage)}
                  >
                    <StageChip
                      view={resolveStageView(meta, funnelMap)}
                      className="gap-2 px-2 py-1 text-[11px] font-bold"
                    />
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="mt-3 flex gap-1">
            {progressLabels.map((label, index) => (
              <div
                key={`${label}-${index}`}
                className={cn(
                  "h-[5px] flex-1 rounded-full bg-secondary",
                  index <= selectedConversationVm.stage.progressIndex &&
                    "bg-primary",
                )}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[9px] font-bold text-muted-foreground">
            {progressLabels.map((label, index) => (
              <span
                key={`${label}-${index}`}
                className={cn(
                  index === selectedConversationVm.stage.progressIndex &&
                    "text-primary",
                )}
              >
                {label}
              </span>
            ))}
          </div>
          {savingStage ? (
            <div className="mt-2 text-[11px] text-muted-foreground">
              Salvando estágio...
            </div>
          ) : null}
        </section>

        <section className="border-b border-border px-4 py-4">
          <CrmPatient360Panel
            patientId={selectedConversationVm?.patientId ?? undefined}
            patientName={selectedConversationVm?.name}
            patientPhone={(selectedConversationVm as any)?.phoneDigits ?? (selectedConversationVm as any)?.phone}
            onInsertMessage={(text) => {
              setComposer((prev) => (prev ? `${prev}\n\n${text}` : text));
            }}
          />
        </section>

        <section className="border-b border-border px-4 py-4">
          <h4 className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            Detalhes do lead
          </h4>
          {selectedConversationVm.channel === "instagram" && (
            <div className="mb-3.5 overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Instagram className="h-4 w-4 text-primary" />
                  <span>Perfil do Instagram</span>
                </div>
                <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                  Direct
                </span>
              </div>
              <div className="text-xs space-y-1.5">
                <div className="flex items-center justify-between font-medium border-b border-border/40 pb-1">
                  <span className="text-muted-foreground">Handle IG:</span>
                  <span className="font-bold text-foreground">
                    {selectedConversationVm.instagramHandle || "@instagram_user"}
                  </span>
                </div>
                <div className="flex items-center justify-between font-medium border-b border-border/40 pb-1">
                  <span className="text-muted-foreground">Interações:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    1 Collab · 2 Stories
                  </span>
                </div>
                <a
                  href={`https://instagram.com/${(selectedConversationVm.instagramHandle || "").replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex items-center justify-center gap-1 rounded-xl bg-primary px-2.5 py-1.5 text-[11px] font-bold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  Ver Perfil no Instagram
                </a>
              </div>
            </div>
          )}
          <div className="space-y-2 text-xs">
            {typeof selectedConversationVm.leadScore === "number" ? (
              <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                <span className="font-semibold text-muted-foreground">
                  Lead score
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-extrabold",
                    selectedConversationVm.leadScore >= 70
                      ? "bg-[hsl(142_60%_92%)] text-[hsl(142_55%_28%)]"
                      : selectedConversationVm.leadScore >= 40
                        ? "bg-[hsl(38_92%_92%)] text-[hsl(30_80%_35%)]"
                        : "bg-secondary text-muted-foreground",
                  )}
                >
                  <Flame className="h-[11px] w-[11px]" />
                  {selectedConversationVm.leadScore}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-b border-border/50 py-1.5">
              <span className="font-semibold text-muted-foreground">Origem</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[hsl(142_60%_92%)] px-2 py-0.5 font-bold text-[hsl(142_55%_28%)]">
                <Camera className="h-[11px] w-[11px]" />
                {selectedConversationVm.sourceLabel}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/50 py-1.5">
              <span className="font-semibold text-muted-foreground">
                Campanha
              </span>
              <span className="font-bold">
                {selectedConversationVm.campaignLabel}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/50 py-1.5">
              <span className="font-semibold text-muted-foreground">
                Convênio
              </span>
              <span className="font-bold">
                {selectedConversationVm.insuranceLabel}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/50 py-1.5">
              <span className="font-semibold text-muted-foreground">
                Interesse
              </span>
              <span className="font-bold">
                {selectedConversationVm.interestLabel}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/50 py-1.5">
              <span className="font-semibold text-muted-foreground">
                Primeiro contato
              </span>
              <span className="font-bold">
                {selectedConversationVm.firstContactLabel}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="font-semibold text-muted-foreground">
                Responsável
              </span>
              <span className="font-bold">{selectedConversationVm.ownerLabel}</span>
            </div>
          </div>
        </section>

        <section className="border-b border-border px-4 py-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
              Próxima ação
            </h4>
            <button
              type="button"
              onClick={() => void handleSuggestNextAction()}
              disabled={aiBusy !== null}
              className="inline-flex items-center gap-1 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-2 py-0.5 text-[10px] font-bold text-[hsl(211_80%_40%)] hover:bg-[hsl(211_100%_94%)] disabled:opacity-60"
            >
              <Sparkles className="h-3 w-3" />
              {aiBusy === "nextaction" ? "Gerando…" : "Sugerir (IA)"}
            </button>
          </div>
          <div className="rounded-[10px] border border-[hsl(28_80%_85%)] bg-[hsl(28_92%_95%)] px-3 py-3">
            <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.05em] text-[hsl(25_70%_38%)]">
              <Clock3 className="h-3 w-3" />
              {aiNextAction
                ? "Próxima ação (IA)"
                : selectedConversationVm.nextActionTitle}
            </div>
            <div className="mt-1 text-xs font-bold text-[hsl(25_60%_25%)]">
              {aiNextAction ?? selectedConversationVm.nextActionBody}
            </div>
          </div>
        </section>

        <section className="px-4 py-4">
          <h4 className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            Etiquetas
          </h4>
          <div className="flex flex-wrap gap-2">
            {(conversation?.tags ?? []).map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => void handleRemoveTag(tag.id)}
                className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                #{tag.name}
              </button>
            ))}
            {availableTagOptions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold text-primary"
                  >
                    + adicionar
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {availableTagOptions.map((tag) => (
                    <DropdownMenuItem
                      key={tag.id}
                      onClick={() => void handleAddTag(tag.id)}
                    >
                      {tag.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </section>
      </div>
    </>
  ) : (
    <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
      Contexto CRM disponível ao selecionar uma conversa.
    </div>
  );

  const innerContent = (
    <div className="flex h-full min-h-0 flex-col bg-background w-full">
          <div className="z-10 border-b border-border bg-background shrink-0">
            <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 md:px-6 py-2.5 sm:py-3.5">
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <h1 className="flex items-center gap-2 sm:gap-3 text-lg sm:text-xl font-extrabold tracking-tight">
                  CRM
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 dark:bg-emerald-500/10 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="hidden xs:inline">WhatsApp</span> conectado
                  </span>
                </h1>
              </div>

              {/* Pipeline filters em telas maiores (desktop) */}
              <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto no-scrollbar mx-2 min-w-0">
                {(Object.keys(pipelineLabels) as PipelineFilter[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPipelineFilter(key)}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200",
                        pipelineFilter === key
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <span>{pipelineLabels[key]}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums transition-colors",
                          pipelineFilter === key
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted-foreground/10 text-muted-foreground",
                        )}
                      >
                        {pipelineCounts[key]}
                      </span>
                    </button>
                  ),
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setNewConversationOpen(true)}
                  className="h-8 sm:h-9 rounded-xl bg-primary px-2.5 sm:px-3.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 shadow-xs"
                >
                  <MessageSquarePlus className="h-4 w-4 sm:mr-1.5" />
                  <span className="hidden sm:inline">Nova conversa</span>
                </Button>
                <div className="h-4 w-px bg-border/60 mx-0.5 sm:mx-1 hidden xs:block"></div>
                <InboxFiltersPopover
                  filters={inboxFilters}
                  onChange={setInboxFilters}
                  assignees={assigneeOptions}
                  tags={availableTags}
                />
                <InboxNotificationsPopover
                  unread={unreadCards}
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  onSelectConversation={setSelectedId}
                />
                <button
                  type="button"
                  onClick={() => navigate("/crm-whatsapp/configuracoes")}
                  aria-label="Configurações do CRM·WhatsApp"
                  className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Settings className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                </button>
              </div>
            </div>

            {/* Sub-bar horizontal: Pipeline em mobile/tablet + Filtros de Plataforma */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-border/60 px-3 sm:px-4 md:px-6 py-2 bg-muted/10">
              {/* Pipeline filters em telas abaixo de lg */}
              <div className="flex lg:hidden items-center gap-1 shrink-0 border-r border-border/60 pr-2 mr-1">
                {(Object.keys(pipelineLabels) as PipelineFilter[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPipelineFilter(key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                      pipelineFilter === key
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span>{pipelineLabels[key]}</span>
                    <span className="text-[10px] font-bold tabular-nums opacity-80">
                      {pipelineCounts[key]}
                    </span>
                  </button>
                ))}
              </div>

              <span className="shrink-0 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Plataforma
              </span>
              {PLATFORM_FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPlatformFilter(key)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors",
                    platformFilter === key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      platformFilter === key
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {platformCounts[key]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 flex-1 overflow-hidden bg-muted/20">
            {/* Lista de conversas: largura total em mobile quando sem conversa selecionada; coluna fixa a partir de md */}
            <aside
              className={cn(
                "flex min-h-0 flex-col border-r border-border/50 bg-background shrink-0",
                "w-full md:w-[280px] lg:w-[320px] xl:w-[340px]",
                selectedId ? "hidden md:flex" : "flex",
              )}
            >
              <div className="p-3 pb-2 space-y-2.5">
                <div className="flex items-center gap-2.5 rounded-xl bg-muted/80 px-3.5 py-2 transition-colors focus-within:bg-muted focus-within:ring-2 focus-within:ring-primary/20">
                  <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Input
                    id="crm-search-input"
                    name="crmSearchInput"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar conversa ou paciente..."
                    className="h-auto border-0 bg-transparent p-0 text-[13px] shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/70"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="text-muted-foreground hover:text-foreground text-xs p-0.5 rounded-full"
                      aria-label="Limpar busca"
                    >
                      ✕
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => syncNow()}
                    disabled={syncStatus.isSyncing}
                    className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors disabled:opacity-50"
                    title={syncStatus.isSyncing ? "Sincronizando mensagens..." : "Sincronizar mensagens agora"}
                    aria-label="Sincronizar mensagens"
                  >
                    <RotateCw
                      className={cn(
                        "h-3.5 w-3.5",
                        syncStatus.isSyncing && "animate-spin text-emerald-600 dark:text-emerald-400",
                      )}
                    />
                  </button>
                </div>

                {/* Filtros rápidos estilo WhatsApp Web */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInboxFilters((prev) => ({
                        ...prev,
                        unreadOnly: false,
                        awaitingReplyHours: null,
                      }));
                    }}
                    className={cn(
                      "inline-flex shrink-0 items-center justify-center rounded-full px-3 py-1 text-xs font-semibold transition-all",
                      !inboxFilters.unreadOnly && inboxFilters.awaitingReplyHours === null
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold border border-emerald-300/60 dark:border-emerald-700/60 shadow-xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
                    )}
                  >
                    Tudo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const willBeUnread = !inboxFilters.unreadOnly;
                      setInboxFilters((prev) => ({
                        ...prev,
                        unreadOnly: willBeUnread,
                        awaitingReplyHours: null,
                      }));
                      if (willBeUnread) {
                        if (platformFilter !== "all") setPlatformFilter("all");
                        if (pipelineFilter !== "all") setPipelineFilter("all");
                      }
                    }}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all",
                      inboxFilters.unreadOnly
                        ? "bg-emerald-600 text-white font-bold shadow-sm dark:bg-emerald-500"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
                    )}
                  >
                    <span>Não lidas</span>
                    {unreadCardsCount > 0 && (
                      <span
                        className={cn(
                          "flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tabular-nums",
                          inboxFilters.unreadOnly
                            ? "bg-white text-emerald-700"
                            : "bg-emerald-600 text-white dark:bg-emerald-500"
                        )}
                      >
                        {unreadCardsCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInboxFilters((prev) => ({
                        ...prev,
                        unreadOnly: false,
                        awaitingReplyHours: prev.awaitingReplyHours === null ? 0 : null,
                      }));
                    }}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all",
                      inboxFilters.awaitingReplyHours !== null
                        ? "bg-emerald-600 text-white font-bold shadow-sm dark:bg-emerald-500"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
                    )}
                  >
                    <span>Aguardando</span>
                    {awaitingReplyCount > 0 && (
                      <span
                        className={cn(
                          "flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tabular-nums",
                          inboxFilters.awaitingReplyHours !== null
                            ? "bg-white text-emerald-700"
                            : "bg-muted-foreground/20 text-muted-foreground"
                        )}
                      >
                        {awaitingReplyCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>
              <InboxSyncBar
                isSyncing={syncStatus.isSyncing}
                progress={syncStatus.progress}
                statusText={syncStatus.statusText}
                newCount={syncStatus.newCount}
                isOffline={syncStatus.isOffline}
                onRetry={syncNow}
              />
              <div className="min-h-0 flex-1 overflow-y-auto">
                {filteredConversations.map((item) => (
                  <ConversationCard
                    key={item.id}
                    item={item}
                    isSelected={selectedId === item.id}
                    isNew={newMessageIds.has(item.id)}
                    funnelMap={funnelMap}
                    registerRef={registerConversationRef}
                    onSelect={setSelectedId}
                    onHover={prefetchConversation}
                    onContextMenu={(e, id) => {
                      // Ancora o menu no próprio card (não no cursor): evita que
                      // ele "voe" para o meio da tela em telas com escala/zoom.
                      const rect = e.currentTarget.getBoundingClientRect();
                      setConversationMenu({
                        conversationId: id,
                        x: rect.left + 12,
                        y: rect.bottom - 8,
                      });
                    }}
                  />
                ))}
                {loading && filteredConversations.length === 0 && (
                  <div className="divide-y divide-border/30">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="flex items-center gap-3 px-3.5 py-3 animate-pulse">
                        <div className="h-[42px] w-[42px] rounded-full bg-muted/80 shrink-0" />
                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="flex items-center justify-between">
                            <div className="h-3.5 w-28 rounded bg-muted/80" />
                            <div className="h-2.5 w-10 rounded bg-muted/40" />
                          </div>
                          <div className="h-3 w-40 rounded bg-muted/60" />
                          <div className="flex gap-1.5 pt-0.5">
                            <div className="h-3.5 w-12 rounded-full bg-muted/40" />
                            <div className="h-3.5 w-16 rounded-full bg-muted/30" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!loading && filteredConversations.length === 0 && (
                  <div className="p-6 text-center text-sm text-muted-foreground">
                    {inboxFilters.unreadOnly ? (
                      <div className="space-y-3">
                        <p className="font-semibold text-foreground">Nenhuma conversa com mensagem não lida.</p>
                        <p className="text-xs text-muted-foreground">Todas as conversas estão em dia!</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setInboxFilters((prev) => ({ ...prev, unreadOnly: false }))}
                          className="h-8 rounded-lg text-xs"
                        >
                          Ver todas as conversas
                        </Button>
                      </div>
                    ) : (
                      "Nenhuma conversa encontrada."
                    )}
                  </div>
                )}
              </div>
            </aside>

            {/* Seção Central: Mensagens do chat (largura total em mobile quando conversa selecionada; flex-1 em md+) */}
            <section
              className={cn(
                "flex min-h-0 min-w-0 flex-1 flex-col bg-background",
                !selectedId ? "hidden md:flex" : "flex",
              )}
            >
              {selectedConversationVm ? (
                <>
                  <div className="flex items-center gap-2 sm:gap-3 border-b border-border bg-card px-3 sm:px-4 py-2.5 sm:py-3">
                    {/* Botão Voltar (visível apenas em mobile quando há conversa ativa) */}
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Voltar para a lista de conversas"
                      className="flex md:hidden h-8 w-8 -ml-1 mr-0.5 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 transition-colors"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    <div
                      onClick={handleToggleContactInfo}
                      role="button"
                      tabIndex={0}
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer hover:opacity-85 transition-opacity text-left outline-none"
                      title="Ver detalhes do contato"
                    >
                      <ContactAvatar
                        name={selectedConversationVm.name}
                        avatarUrl={
                          selectedConversationVm.channel !== "webchat"
                            ? selectedConversationVm.avatarUrl
                            : null
                        }
                        avatarGradient={selectedConversationVm.avatarGradient}
                        initials={selectedConversationVm.initials}
                        className="h-9 w-9 sm:h-10 sm:w-10 shrink-0"
                        fallbackClassName="text-sm font-extrabold"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-extrabold truncate">
                          {selectedConversationVm.name}
                        </div>
                        <div className="flex items-center gap-1.5 truncate text-[10px] sm:text-[11px] font-semibold text-muted-foreground">
                          {selectedConversationVm.phoneLabel ? (
                            <span>{selectedConversationVm.phoneLabel}</span>
                          ) : null}
                          {selectedConversationVm.phoneLabel ? (
                            <span aria-hidden>·</span>
                          ) : null}
                          <span
                            className={cn(
                              selectedConversationVm.presenceLabel ===
                                "Ativo agora" &&
                                "font-bold text-[hsl(142_60%_38%)]",
                            )}
                          >
                            {selectedConversationVm.presenceLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="ml-auto flex items-center gap-0.5 sm:gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant={showQuickBooking ? "default" : "outline"}
                        onClick={() => setShowQuickBooking((prev) => !prev)}
                        className="h-8 text-xs font-semibold gap-1 px-2 sm:px-2.5 shadow-2xs"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Horários</span>
                      </Button>

                      <button
                        type="button"
                        onClick={() => setMessageSearchOpen((prev) => !prev)}
                        aria-label="Buscar nesta conversa"
                        className={cn(
                          "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-secondary",
                          messageSearchOpen && "bg-secondary text-foreground",
                        )}
                      >
                        <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCallContact()}
                        disabled={!selectedConversationVm.phoneDigits}
                        aria-label="Ligar para o contato"
                        title={
                          selectedConversationVm.phoneDigits
                            ? `Ligar para ${selectedConversationVm.phoneLabel}`
                            : "Contato sem telefone"
                        }
                        className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Phone className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          selectedConversationVm.patientId
                            ? navigate(
                                `/schedule?patientId=${selectedConversationVm.patientId}`,
                              )
                            : undefined
                        }
                        disabled={!selectedConversationVm.patientId}
                        title="Agendar atendimento"
                        className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <CalendarPlus className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleContactInfo}
                        aria-label="Detalhes do contato e CRM"
                        title="Detalhes do contato e CRM"
                        className={cn(
                          "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-secondary",
                          (showContactSidebar || mobileContactSheetOpen) && "bg-secondary text-foreground",
                        )}
                      >
                        <PanelRight className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-secondary"
                          >
                            <MoreVertical className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={handleOpenTaskFromConversation}
                          >
                            Criar tarefa
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusAction("pending")}
                          >
                            Marcar como pendente
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusAction("resolved")}
                          >
                            Marcar como resolvida
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleStatusAction("closed")}
                          >
                            Fechar conversa
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {selectedConversationVm.isCoolingDown &&
                    !dismissedCoolingBanners.has(selectedConversationVm.id) && (
                      <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-3 sm:px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
                        <div className="flex items-center gap-2 font-medium">
                          <Clock3 className="h-4 w-4 text-amber-600 shrink-0" />
                          <span>
                            <strong>Lead esfriando:</strong> sem resposta há{" "}
                            {selectedConversationVm.hoursSinceLastMessage}h.
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => {
                              handleDirectSend(
                                "Olá! Passando para saber se ficou com alguma dúvida sobre nosso atendimento ou horários de avaliação na clínica?",
                              );
                              toast.success(
                                "Mensagem de reengajamento enviada!",
                              );
                            }}
                            className="h-7 text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                          >
                            Reengajar no Direct
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowQuickBooking((prev) => !prev)}
                            className="h-7 text-[11px] text-amber-800 dark:text-amber-300"
                          >
                            Horários
                          </Button>
                          <button
                            onClick={() =>
                              setDismissedCoolingBanners((prev) =>
                                new Set(prev).add(selectedConversationVm.id),
                              )
                            }
                            className="ml-1 text-amber-600/70 hover:text-amber-800 p-1"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )}

                  {messageSearchOpen && (
                    <div className="flex items-center gap-2 border-b border-border bg-card px-3 sm:px-4 py-2">
                      <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <Input
                        autoFocus
                        value={messageSearch}
                        onChange={(event) => {
                          setMessageSearch(event.target.value);
                          setMessageMatchIndex(0);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            goToMatch(event.shiftKey ? -1 : 1);
                          }
                          if (event.key === "Escape") closeMessageSearch();
                        }}
                        placeholder="Buscar nesta conversa..."
                        className="h-8 flex-1 text-sm"
                      />
                      <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">
                        {messageSearch.trim()
                          ? messageMatches.length > 0
                            ? `${messageMatchIndex + 1}/${messageMatches.length}`
                            : "0 resultados"
                          : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => goToMatch(-1)}
                        disabled={messageMatches.length === 0}
                        aria-label="Ocorrência anterior"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-40"
                      >
                        <ChevronDown className="h-4 w-4 rotate-180" />
                      </button>
                      <button
                        type="button"
                        onClick={() => goToMatch(1)}
                        disabled={messageMatches.length === 0}
                        aria-label="Próxima ocorrência"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-40"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={closeMessageSearch}
                        aria-label="Fechar busca"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  <div className="flex min-h-0 flex-1 flex-col bg-muted/20 px-3 sm:px-4 md:px-5 py-3 sm:py-4">
                    <div
                      ref={messagesScrollRef}
                      className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1"
                    >
                      {loadingConversation && messages.length === 0 ? (
                        <div className="space-y-4 py-3 px-1">
                          {/* Data fake */}
                          <div className="mx-auto w-24 h-5 rounded-full bg-muted/50 animate-pulse" />
                          {/* Mensagem recebida */}
                          <div className="flex justify-start items-end gap-2 animate-pulse">
                            <div className="h-7 w-7 rounded-full bg-muted/80 shrink-0" />
                            <div className="h-14 w-60 rounded-2xl rounded-bl-xs border border-border/40 bg-card p-3 shadow-2xs space-y-2">
                              <div className="h-3 w-40 rounded bg-muted/80" />
                              <div className="h-2.5 w-24 rounded bg-muted/50" />
                            </div>
                          </div>
                          {/* Mensagem enviada */}
                          <div className="flex justify-end animate-pulse">
                            <div className="h-12 w-52 rounded-2xl rounded-br-xs bg-emerald-600/15 border border-emerald-600/20 p-3 shadow-2xs space-y-1.5">
                              <div className="h-3 w-36 rounded bg-emerald-600/30" />
                              <div className="h-2.5 w-16 rounded bg-emerald-600/20 ml-auto" />
                            </div>
                          </div>
                          {/* Mensagem recebida mais longa */}
                          <div className="flex justify-start items-end gap-2 animate-pulse">
                            <div className="h-7 w-7 rounded-full bg-muted/80 shrink-0" />
                            <div className="h-16 w-68 rounded-2xl rounded-bl-xs border border-border/40 bg-card p-3 shadow-2xs space-y-2">
                              <div className="h-3 w-52 rounded bg-muted/80" />
                              <div className="h-3 w-36 rounded bg-muted/70" />
                              <div className="h-2.5 w-20 rounded bg-muted/50" />
                            </div>
                          </div>
                          {/* Mensagem enviada curta */}
                          <div className="flex justify-end animate-pulse">
                            <div className="h-10 w-40 rounded-2xl rounded-br-xs bg-emerald-600/15 border border-emerald-600/20 p-3 shadow-2xs">
                              <div className="h-3 w-28 rounded bg-emerald-600/30" />
                            </div>
                          </div>
                        </div>
                      ) : (
                        messages.map((message, index) => {
                          const text = getMessageText(message.content);
                          const isSystem = message.type === "note";
                          const isTemplate = message.type === "template";
                          const isOutbound = message.direction === "outbound";
                          const isImage =
                            message.type === "image" ||
                            message.mediaType === "image";
                          const mediaUrl = getMessageMediaUrl(message);

                          const dayLabel = getMessageDateLabel(
                            message.timestamp,
                          );
                          const prevDayLabel =
                            index > 0
                              ? getMessageDateLabel(
                                  messages[index - 1].timestamp,
                                )
                              : "";
                          const showDaySeparator =
                            dayLabel !== "" && dayLabel !== prevDayLabel;
                          const daySeparator = showDaySeparator ? (
                            <div className="mx-auto my-3 w-fit rounded-full bg-[hsl(40_25%_90%)] px-3 py-1 text-[10px] font-bold text-[hsl(40_15%_40%)]">
                              {dayLabel}
                            </div>
                          ) : null;
                          const leadBanner =
                            index === 0 ? (
                              <div className="mb-3 self-center rounded-[10px] bg-[hsl(211_100%_95%)] px-3 py-2 text-center text-[11px] font-semibold text-[hsl(211_100%_32%)]">
                                <span className="inline-flex items-center gap-1">
                                  <UserPlus className="h-[13px] w-[13px]" />
                                  Lead capturado via{" "}
                                  {selectedConversationVm.sourceLabel}
                                  {selectedConversationVm.campaignLabel !==
                                  "Não informado"
                                    ? ` · Campanha: ${selectedConversationVm.campaignLabel}`
                                    : ""}
                                </span>
                              </div>
                            ) : null;

                          if (isSystem) {
                            return (
                              <Fragment key={message.id}>
                                {daySeparator}
                                {leadBanner}
                                <div className="mx-auto my-2 max-w-[85%] rounded-[10px] border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                                  <div className="flex items-center gap-1.5 font-bold">
                                    <StickyNote className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                    <span>Nota interna</span>
                                    <span className="ml-auto text-[10px] font-normal text-muted-foreground">
                                      {formatMessageTime(message.timestamp)}
                                    </span>
                                  </div>
                                  <div className="mt-1 font-medium">{text}</div>
                                </div>
                              </Fragment>
                            );
                          }

                          const timeLabel = formatMessageTime(
                            message.timestamp,
                          );
                          const isReplying = replyMessage?.id === message.id;
                          const isSearchHit =
                            messageSearch.trim().length > 0 &&
                            messageMatches.some(
                              (hit) => hit.id === message.id,
                            );
                          const isCurrentHit =
                            messageMatches[messageMatchIndex]?.id ===
                            message.id;

                          return (
                            <Fragment key={message.id}>
                              {daySeparator}
                              {leadBanner}
                              <div
                                ref={(node) =>
                                  registerMessageRef(message.id, node)
                                }
                                className={cn(
                                  "flex w-full",
                                  isOutbound
                                    ? "justify-end"
                                    : "justify-start",
                                )}
                              >
                                <MemoMessageBubble
                                  message={message}
                                  isOutbound={isOutbound}
                                  isTemplate={isTemplate}
                                  isImage={isImage}
                                  mediaUrl={mediaUrl}
                                  text={text}
                                  timeLabel={timeLabel}
                                  isReplying={isReplying}
                                  searchHit={isSearchHit}
                                  currentSearchHit={isCurrentHit}
                                  channel={selectedConversationVm.channel}
                                  contactName={selectedConversationVm.name}
                                  onContextMenu={(event) => {
                                    event.preventDefault();
                                    openMessageMenu(
                                      message,
                                      event.clientX,
                                      event.clientY,
                                    );
                                  }}
                                  onPointerDown={(event) =>
                                    handlePointerDown(message, event)
                                  }
                                  onPointerUp={handlePointerUp}
                                  onPointerCancel={handlePointerCancel}
                                  onPointerLeave={handlePointerCancel}
                                  onAcceptCollab={() => {
                                    handleDirectSend(
                                      "Olá! Aceitamos a proposta de colaboração no post do Instagram. Vamos seguir com a parceria!",
                                    );
                                    toast.success(
                                      "Resposta de colaboração aceita enviada!",
                                    );
                                  }}
                                  onDeclineCollab={() => {
                                    handleDirectSend(
                                      "Olá! Agradecemos a proposta de colaboração, mas no momento não conseguiremos aceitar este post. Um abraço!",
                                    );
                                    toast.info("Recusa enviada no Direct.");
                                  }}
                                  onReplyCollab={(draft) => {
                                    setComposer(draft);
                                    composerRef.current?.focus();
                                  }}
                                  onOpenCollabModal={(data) => {
                                    setIgModalData(data);
                                    setIgModalOpen(true);
                                  }}
                                />
                              </div>
                            </Fragment>
                          );
                        })
                      )}
                    </div>

                    {showQuickBooking && (
                      <div className="mt-3">
                        <QuickBookingCard
                          contactName={selectedConversationVm.name}
                          contactPhone={selectedConversationVm.phoneDigits}
                          patientId={selectedConversationVm.patientId}
                          onClose={() => setShowQuickBooking(false)}
                          onSelectSlot={(slot, professionalName) => {
                            const dateFormatted = new Date(
                              slot.date + "T00:00:00",
                            ).toLocaleDateString("pt-BR", {
                              weekday: "long",
                              day: "numeric",
                              month: "long",
                            });
                            const msg = `Olá ${selectedConversationVm.name}! Temos um horário disponível para você com ${professionalName} na ${dateFormatted} às ${slot.time}. Podemos confirmar este agendamento?`;
                            handleDirectSend(msg);
                            setShowQuickBooking(false);
                            toast.success(
                              "Horário selecionado e enviado ao paciente!",
                            );
                          }}
                          onSendSlotsMessage={(msg) => {
                            handleDirectSend(msg);
                            setShowQuickBooking(false);
                            toast.success(
                              "Opções de horários enviadas no chat!",
                            );
                          }}
                        />
                      </div>
                    )}

                    <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar shrink-0 border-t border-border bg-card px-3 sm:px-4 py-1.5 sm:py-2">
                      {quickReplyItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleQuickReply(item)}
                          className={cn(
                            "inline-flex shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors",
                            item.prominent
                              ? "border-[hsl(142_50%_80%)] bg-[hsl(142_60%_95%)] text-[hsl(142_55%_30%)]"
                              : "border-border bg-background text-muted-foreground hover:border-[hsl(142_50%_55%)] hover:text-[hsl(142_55%_30%)]",
                          )}
                        >
                          {item.prominent ? (
                            <Zap className="mr-1 h-3 w-3" />
                          ) : null}
                          {item.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2 overflow-x-auto no-scrollbar shrink-0 border-t border-border bg-card px-3 sm:px-4 py-1.5 sm:py-2">
                      <button
                        type="button"
                        onClick={() => void handleSummarize()}
                        disabled={aiBusy !== null}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-3 py-1.5 text-[11px] font-bold text-[hsl(211_80%_40%)] transition-colors hover:bg-[hsl(211_100%_94%)] disabled:opacity-60"
                      >
                        <Sparkles className="h-3 w-3" />
                        {aiBusy === "summary"
                          ? "Resumindo…"
                          : "Resumir conversa"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSuggestReply()}
                        disabled={aiBusy !== null}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-3 py-1.5 text-[11px] font-bold text-[hsl(211_80%_40%)] transition-colors hover:bg-[hsl(211_100%_94%)] disabled:opacity-60"
                      >
                        <Sparkles className="h-3 w-3" />
                        {aiBusy === "suggest" ? "Gerando…" : "Sugerir resposta"}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-3 border-t border-border bg-card px-2.5 sm:px-4 py-2 sm:py-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*,audio/*,application/pdf"
                        className="hidden"
                        onChange={(event) => void handleFileSelected(event)}
                      />
                      <button
                        type="button"
                        onClick={handleAttachClick}
                        disabled={sending}
                        title="Anexar mídia"
                        className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-secondary disabled:opacity-50 shrink-0"
                      >
                        <Paperclip className="h-4 w-4 sm:h-5 sm:w-5" />
                      </button>
                      <div
                        className={cn(
                          "flex-1 min-w-0 rounded-[22px] px-3 sm:px-4 py-2 sm:py-2.5 transition-colors",
                          isAudioRecording
                            ? "border border-red-500/30 bg-red-500/10"
                            : "bg-muted/60",
                        )}
                      >
                        {replyMessage && !isAudioRecording ? (
                          <div className="mb-2 flex items-start justify-between gap-3 rounded-2xl bg-background/85 px-3 py-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-extrabold uppercase tracking-[0.05em] text-primary">
                                Respondendo mensagem
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {getMessageText(replyMessage.content) ||
                                  "[mensagem sem texto]"}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setReplyMessage(null)}
                              className="text-[11px] font-bold text-muted-foreground transition-colors hover:text-foreground"
                            >
                              limpar
                            </button>
                          </div>
                        ) : null}

                        {isAudioRecording ? (
                          <div className="flex items-center justify-between gap-2 py-0.5">
                            <div className="flex items-center gap-2.5">
                              <span className="relative flex h-2.5 w-2.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
                              </span>
                              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                                Gravando áudio
                              </span>
                              <span className="font-mono text-xs font-bold text-foreground">
                                {Math.floor(recordingSeconds / 60)
                                  .toString()
                                  .padStart(2, "0")}
                                :
                                {(recordingSeconds % 60)
                                  .toString()
                                  .padStart(2, "0")}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCancelAudioRecording()}
                              className="rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground transition-colors hover:bg-red-500/20 hover:text-destructive"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Smile className="h-4 w-4 shrink-0 text-muted-foreground sm:h-[18px] sm:w-[18px]" />
                            <input
                              ref={composerRef}
                              value={composer}
                              onChange={(event) => {
                                setComposer(event.target.value);
                                notifyTyping();
                              }}
                              onKeyDown={(event) => {
                                if (event.nativeEvent.isComposing) return;
                                if (event.key === "Enter" && !event.shiftKey) {
                                  event.preventDefault();
                                  void handleSend();
                                }
                              }}
                              placeholder="Escreva uma mensagem..."
                              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:text-[13px]"
                            />
                          </div>
                        )}
                      </div>

                      {isAudioRecording ? (
                        <button
                          type="button"
                          onClick={() => void handleStopAndSendAudio()}
                          disabled={uploadingAudio || sending}
                          title="Enviar áudio gravado"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm transition-transform hover:scale-105 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:h-[42px] sm:w-[42px]"
                        >
                          {uploadingAudio ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          ) : (
                            <Send className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          )}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleStartAudioRecording()}
                            disabled={sending}
                            title="Gravar áudio"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-50 sm:h-9 sm:w-9"
                          >
                            <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSend()}
                            disabled={!composer.trim() || sending}
                            title="Enviar mensagem"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 sm:h-[42px] sm:w-[42px]"
                          >
                            <Send className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-full flex-1 flex-col items-center justify-center p-6 text-center bg-muted/10 select-none">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 shadow-xs mb-4">
                    <MessageCircle className="h-8 w-8" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    Central de Atendimento & CRM WhatsApp
                  </h3>
                  <p className="mt-1.5 max-w-sm text-xs font-medium text-muted-foreground leading-relaxed">
                    Selecione um contato na lista à esquerda para visualizar o histórico de mensagens, gerenciar o funil do paciente ou agendar consultas.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2 max-w-md">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground shadow-2xs">
                      <Zap className="h-3 w-3 text-amber-500" /> Respostas Rápidas
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground shadow-2xs">
                      <Calendar className="h-3 w-3 text-sky-500" /> Agendamento Integrado
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground shadow-2xs">
                      <Sparkles className="h-3 w-3 text-blue-500" /> IA de Atendimento
                    </span>
                  </div>
                  <div className="mt-6 rounded-lg border border-border/50 bg-card/60 px-3 py-1.5 text-[11px] text-muted-foreground">
                    Dica: use <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">↑</kbd> <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">↓</kbd> para navegar e <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">Enter</kbd> para focar
                  </div>
                </div>
              )}
            </section>

            {/* Painel lateral de detalhes do contato (Desktop xl+: retrátil) */}
            {showContactSidebar && selectedConversationVm && (
              <aside className="hidden xl:flex min-h-0 w-[280px] xl:w-[300px] 2xl:w-[320px] shrink-0 flex-col overflow-y-auto border-l border-border bg-muted/20">
                {contactDetailsContent}
              </aside>
            )}
          </div>

          {/* Drawer / Sheet deslizante de detalhes do contato (Mobile e Tablet < xl) */}
          <Sheet
            open={mobileContactSheetOpen}
            onOpenChange={setMobileContactSheetOpen}
          >
            <SheetContent
              side="right"
              className="w-full sm:max-w-md p-0 overflow-y-auto bg-background"
            >
              <SheetHeader className="p-4 border-b border-border text-left">
                <SheetTitle className="text-base font-bold flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  Detalhes do Contato & CRM
                </SheetTitle>
              </SheetHeader>
              {contactDetailsContent}
            </SheetContent>
          </Sheet>


        {messageMenu ? (
          <div
            className="fixed z-50 min-w-[220px] rounded-2xl border border-border bg-card p-1.5 shadow-2xl"
            style={{
              left: Math.min(messageMenu.x, window.innerWidth - 236),
              top: Math.min(messageMenu.y, window.innerHeight - 220),
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                void handleCopyMessage(messageMenu.message);
                closeMessageMenu();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <Copy className="h-4 w-4 text-muted-foreground" />
              Copiar
            </button>
            <button
              type="button"
              onClick={() => {
                handleReplyToMessage(messageMenu.message);
                closeMessageMenu();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <Reply className="h-4 w-4 text-muted-foreground" />
              Responder
            </button>
            <button
              type="button"
              onClick={() => {
                handleOpenNoteFromMessage(messageMenu.message);
                closeMessageMenu();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <StickyNote className="h-4 w-4 text-muted-foreground" />
              Adicionar nota
            </button>
            <button
              type="button"
              onClick={() => {
                handleOpenTaskFromMessage(messageMenu.message);
                closeMessageMenu();
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <ListTodo className="h-4 w-4 text-muted-foreground" />
              Criar tarefa
            </button>
            {messageMenu.message.direction === "outbound" &&
              (() => {
                const msgTime = new Date(
                  messageMenu.message.timestamp,
                ).getTime();
                const canEdit = Date.now() - msgTime < 15 * 60 * 1000;
                const canDelete =
                  messageMenu.message.canDeleteForEveryone !== false;
                return (
                  <>
                    <div className="my-1 border-t border-border/60" />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleEditMessage(messageMenu.message)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
                      >
                        <Edit3 className="h-4 w-4 text-muted-foreground" />
                        Editar
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => requestDeleteMessage(messageMenu.message)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left text-destructive transition-colors hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                        Excluir
                      </button>
                    )}
                  </>
                );
              })()}
          </div>
        ) : null}

        {conversationMenu ? (
          <div
            ref={(node) => {
              if (!node) return;
              // Reposiciona após medir: nunca sai da viewport nem cobre o chat.
              const rect = node.getBoundingClientRect();
              const maxLeft = window.innerWidth - rect.width - 8;
              const maxTop = window.innerHeight - rect.height - 8;
              node.style.left = `${Math.max(8, Math.min(conversationMenu.x, maxLeft))}px`;
              node.style.top = `${Math.max(8, Math.min(conversationMenu.y, maxTop))}px`;
            }}
            className="fixed z-50 min-w-[220px] rounded-2xl border border-border bg-card p-1.5 shadow-2xl"
            style={{
              left: conversationMenu.x,
              top: conversationMenu.y,
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() =>
                void handlePinConversation(conversationMenu.conversationId)
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <Pin className="h-4 w-4 text-muted-foreground" />
              {(() => {
                const conv = conversationCards.find(
                  (c) => c.id === conversationMenu.conversationId,
                );
                const isPinned =
                  isRecord(conv?.metadata) && conv!.metadata.pinned === true;
                return isPinned ? "Desafixar" : "Fixar conversa";
              })()}
            </button>
            <button
              type="button"
              onClick={() =>
                void handleMuteConversation(conversationMenu.conversationId)
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              {(() => {
                const conv = conversationCards.find(
                  (c) => c.id === conversationMenu.conversationId,
                );
                const isMuted =
                  isRecord(conv?.metadata) &&
                  typeof conv!.metadata.mutedUntil === "string";
                return isMuted ? (
                  <>
                    <Bell className="h-4 w-4 text-muted-foreground" /> Reativar
                    notificações
                  </>
                ) : (
                  <>
                    <BellOff className="h-4 w-4 text-muted-foreground" />{" "}
                    Silenciar 8h
                  </>
                );
              })()}
            </button>
            <div className="my-1 border-t border-border/60" />
            <div className="px-3 pb-1 pt-1.5 text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">
              Lembrar depois
            </div>
            <div className="flex gap-1 px-1.5 pb-1">
              {[
                { option: "1h" as SnoozeOption, label: "1h" },
                { option: "3h" as SnoozeOption, label: "3h" },
                { option: "tomorrow" as SnoozeOption, label: "Amanhã 9h" },
              ].map(({ option, label }) => (
                <button
                  key={option}
                  type="button"
                  onClick={() =>
                    void handleSnoozeConversation(
                      conversationMenu.conversationId,
                      option,
                    )
                  }
                  className="flex-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-bold transition-colors hover:bg-secondary"
                >
                  {label}
                </button>
              ))}
            </div>
            {(() => {
              const conv = conversationCards.find(
                (c) => c.id === conversationMenu.conversationId,
              );
              if (!conv?.snoozedUntil) return null;
              return (
                <button
                  type="button"
                  onClick={() =>
                    void handleSnoozeConversation(
                      conversationMenu.conversationId,
                      "clear",
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
                >
                  <Clock3 className="h-4 w-4 text-muted-foreground" />
                  Remover lembrete
                </button>
              );
            })()}
            <div className="my-1 border-t border-border/60" />
            <button
              type="button"
              onClick={() =>
                void handleMarkUnread(conversationMenu.conversationId)
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <MessageCircle className="h-4 w-4 text-muted-foreground" />
              Marcar como não lida
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopyContactInfo(conversationMenu.conversationId)
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <Copy className="h-4 w-4 text-muted-foreground" />
              Copiar contato
            </button>
            <button
              type="button"
              onClick={() => {
                const conv = conversationCards.find(
                  (c) => c.id === conversationMenu.conversationId,
                );
                if (conv?.patientId) {
                  void navigate(`/patients/${conv.patientId}`);
                } else {
                  // Redirect to new patient page with contact prefill (if supported)
                  void navigate(`/patients/new?contactId=${conv?.id ?? ""}`);
                }
                setConversationMenu(null);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary"
            >
              <UserPlus className="h-4 w-4 text-muted-foreground" />
              Criar/ver paciente
            </button>
            <div className="my-1 border-t border-border/60" />
            <button
              type="button"
              onClick={() =>
                requestDeleteConversation(conversationMenu.conversationId)
              }
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
              Excluir conversa
            </button>
          </div>
        ) : null}

        <Dialog
          open={newConversationOpen}
          onOpenChange={(open) => {
            setNewConversationOpen(open);
            if (!open) setNewConversationQuery("");
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova conversa</DialogTitle>
              <DialogDescription>
                Pesquise um contato existente ou digite um número para iniciar.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                id="new-conversation-search"
                name="newConversationSearch"
                placeholder="Pesquisar nome ou número"
                value={newConversationQuery}
                onChange={(event) =>
                  setNewConversationQuery(event.target.value)
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    newConvIsPhone &&
                    !newConvHasExactMatch
                  ) {
                    event.preventDefault();
                    void handleStartNewConversation(newConvQueryDigits);
                  }
                }}
                autoFocus
              />

              <div className="max-h-80 overflow-y-auto -mx-1 px-1">
                {newConversationMatches.length > 0 && (
                  <ul className="divide-y divide-border">
                    {newConversationMatches.map((card) => (
                      <li key={card.id}>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenExistingConversation(card.id)
                          }
                          className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-muted/60 rounded-md px-2"
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                            style={{ backgroundImage: card.avatarGradient }}
                          >
                            {card.initials}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {card.name}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {card.phoneLabel || card.lastMessage}
                            </span>
                          </span>
                          <ChannelBadge channel={card.channel} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {newConvIsPhone && !newConvHasExactMatch && (
                  <div className="pt-2">
                    <p className="px-2 py-1 text-xs text-muted-foreground">
                      Não está na sua lista de contatos
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleStartNewConversation(newConvQueryDigits)
                      }
                      disabled={startingConversation}
                      className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-muted/60 rounded-md px-2 disabled:opacity-60"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                        <MessageCirclePlus className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {formatBrazilPhone(newConvQueryDigits)}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {startingConversation
                            ? "Iniciando..."
                            : "Iniciar nova conversa no WhatsApp"}
                        </span>
                      </span>
                    </button>
                  </div>
                )}

                {newConversationQuery.trim() &&
                  !newConvIsPhone &&
                  newConversationMatches.length === 0 && (
                    <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                      Nenhum contato encontrado. Digite um número de WhatsApp
                      para iniciar.
                    </p>
                  )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Adicionar nota interna</DialogTitle>
              <DialogDescription>
                Essa nota fica registrada no histórico da conversa.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              rows={5}
              placeholder="Ex.: lead com interesse em avaliação de joelho pela manhã"
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setNoteOpen(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => void handleAddNote()}
                disabled={!noteDraft.trim()}
              >
                Salvar nota
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(editingMessage)}
          onOpenChange={(open) => {
            if (!open) {
              setEditingMessage(null);
              setEditDraft("");
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar mensagem</DialogTitle>
              <DialogDescription>
                Atualize o conteúdo da mensagem enviada.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={3}
              autoFocus
              className="mt-2"
            />
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingMessage(null);
                  setEditDraft("");
                }}
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={() => void handleSaveEdit()}
                disabled={!editDraft.trim()}
              >
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <TaskQuickCreateModal
          open={taskModalOpen}
          onOpenChange={setTaskModalOpen}
          initialData={
            taskInitialData
              ? {
                  titulo: taskInitialData.titulo,
                  descricao: taskInitialData.descricao,
                  linked_entity_type: taskInitialData.linked_entity_type,
                  linked_entity_id: taskInitialData.linked_entity_id,
                }
              : undefined
          }
        />

        <InstagramCollabModal
          open={igModalOpen}
          onOpenChange={setIgModalOpen}
          data={igModalData}
          onSendReply={handleDirectSend}
          onAccept={() => {
            handleDirectSend(
              "Olá! Aceitamos a proposta de colaboração no post do Instagram. Vamos seguir com a parceria!",
            );
            toast.success("Resposta enviada no Direct!");
          }}
          onDecline={() => {
            handleDirectSend(
              "Olá! Agradecemos a proposta de colaboração, mas no momento não conseguiremos aceitar este post. Um abraço!",
            );
            toast.info("Recusa enviada no Direct!");
          }}
        />

        {/* Diálogo de confirmação de exclusão de mensagem */}
        <Dialog
          open={Boolean(messageToDelete)}
          onOpenChange={(open) => {
            if (!open && !isDeletingItem) setMessageToDelete(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-5 w-5" />
                Excluir mensagem
              </DialogTitle>
              <DialogDescription>
                Tem certeza que deseja excluir esta mensagem para todos? Esta ação não pode ser desfeita.
              </DialogDescription>
            </DialogHeader>
            {messageToDelete && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground italic truncate">
                "{getMessageText(messageToDelete.content) || "[Mídia/Anexo]"}"
              </div>
            )}
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                disabled={isDeletingItem}
                onClick={() => setMessageToDelete(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={isDeletingItem}
                onClick={() => void executeDeleteMessage()}
              >
                {isDeletingItem ? "Excluindo..." : "Excluir para todos"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo de confirmação de exclusão de conversa */}
        <Dialog
          open={Boolean(conversationIdToDelete)}
          onOpenChange={(open) => {
            if (!open && !isDeletingItem) setConversationIdToDelete(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 className="h-5 w-5" />
                Excluir conversa
              </DialogTitle>
              <DialogDescription>
                Tem certeza que deseja excluir esta conversa do CRM? O histórico local de mensagens deste contato será removido.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                disabled={isDeletingItem}
                onClick={() => setConversationIdToDelete(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={isDeletingItem}
                onClick={() => void executeDeleteConversation()}
              >
                {isDeletingItem ? "Excluindo..." : "Excluir conversa"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {windowStatus && (
          <WhatsAppWindowWarningDialog
            open={windowWarningOpen}
            onOpenChange={setWindowWarningOpen}
            status={windowStatus}
            messagePreview={composer}
            contactName={selectedConversationVm?.name}
            contactPhone={selectedConversationVm?.phone}
            onSendFreeText={handleConfirmSendFreeText}
            onSendTemplate={handleConfirmSendTemplate}
            templateName={REENGAGEMENT_TEMPLATE_NAME}
            sending={sending}
          />
        )}
      </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <PageLayout
      fullWidth
      noPadding
      compactHeader
      hideDefaultHeader
      showBreadcrumbs={false}
      fillViewport
    >
      <PageContainer maxWidth="full" noPadding className="h-full">
        {innerContent}
      </PageContainer>
    </PageLayout>
  );
}
