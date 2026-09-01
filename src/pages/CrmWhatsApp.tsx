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
  ArrowLeft,
  Info,
  Tag as TagIcon,
  X,
  ExternalLink,
  Eye,
  EyeOff,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TaskQuickCreateModal } from "@/components/tarefas/v2/TaskQuickCreateModal";
import { QuickBookingCard } from "@/components/whatsapp/QuickBookingCard";
import { DeleteMessageDialog } from "@/components/whatsapp/DeleteMessageDialog";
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
  type QuickReply,
  type Tag,
} from "@/services/whatsapp-api";
import { useWhatsAppConversation, useWhatsAppInbox } from "@/hooks/useWhatsApp";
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
import { cn } from "@/lib/utils";
import {
  isWhatsAppWindowOpen,
  REENGAGEMENT_TEMPLATE_NAME,
  REENGAGEMENT_TEMPLATE_LANGUAGE,
  REENGAGEMENT_TEMPLATE_TEXT,
} from "@/lib/whatsappWindow";
import {
  onlyDigits,
  looksLikePhone,
  canonicalBrazilPhone,
  formatBrazilPhone,
} from "@/lib/phone";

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

const EMOJI_CATEGORIES = [
  {
    name: "Frequentes",
    emojis: ["👍", "👋", "🙏", "❤️", "😊", "😂", "✨", "✅", "🩺", "🏃‍♂️", "💪", "🔥"],
  },
  {
    name: "Carinhas",
    emojis: [
      "😀", "😃", "😄", "😁", "😅", "😂", "🤣", "😊", "😇", "🙂", "😉", "😌",
      "😍", "🥰", "😘", "😋", "😛", "😜", "🤔", "🤫", "😴", "😷", "🤒", "😎",
    ],
  },
  {
    name: "Gestos",
    emojis: [
      "👍", "👎", "👌", "✌️", "🤞", "🤝", "👏", "🙌", "👐", "🤲", "🙏", "✍️",
      "💪", "🤙", "👈", "👉", "👆", "👇",
    ],
  },
  {
    name: "Clínica & Saúde",
    emojis: [
      "🩺", "🏥", "💊", "🩹", "🩻", "🏃", "🏃‍♀️", "🚶", "🧘", "🧘‍♀️", "🏋️",
      "🏋️‍♀️", "🚴", "🤾", "🧍", "🧎", "🦴", "🧠", "🫀", "🫁", "🍏", "💧",
    ],
  },
  {
    name: "Comunicação",
    emojis: [
      "📅", "⏰", "⏱️", "📍", "📌", "📋", "📝", "📁", "📄", "📞", "💬", "🗨️",
      "✉️", "🔗", "🔔", "💡", "⭐", "🎯",
    ],
  },
];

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
    label: "Horários disponíveis",
    content:
      "Tenho horários disponíveis esta semana pela manhã e à tarde. Prefere qual período?",
  },
  {
    label: "Endereço",
    content:
      "Estamos na Mooca. Se quiser, eu já te envio o endereço completo e a localização.",
  },
  {
    label: "Tabela de valores",
    content:
      "Posso te passar os valores e as opções de atendimento conforme o seu convênio ou particular.",
  },
  {
    label: "Agendar avaliação",
    content:
      "Posso deixar sua avaliação reservada. Me diga se prefere manhã ou tarde.",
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
    if (typeof content.rendered_text === "string") return content.rendered_text;
    if (typeof content.template_text === "string") return content.template_text;
    if (typeof content.caption === "string") return content.caption;
    if (typeof content.message === "string") return content.message;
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
  if (
    isRecord(message.metadata) &&
    typeof message.metadata.header_media_url === "string" &&
    message.metadata.header_media_url.trim()
  ) {
    return message.metadata.header_media_url;
  }
  if (
    isRecord(message.metadata) &&
    message.metadata.header_media_id === "1090086773872406"
  ) {
    return "https://media.moocafisio.com.br/recovery.mp4";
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

const ConversationCard = memo(function ConversationCard({
  item,
  isSelected,
  isNew,
  funnelMap,
  onSelect,
  onContextMenu,
  registerRef,
}: {
  item: CrmConversationViewModel;
  isSelected: boolean;
  isNew?: boolean;
  funnelMap: Map<string, FunnelStage>;
  onSelect: (id: string) => void;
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
          {item.isTemplate && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-extrabold border",
                item.hasResponded
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-slate-500/20 bg-slate-500/10 text-muted-foreground",
              )}
              title={
                item.hasResponded
                  ? "Lead de template que respondeu"
                  : "Lead de template sem resposta"
              }
            >
              {item.hasResponded ? "Template • Respondeu" : "Template • Sem resposta"}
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
        <div className="self-center rounded-full bg-[hsl(142_70%_42%)] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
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
function DeliveryReceipt({ status }: { status?: Message["status"] }) {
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
  isEditing,
  searchHit,
  currentSearchHit,
  channel,
  contactName,
  onContextMenu,
  onOpenMenu,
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
  isEditing?: boolean;
  searchHit?: boolean;
  currentSearchHit?: boolean;
  channel?: string;
  contactName?: string;
  onContextMenu: (e: React.MouseEvent) => void;
  onOpenMenu?: (e: React.MouseEvent) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  onAcceptCollab?: () => void;
  onDeclineCollab?: () => void;
  onReplyCollab?: (draft: string) => void;
  onOpenCollabModal?: (data: InstagramAttachmentData) => void;
}) {
  const isDeleted = Boolean(message.deletedAt || message.status === "deleted");

  if (isDeleted) {
    const isLocalDelete = message.deleteScope === "local";
    const deleteLabel =
      message.deleteScope === "everyone"
        ? isOutbound
          ? "Você apagou esta mensagem"
          : "Esta mensagem foi apagada"
        : isLocalDelete
          ? "Mensagem apagada no atendimento"
          : "Esta mensagem foi apagada";

    return (
      <div
        className={cn(
          "relative my-1 max-w-[85%] sm:max-w-[75%] md:max-w-[70%] rounded-xl px-3.5 py-2 text-[13px] italic shadow-[0_1px_1px_rgba(0,0,0,0.04)]",
          isOutbound
            ? "ml-auto rounded-tr-[3px] bg-muted/40 text-muted-foreground/80 border border-border/40"
            : "rounded-tl-[3px] bg-muted/20 text-muted-foreground/80 border border-border/40",
        )}
      >
        <div className="flex items-center gap-2 select-none">
          <Trash2 className="h-3.5 w-3.5 opacity-60 shrink-0" />
          <span className="text-[12px]">{deleteLabel}</span>
        </div>
        <div className="mt-1 flex items-center justify-end text-[9px] text-muted-foreground/60 not-italic">
          {timeLabel}
        </div>
      </div>
    );
  }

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
          "group relative my-1 max-w-[85%] sm:max-w-[360px]",
          isOutbound ? "ml-auto" : "mr-auto",
          isReplying && "ring-2 ring-primary/35 rounded-xl",
          isEditing && "ring-2 ring-primary ring-offset-2 rounded-xl",
        )}
      >
        {onOpenMenu && (
          <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMenu(e);
              }}
              className="rounded-full bg-black/20 hover:bg-black/40 text-white p-1 transition-colors shadow-xs"
              title="Opções da mensagem"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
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
            "mt-1 flex items-center justify-end gap-1.5 text-[9px] text-muted-foreground select-none",
            isOutbound && "text-[hsl(142_40%_38%)]",
          )}
        >
          <span>{timeLabel}</span>
          {message.editedAt && (
            <span className="font-medium opacity-75">· editada</span>
          )}
          {isOutbound && message.status !== "failed" && (
            <CheckCheck className="h-[13px] w-[13px] text-sky-500" />
          )}
        </div>
      </div>
    );
  }

  // --- Template card rendering (WhatsApp Meta template) ---
  if (isTemplate) {
    const meta = isRecord(message.metadata) ? message.metadata : {};
    const headerType = (meta.header_type as string | undefined) || message.mediaType || (mediaUrl ? (isVideo ? "video" : "image") : undefined);
    const templateMedia = mediaUrl;
    const buttons = Array.isArray(meta.buttons) ? (meta.buttons as Array<Record<string, string>>) : [];

    return (
      <div
        onContextMenu={onContextMenu}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        className={cn(
          "group relative ml-auto max-w-[85%] sm:max-w-[340px] overflow-hidden rounded-xl border border-[hsl(142_40%_78%)] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]",
          isReplying && "ring-2 ring-primary/35",
          isEditing && "ring-2 ring-primary ring-offset-2",
          searchHit && "ring-2 ring-amber-400/60",
          currentSearchHit && "ring-2 ring-amber-500",
        )}
      >
        {onOpenMenu && (
          <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMenu(e);
              }}
              className="rounded-full bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20 p-1 text-foreground/70 hover:text-foreground transition-colors shadow-xs"
              title="Opções da mensagem"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {/* Template badge */}
        <div className="flex items-center gap-1.5 border-b border-[hsl(142_40%_88%)] bg-[hsl(142_50%_96%)] px-3 py-1.5">
          <Zap className="h-3 w-3 text-[hsl(142_55%_32%)]" />
          <span className="text-[9px] font-extrabold tracking-[0.06em] text-[hsl(142_55%_32%)] uppercase">
            Modelo WhatsApp
          </span>
          {message.templateName && (
            <span className="ml-auto rounded bg-[hsl(142_45%_88%)] px-1.5 py-0.5 font-mono text-[8px] font-bold text-[hsl(142_50%_30%)]">
              {message.templateName}
            </span>
          )}
        </div>

        {/* Header media */}
        {templateMedia && headerType === "video" && (
          <div className="relative bg-black">
            <video
              src={templateMedia}
              controls
              preload="metadata"
              className="max-h-[200px] w-full object-cover"
            />
          </div>
        )}
        {templateMedia && headerType === "image" && (
          <img
            src={templateMedia}
            alt="Cabeçalho do modelo"
            className="max-h-[200px] w-full object-cover"
            loading="lazy"
          />
        )}

        {/* Body text */}
        <div className="px-3 py-2.5 text-[13px] leading-[1.5] text-foreground">
          {renderFormattedMessageText(text || `[Modelo: ${message.templateName ?? ""}]`)}
        </div>

        {/* Buttons */}
        {buttons.length > 0 && (
          <div className="border-t border-[hsl(142_30%_88%)]">
            {buttons.map((btn, i) => (
              <div
                key={i}
                className="flex items-center justify-center gap-1.5 border-b border-[hsl(142_30%_92%)] px-3 py-2 text-center text-[13px] font-semibold text-[hsl(210_90%_45%)] last:border-b-0"
              >
                {btn.type === "quick_reply" ? (
                  <><MessageCircle className="h-3.5 w-3.5" />{btn.title ?? btn.text}</>
                ) : (
                  <>{btn.url ? <ExternalLink className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}{btn.title ?? btn.text}</>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Timestamp & Operator row */}
        <div className="flex items-center justify-between gap-2 px-3 pb-1.5 text-[9px] text-[hsl(142_40%_38%)] select-none">
          {(message.senderName || (meta as any)?.senderName) ? (
            <span className="font-bold text-[10px] text-[hsl(142_55%_25%)] truncate max-w-[160px]">
              {message.senderName || (meta as any)?.senderName}
            </span>
          ) : <span />}
          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <span>{timeLabel}</span>
            {message.editedAt && (
              <span className="font-medium opacity-75">· editada</span>
            )}
            {message.status !== "failed" && (
              <CheckCheck className="h-[13px] w-[13px] text-sky-500" />
            )}
          </div>
        </div>
      </div>
    );
  }

  const outboundSender =
    message.senderName ||
    (isRecord(message.metadata) ? (message.metadata as any).senderName : undefined);

  return (
    <div
      onContextMenu={onContextMenu}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      className={cn(
        // break-words/break-all: links longos sem espaço não podem estourar a
        // largura do chat (gerava scroll horizontal na conversa).
        "group relative max-w-[85%] sm:max-w-[75%] md:max-w-[70%] whitespace-pre-wrap break-words break-all rounded-xl px-3 py-2 text-[13px] leading-[1.45] shadow-[0_1px_1px_rgba(0,0,0,0.06)]",
        isOutbound
          ? "ml-auto rounded-tr-[3px] bg-[hsl(142_65%_88%)]"
          : "rounded-tl-[3px] bg-white",
        isReplying && "ring-2 ring-primary/35",
        isEditing && "ring-2 ring-primary ring-offset-2",
        searchHit && "ring-2 ring-amber-400/60",
        currentSearchHit && "ring-2 ring-amber-500",
      )}
    >
      {/* Botão de menu da bolha no hover (estilo WhatsApp Web) */}
      {onOpenMenu && (
        <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMenu(e);
            }}
            className="rounded-full bg-black/10 hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20 p-1 text-foreground/70 hover:text-foreground transition-colors shadow-xs"
            title="Opções da mensagem"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Indicador interno do operador que enviou a mensagem (somente para equipe da clínica) */}
      {isOutbound && outboundSender && (
        <div className="mb-1 text-[10px] font-bold text-emerald-900 dark:text-emerald-950 flex items-center gap-1 opacity-90 select-none">
          <span>{outboundSender}</span>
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
          "mt-1 flex items-center justify-end gap-1.5 text-[9px] text-muted-foreground select-none",
          isOutbound && "text-[hsl(142_40%_38%)]",
        )}
      >
        <span>{timeLabel}</span>
        {message.editedAt && (
          <span className="font-medium opacity-75">· editada</span>
        )}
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
  const [showLeadDetails, setShowLeadDetails] = useState<boolean>(false);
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
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    message: Message | null;
    isDeleting: boolean;
  }>({
    open: false,
    message: null,
    isDeleting: false,
  });
  const previousComposerDraftRef = useRef<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const newConversationOpenState = useState(false);
  const [newConversationOpen, setNewConversationOpen] = newConversationOpenState;
  const [newConversationQuery, setNewConversationQuery] = useState("");
  const [startingConversation, setStartingConversation] = useState(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const conversationRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastTypingSentAt = useRef(0);

  // WhatsApp Web composer features (emoji, autocomplete de respostas rápidas, anexo colado)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    file: File;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [slashQuery, setSlashQuery] = useState("");
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [editLeadOpen, setEditLeadOpen] = useState(false);
  const [editLeadForm, setEditLeadForm] = useState({
    source: "",
    campaign: "",
    insurance: "",
    interest: "",
    leadScore: 50,
  });
  const [savingLeadDetails, setSavingLeadDetails] = useState(false);

  const { conversations, loading, refetch, newMessageIds, clearUnreadBadge } =
    useWhatsAppInbox({
      search: search || undefined,
      limit: 1000,
    });
  const {
    conversation,
    messages,
    loading: loadingConversation,
    sendMessage,
    updateMessage: patchMessage,
    deleteMessage: removeMessage,
    addNote,
    updateStatus,
    updateConversation: patchConversation,
    refetch: refetchConversation,
  } = useWhatsAppConversation(selectedId);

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
  const newConvQueryDigits = onlyDigits(newConversationQuery);
  const newConvIsPhone = looksLikePhone(newConversationQuery);
  const newConvCanon = newConvIsPhone
    ? canonicalBrazilPhone(newConversationQuery)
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
  const selectedCard = useMemo(
    () =>
      filteredConversations.find((item) => item.id === selectedId) ??
      conversationCards.find((item) => item.id === selectedId) ??
      null,
    [conversationCards, filteredConversations, selectedId],
  );

  useEffect(() => {
    if (
      !selectedId &&
      filteredConversations.length > 0 &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1024
    ) {
      setSelectedId(filteredConversations[0].id);
    }
  }, [filteredConversations, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    // Some o badge na hora (WhatsApp Web-like); o backend confirma em seguida.
    clearUnreadBadge(selectedId);
    markConversationRead(selectedId).catch(() => {});
  }, [selectedId, clearUnreadBadge]);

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

  const templateCounts = useMemo(() => {
    const cardsInSelectedPipeline =
      pipelineFilter === "all"
        ? conversationCards
        : conversationCards.filter((item) => item.stage.key === pipelineFilter);

    const platformCards =
      platformFilter === "all"
        ? cardsInSelectedPipeline
        : cardsInSelectedPipeline.filter((item) => item.channel === platformFilter);

    const templates = platformCards.filter((item) => item.isTemplate);
    const responded = templates.filter((item) => item.hasResponded);
    const noResponse = templates.filter((item) => !item.hasResponded);

    return {
      all: platformCards.length,
      only_templates: templates.length,
      templates_responded: responded.length,
      templates_no_response: noResponse.length,
    };
  }, [conversationCards, pipelineFilter, platformFilter]);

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

  const slashFiltered = useMemo(() => {
    if (!slashQuery) return quickReplies.slice(0, 6);
    const q = slashQuery.toLowerCase();
    return quickReplies
      .filter(
        (qr) =>
          qr.title.toLowerCase().includes(q) ||
          qr.content.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [quickReplies, slashQuery]);

  const adjustComposerHeight = useCallback(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    const newHeight = Math.min(el.scrollHeight, 140);
    el.style.height = `${Math.max(newHeight, 36)}px`;
  }, []);

  useEffect(() => {
    adjustComposerHeight();
  }, [composer, adjustComposerHeight]);

  const applySlashReply = (content: string) => {
    const lastSlashIdx = composer.lastIndexOf("/");
    if (lastSlashIdx >= 0) {
      const nextVal = composer.substring(0, lastSlashIdx) + content;
      setComposer(nextVal);
    } else {
      setComposer(content);
    }
    setShowSlashMenu(false);
    setSlashQuery("");
    setTimeout(() => {
      composerRef.current?.focus();
      adjustComposerHeight();
    }, 10);
  };

  const handleComposerChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    const val = event.target.value;
    setComposer(val);
    notifyTyping();

    const match = val.match(/(?:^|\s)\/([a-zA-Z0-9_\u00C0-\u00FF-]*)$/);
    if (match) {
      setSlashQuery(match[1]);
      setShowSlashMenu(true);
      setSlashIndex(0);
    } else {
      setShowSlashMenu(false);
      setSlashQuery("");
    }
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (showSlashMenu && slashFiltered.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSlashIndex((prev) => (prev + 1) % slashFiltered.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSlashIndex((prev) => (prev - 1 + slashFiltered.length) % slashFiltered.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        applySlashReply(slashFiltered[slashIndex].content);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setShowSlashMenu(false);
        return;
      }
    }

    if (event.key === "Escape") {
      if (editingMessage) {
        event.preventDefault();
        handleCancelEdit();
        return;
      }
    }

    if (event.key === "Enter") {
      if (event.shiftKey) {
        // Shift + Enter: insere quebra de linha normalmente
        return;
      }
      // Enter sem Shift: envia a mensagem ou salva a edição
      event.preventDefault();
      void handleSend();
    }
  };

  const handleComposerPaste = (
    event: React.ClipboardEvent<HTMLTextAreaElement>,
  ) => {
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          const previewUrl = URL.createObjectURL(file);
          setPendingAttachment({
            file,
            previewUrl,
            name: file.name || "imagem_colada.png",
          });
          toast.info(
            "Imagem colada! Adicione uma legenda se desejar e pressione Enter para enviar.",
          );
          return;
        }
      }
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = composerRef.current;
    if (!el) {
      setComposer((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? composer.length;
    const end = el.selectionEnd ?? composer.length;
    const nextVal =
      composer.substring(0, start) + emoji + composer.substring(end);
    setComposer(nextVal);
    setShowEmojiPicker(false);
    setTimeout(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + emoji.length;
      adjustComposerHeight();
    }, 10);
  };

  const handleSend = async () => {
    if (editingMessage) {
      void handleSaveEdit();
      return;
    }

    if (!selectedId || (!composer.trim() && !pendingAttachment) || sending) return;

    // WhatsApp: texto livre fora da janela de 24h é aceito pela Meta mas não é
    // entregue (erro 131047). Oferece enviar o template de reengajamento aprovado.
    const channel = selectedConversationVm?.channel ?? "whatsapp";
    if (channel === "whatsapp" && !isWhatsAppWindowOpen(messages)) {
      const useTemplate = window.confirm(
        "A janela de 24h do WhatsApp está fechada — texto livre não será entregue (erro 131047).\n\n" +
          "Deseja enviar o modelo de reengajamento aprovado pela Meta?\n\n" +
          "OK = enviar modelo · Cancelar = não enviar",
      );
      if (!useTemplate) return;
      setSending(true);
      try {
        await sendMessage(REENGAGEMENT_TEMPLATE_TEXT, {
          type: "template",
          templateName: REENGAGEMENT_TEMPLATE_NAME,
          templateLanguage: REENGAGEMENT_TEMPLATE_LANGUAGE,
        });
        setComposer("");
        setPendingAttachment(null);
        setReplyMessage(null);
        await Promise.all([refetch(), refetchConversation()]);
      } catch (error) {
        toast.error("Não foi possível enviar o modelo de reengajamento.", {
          description:
            error instanceof Error
              ? error.message
              : "Verifique se o template está aprovado na Meta.",
        });
      } finally {
        setSending(false);
      }
      return;
    }

    setSending(true);
    try {
      if (pendingAttachment) {
        const uploaded = await uploadAttachment(pendingAttachment.file);
        await sendMessage(composer.trim() || "", {
          type: uploaded.type,
          attachmentUrl: uploaded.url,
        });
        setPendingAttachment(null);
      } else {
        await sendMessage(composer.trim());
      }
      setComposer("");
      setReplyMessage(null);
      setShowSlashMenu(false);
      await Promise.all([refetch(), refetchConversation()]);
    } catch (error) {
      toast.error("Não foi possível enviar a mensagem.", {
        description:
          error instanceof Error
            ? error.message
            : "Tente novamente em alguns instantes.",
      });
    } finally {
      setSending(false);
    }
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
      toast.error("Janela de 24h fechada", {
        description:
          "Não é possível enviar mídia por texto livre. Aguarde o cliente responder ou use um template.",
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

  const handleStartNewConversation = async (rawPhone?: string) => {
    const phone = onlyDigits(rawPhone ?? newConversationQuery);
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
    setComposer(quickReply.content);
  };

  useEffect(() => {
    // Nova conversa selecionada → limpa sugestões e estados de edição da anterior.
    setAiNextAction(null);
    setEditingMessage(null);
    previousComposerDraftRef.current = "";
    setReplyMessage(null);
    setPendingAttachment(null);
    setMessageMenu(null);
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

  const handleDeleteConversation = async (conversationId: string) => {
    await deleteConversation(conversationId);
    toast.success("Conversa excluída");
    setConversationMenu(null);
    if (selectedId === conversationId) setSelectedId(null);
    await refetch();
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

  // ─── Message edit/delete handlers (estilo WhatsApp Web) ───
  const handleEditMessage = (message: Message) => {
    // Preserva o rascunho anterior que o usuário estava digitando
    if (!editingMessage) {
      previousComposerDraftRef.current = composer;
    }
    setEditingMessage(message);
    setComposer(getMessageText(message.content));
    setReplyMessage(null);
    setMessageMenu(null);
    setTimeout(() => {
      composerRef.current?.focus();
      adjustComposerHeight();
      // Scroll suave até a bolha da mensagem que está sendo editada
      messageRefs.current[message.id]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    // Restaura o rascunho anterior
    setComposer(previousComposerDraftRef.current || "");
    previousComposerDraftRef.current = "";
    setTimeout(() => {
      adjustComposerHeight();
    }, 10);
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !composer.trim() || sending) return;
    setSending(true);
    try {
      await patchMessage(editingMessage.id, composer.trim());
      toast.success("Mensagem editada");
      setEditingMessage(null);
      // Restaura o rascunho anterior que o usuário estava digitando antes de editar
      setComposer(previousComposerDraftRef.current || "");
      previousComposerDraftRef.current = "";
      await Promise.all([refetch(), refetchConversation()]);
    } catch (error) {
      toast.error("Não foi possível editar a mensagem.", {
        description:
          error instanceof Error
            ? error.message
            : "Tente novamente em alguns instantes.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleOpenDeleteDialog = (message: Message) => {
    setMessageMenu(null);
    setDeleteDialog({
      open: true,
      message,
      isDeleting: false,
    });
  };

  const handleConfirmDelete = async (scope: "local" | "everyone") => {
    if (!deleteDialog.message) return;
    setDeleteDialog((prev) => ({ ...prev, isDeleting: true }));
    try {
      await removeMessage(deleteDialog.message.id, { scope });
      toast.success(
        scope === "everyone"
          ? "Mensagem apagada para todos"
          : "Mensagem apagada no atendimento",
      );
      setDeleteDialog({ open: false, message: null, isDeleting: false });
      await Promise.all([refetch(), refetchConversation()]);
    } catch (err) {
      toast.error("Erro ao excluir mensagem", {
        description:
          err instanceof Error
            ? err.message
            : "Tente novamente em alguns instantes.",
      });
      setDeleteDialog((prev) => ({ ...prev, isDeleting: false }));
    }
  };

  const quickReplyItems = useMemo(
    () => buildQuickReplies(quickReplies),
    [quickReplies],
  );
  const selectedConversationVm = useMemo(() => {
    if (conversation) return toCrmConversationViewModel(conversation, messages);
    return selectedCard ?? null;
  }, [conversation, selectedCard, messages]);

  const handleOpenEditLead = useCallback(() => {
    if (!selectedConversationVm) return;
    setEditLeadForm({
      source:
        selectedConversationVm.sourceLabel === "Não informado"
          ? "Template de Evento"
          : selectedConversationVm.sourceLabel,
      campaign:
        selectedConversationVm.campaignLabel === "Não informado"
          ? ""
          : selectedConversationVm.campaignLabel,
      insurance:
        selectedConversationVm.insuranceLabel === "Não informado"
          ? ""
          : selectedConversationVm.insuranceLabel,
      interest:
        selectedConversationVm.interestLabel === "Não informado"
          ? ""
          : selectedConversationVm.interestLabel,
      leadScore:
        typeof selectedConversationVm.leadScore === "number"
          ? selectedConversationVm.leadScore
          : 50,
    });
    setEditLeadOpen(true);
  }, [selectedConversationVm]);

  const handleSaveLeadDetails = useCallback(async () => {
    if (!selectedId) return;
    setSavingLeadDetails(true);
    try {
      const currentMeta = (conversation?.metadata as Record<string, unknown>) || {};
      const updatedMeta: Record<string, unknown> = {
        ...currentMeta,
        source: editLeadForm.source.trim() || undefined,
        campaign: editLeadForm.campaign.trim() || undefined,
        insurance: editLeadForm.insurance.trim() || undefined,
        interest: editLeadForm.interest.trim() || undefined,
        leadScore:
          editLeadForm.leadScore !== undefined && !Number.isNaN(Number(editLeadForm.leadScore))
            ? Number(editLeadForm.leadScore)
            : undefined,
      };
      await patchConversation({ metadata: updatedMeta });
      toast.success("Detalhes do lead atualizados com sucesso!");
      setEditLeadOpen(false);
      refetch();
    } catch (err) {
      toast.error("Erro ao salvar detalhes do lead.");
    } finally {
      setSavingLeadDetails(false);
    }
  }, [selectedId, conversation?.metadata, editLeadForm, patchConversation, refetch]);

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
        if (window.confirm("Excluir conversa?")) {
          void handleDeleteConversation(selectedId);
        }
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

  const innerContent = (
    <div className="flex h-full min-h-0 flex-col bg-background w-full">
          <div className="z-10 border-b border-border bg-background">
            <div className="flex flex-col gap-3 px-4 sm:px-6 py-3 sm:py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center justify-between gap-3">
                <h1 className="flex items-center gap-2.5 text-lg sm:text-xl font-extrabold tracking-tight shrink-0">
                  CRM
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 dark:bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    WhatsApp conectado
                  </span>
                </h1>
                <div className="flex items-center gap-1.5 lg:hidden">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setNewConversationOpen(true)}
                    className="h-8 rounded-lg bg-primary px-2.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 shadow-2xs"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                  </Button>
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
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0 flex-1">
                {(Object.keys(pipelineLabels) as PipelineFilter[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPipelineFilter(key)}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-200",
                        pipelineFilter === key
                          ? "bg-primary text-primary-foreground shadow-2xs"
                          : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <span>{pipelineLabels[key]}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums transition-colors",
                          pipelineFilter === key
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-background/80 text-muted-foreground",
                        )}
                      >
                        {pipelineCounts[key]}
                      </span>
                    </button>
                  ),
                )}
              </div>
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setNewConversationOpen(true)}
                  className="h-9 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 shadow-2xs"
                >
                  <MessageSquarePlus className="mr-1.5 h-4 w-4" />
                  Nova conversa
                </Button>
                <div className="h-4 w-px bg-border/50 mx-0.5"></div>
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
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Settings className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border/60 px-4 sm:px-6 py-2">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Plataforma
                </span>
                {PLATFORM_FILTERS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlatformFilter(key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                      platformFilter === key
                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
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

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Templates
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInboxFilters((prev) => ({
                      ...prev,
                      templateFilter: prev.templateFilter === "only_templates" ? "all" : "only_templates",
                    }))
                  }
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                    inboxFilters.templateFilter === "only_templates"
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  De Template
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      inboxFilters.templateFilter === "only_templates"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {templateCounts.only_templates}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setInboxFilters((prev) => ({
                      ...prev,
                      templateFilter: prev.templateFilter === "templates_responded" ? "all" : "templates_responded",
                    }))
                  }
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                    inboxFilters.templateFilter === "templates_responded"
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  Responderam
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      inboxFilters.templateFilter === "templates_responded"
                        ? "bg-white/20 text-white"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {templateCounts.templates_responded}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setInboxFilters((prev) => ({
                      ...prev,
                      templateFilter: prev.templateFilter === "templates_no_response" ? "all" : "templates_no_response",
                    }))
                  }
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                    inboxFilters.templateFilter === "templates_no_response"
                      ? "border-amber-600 bg-amber-600 text-white shadow-2xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  Sem resposta
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      inboxFilters.templateFilter === "templates_no_response"
                        ? "bg-white/20 text-white"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {templateCounts.templates_no_response}
                  </span>
                </button>

                <div className="h-4 w-px bg-border/60 mx-0.5 hidden sm:block"></div>

                <button
                  type="button"
                  onClick={() =>
                    setInboxFilters((prev) => ({
                      ...prev,
                      hideUnresponsiveTemplates: !prev.hideUnresponsiveTemplates,
                    }))
                  }
                  title="Oculta contatos de template que ainda não responderam"
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                    inboxFilters.hideUnresponsiveTemplates
                      ? "border-slate-800 bg-slate-800 text-white dark:bg-slate-700 dark:border-slate-600 shadow-2xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {inboxFilters.hideUnresponsiveTemplates ? (
                    <EyeOff className="h-3 w-3 text-slate-200" />
                  ) : (
                    <Eye className="h-3 w-3 text-muted-foreground" />
                  )}
                  <span>Ocultar sem resposta</span>
                </button>
              </div>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 overflow-hidden bg-muted/20">
            <aside className={cn(
              "min-h-0 flex-col border-r border-border/50 bg-background/50 lg:w-[260px] xl:w-[280px] shrink-0",
              selectedId ? "hidden lg:flex" : "flex w-full",
            )}>
              <div className="p-3 sm:p-4">
                <div className="flex items-center gap-2.5 rounded-xl bg-muted/80 px-3.5 py-2 transition-colors focus-within:bg-muted focus-within:ring-2 focus-within:ring-primary/20">
                  <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Input
                    id="crm-search-input"
                    name="crmSearchInput"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar conversa ou paciente..."
                    className="h-auto border-0 bg-transparent p-0 text-[14px] shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/70"
                  />
                </div>
              </div>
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
                {!loading && filteredConversations.length === 0 && (
                  <div className="p-6 text-center text-sm text-muted-foreground">
                    Nenhuma conversa encontrada.
                  </div>
                )}
              </div>
            </aside>

            <section className={cn(
              "min-h-0 min-w-0 flex-1 flex-col bg-background",
              selectedId ? "flex" : "hidden lg:flex",
            )}>
              {selectedConversationVm ? (
                <>
                  <div className="flex items-center gap-2 sm:gap-3 border-b border-border bg-card px-3 sm:px-4 py-2.5 sm:py-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Voltar para conversas"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary lg:hidden shrink-0 -ml-1"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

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
                      <div className="truncate text-sm font-extrabold leading-tight">
                        {selectedConversationVm.name}
                      </div>
                      <div className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-muted-foreground">
                        {selectedConversationVm.phoneLabel ? (
                          <span className="truncate">{selectedConversationVm.phoneLabel}</span>
                        ) : null}
                        {selectedConversationVm.phoneLabel ? (
                          <span aria-hidden className="shrink-0">·</span>
                        ) : null}
                        <span
                          className={cn(
                            "truncate",
                            selectedConversationVm.presenceLabel ===
                              "Ativo agora" &&
                              "font-bold text-[hsl(142_60%_38%)]",
                          )}
                        >
                          {selectedConversationVm.presenceLabel}
                        </span>
                      </div>
                    </div>
                    <div className="ml-auto flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant={showQuickBooking ? "default" : "outline"}
                        onClick={() => setShowQuickBooking((prev) => !prev)}
                        className="h-8 text-xs font-semibold gap-1 px-2 sm:px-2.5 shadow-2xs shrink-0"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Horários</span>
                      </Button>

                      <button
                        type="button"
                        onClick={() => setMessageSearchOpen((prev) => !prev)}
                        aria-label="Buscar nesta conversa"
                        className={cn(
                          "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary shrink-0",
                          messageSearchOpen && "bg-secondary text-foreground",
                        )}
                      >
                        <Search className="h-4 w-4" />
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
                        className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 shrink-0"
                      >
                        <Phone className="h-4 w-4" />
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
                        title="Agendar consulta"
                        className="hidden sm:flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 shrink-0"
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLeadDetails((prev) => !prev)}
                        aria-label="Detalhes do lead"
                        title="Detalhes do lead"
                        className={cn(
                          "flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary transition-colors shrink-0",
                          showLeadDetails && "bg-secondary text-foreground font-bold",
                        )}
                      >
                        <Info className="h-4 w-4" />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary shrink-0"
                          >
                            <MoreVertical className="h-4 w-4" />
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
                      <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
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
                    <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2">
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

                  <div className="flex min-h-0 flex-1 flex-col bg-muted/20 px-5 py-4">
                    <div
                      ref={messagesScrollRef}
                      className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1"
                    >
                      {loadingConversation ? (
                        <div className="py-10 text-center text-sm text-muted-foreground">
                          Carregando conversa...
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
                              <div className="mb-3 self-center rounded-[10px] bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/50 px-3.5 py-2 text-center text-[11px] font-semibold text-sky-800 dark:text-sky-200 shadow-2xs">
                                <span className="inline-flex items-center gap-1.5 flex-wrap justify-center">
                                  <UserPlus className="h-[13px] w-[13px] text-sky-600 dark:text-sky-400" />
                                  <span>
                                    Lead capturado via{" "}
                                    <strong className="font-bold text-sky-950 dark:text-sky-100">
                                      {selectedConversationVm.sourceLabel}
                                    </strong>
                                    {selectedConversationVm.campaignLabel !==
                                    "Não informado"
                                      ? ` · ${selectedConversationVm.campaignLabel}`
                                      : ""}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={handleOpenEditLead}
                                    className="ml-1 inline-flex items-center text-[10px] underline hover:text-sky-950 dark:hover:text-white cursor-pointer font-medium opacity-85 hover:opacity-100 transition-opacity"
                                    title="Editar detalhes de captura do lead"
                                  >
                                    (alterar)
                                  </button>
                                </span>
                              </div>
                            ) : null;

                          if (isSystem) {
                            return (
                              <Fragment key={message.id}>
                                {daySeparator}
                                {leadBanner}
                                <div className="mx-auto max-w-[80%] rounded-[10px] bg-[hsl(211_100%_95%)] px-3 py-2 text-center text-[11px] font-semibold text-[hsl(211_100%_32%)]">
                                  <span className="inline-flex items-center gap-1">
                                    <StickyNote className="h-[13px] w-[13px]" />
                                    {text || "Nota interna adicionada"}
                                  </span>
                                </div>
                              </Fragment>
                            );
                          }

                          const isSearchHit = messageMatches.includes(
                            message.id,
                          );
                          const isCurrentSearchHit =
                            isSearchHit &&
                            messageMatches[messageMatchIndex] === message.id;

                          return (
                            <Fragment key={message.id}>
                              {daySeparator}
                              {leadBanner}
                              <div
                                ref={(node) => {
                                  messageRefs.current[message.id] = node;
                                }}
                              >
                                <MemoMessageBubble
                                  message={message}
                                  searchHit={isSearchHit}
                                  currentSearchHit={isCurrentSearchHit}
                                  isOutbound={isOutbound}
                                  isTemplate={isTemplate}
                                  isImage={isImage}
                                  mediaUrl={mediaUrl}
                                  text={text}
                                  timeLabel={getMessageTimeLabel(
                                    message.timestamp,
                                  )}
                                  isReplying={replyMessage?.id === message.id}
                                  isEditing={editingMessage?.id === message.id}
                                  channel={selectedConversationVm?.channel}
                                  contactName={selectedConversationVm?.name}
                                  onAcceptCollab={() => {
                                    handleDirectSend(
                                      "Olá! Aceitamos a proposta de colaboração no post do Instagram. Vamos seguir com a parceria!",
                                    );
                                    toast.success(
                                      "Confirmação enviada no Direct!",
                                    );
                                  }}
                                  onDeclineCollab={() => {
                                    handleDirectSend(
                                      "Olá! Agradecemos a proposta de colaboração, mas no momento não conseguiremos aceitar este post. Um abraço!",
                                    );
                                    toast.info("Recusa enviada no Direct!");
                                  }}
                                  onReplyCollab={(draft) => setComposer(draft)}
                                  onOpenCollabModal={(data) => {
                                    setIgModalData(data);
                                    setIgModalOpen(true);
                                  }}
                                  onOpenMenu={(event) => {
                                    event.preventDefault();
                                    const target =
                                      event.currentTarget.getBoundingClientRect();
                                    openMessageMenu(
                                      message,
                                      target.right,
                                      target.bottom + 4,
                                    );
                                  }}
                                  onContextMenu={(event) => {
                                    event.preventDefault();
                                    openMessageMenu(
                                      message,
                                      event.clientX,
                                      event.clientY,
                                    );
                                  }}
                                  onPointerDown={(event) => {
                                    if (event.pointerType === "mouse") return;
                                    clearLongPress();
                                    longPressTimerRef.current = setTimeout(
                                      () => {
                                        const target =
                                          event.currentTarget.getBoundingClientRect();
                                        openMessageMenu(
                                          message,
                                          target.left + target.width / 2,
                                          target.top +
                                            Math.min(target.height, 56),
                                        );
                                      },
                                      450,
                                    );
                                  }}
                                  onPointerUp={() => clearLongPress()}
                                  onPointerCancel={() => clearLongPress()}
                                  onPointerLeave={() => clearLongPress()}
                                />
                              </div>
                            </Fragment>
                          );
                        })
                      )}
                    </div>

                    {showQuickBooking && (
                      <div className="border-t border-border bg-card p-3 flex justify-center">
                        <QuickBookingCard
                          onSelectSlot={(slot) => {
                            handleDirectSend(
                              `Olá! Confirmando o interesse no horário de ${slot.fullLabel}. Podemos agendar?`,
                            );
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

                    <div className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar border-t border-border bg-card px-3 sm:px-4 py-2">
                      {quickReplyItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleQuickReply(item)}
                          className={cn(
                            "inline-flex shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                            item.prominent
                              ? "border-[hsl(142_50%_80%)] bg-[hsl(142_60%_95%)] text-[hsl(142_55%_30%)] shadow-2xs"
                              : "border-border bg-background text-muted-foreground hover:border-[hsl(142_50%_55%)] hover:text-[hsl(142_55%_30%)]",
                          )}
                        >
                          {item.prominent ? (
                            <Zap className="mr-1 h-3 w-3 shrink-0" />
                          ) : null}
                          {item.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-border bg-card px-3 sm:px-4 py-2">
                      <button
                        type="button"
                        onClick={() => void handleSummarize()}
                        disabled={aiBusy !== null}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-3 py-1 text-[11px] font-bold text-[hsl(211_80%_40%)] transition-colors hover:bg-[hsl(211_100%_94%)] disabled:opacity-60 shadow-2xs"
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        {aiBusy === "summary"
                          ? "Resumindo…"
                          : "Resumir conversa"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSuggestReply()}
                        disabled={aiBusy !== null}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-3 py-1 text-[11px] font-bold text-[hsl(211_80%_40%)] transition-colors hover:bg-[hsl(211_100%_94%)] disabled:opacity-60 shadow-2xs"
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        {aiBusy === "suggest" ? "Gerando…" : "Sugerir resposta"}
                      </button>
                    </div>

                    <div className="relative border-t border-border bg-card px-3 sm:px-4 py-2.5 sm:py-3 shrink-0">
                      {/* Floating Slash Quick Replies Menu */}
                      {showSlashMenu && slashFiltered.length > 0 && (
                        <div className="absolute bottom-full left-4 right-4 mb-2 z-50 rounded-xl border border-border bg-background shadow-lg overflow-hidden max-w-md">
                          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            <span>Respostas Rápidas (/)</span>
                            <span className="text-[9px]">
                              <kbd className="rounded bg-background px-1 py-0.5 border">↑↓</kbd> navegar ·{" "}
                              <kbd className="rounded bg-background px-1 py-0.5 border">Enter</kbd> escolher
                            </span>
                          </div>
                          <div className="max-h-48 overflow-y-auto divide-y divide-border/50">
                            {slashFiltered.map((qr, i) => (
                              <button
                                key={qr.id}
                                type="button"
                                className={cn(
                                  "w-full text-left px-3 py-2 transition-colors flex flex-col gap-0.5",
                                  i === slashIndex ? "bg-primary/10 text-primary" : "hover:bg-muted/50",
                                )}
                                onClick={() => applySlashReply(qr.content)}
                                onMouseEnter={() => setSlashIndex(i)}
                              >
                                <div className="font-bold text-xs">{qr.title}</div>
                                <div className="truncate text-[11px] text-muted-foreground">{qr.content}</div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Pending Attachment Preview (from paste or file upload) */}
                      {pendingAttachment && (
                        <div className="mb-2 flex items-center gap-2 rounded-xl border border-border bg-muted/60 p-2 text-xs">
                          <img
                            src={pendingAttachment.previewUrl}
                            alt="Preview do anexo"
                            className="h-12 w-12 rounded-lg object-cover border border-border shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold truncate">{pendingAttachment.name}</div>
                            <div className="text-[10px] text-muted-foreground">
                              Pronto para envio. Digite uma legenda e pressione Enter.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPendingAttachment(null)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground shrink-0"
                            title="Remover anexo"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-end gap-2 sm:gap-3">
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
                          className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-50 shrink-0 mb-0.5"
                        >
                          <Paperclip className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                        <div className="flex-1 min-w-0 rounded-[22px] bg-muted/60 px-3 sm:px-4 py-1 sm:py-1.5 focus-within:bg-muted/80 transition-colors">
                          {editingMessage ? (
                            <div className="mb-1.5 flex items-start justify-between gap-2 rounded-xl bg-primary/10 border border-primary/20 px-2.5 py-1.5 animate-in fade-in duration-200">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.05em] text-primary">
                                  <Edit3 className="h-3 w-3 shrink-0" />
                                  <span>Editando mensagem</span>
                                </div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {getMessageText(editingMessage.content) || "[mensagem]"}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="text-[10px] font-bold text-muted-foreground transition-colors hover:text-foreground shrink-0 cursor-pointer"
                                title="Cancelar edição (Esc)"
                              >
                                cancelar (Esc)
                              </button>
                            </div>
                          ) : replyMessage ? (
                            <div className="mb-1.5 flex items-start justify-between gap-2 rounded-xl bg-background/85 px-2.5 py-1.5">
                              <div className="min-w-0">
                                <div className="text-[9px] font-extrabold uppercase tracking-[0.05em] text-primary">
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
                                className="text-[10px] font-bold text-muted-foreground transition-colors hover:text-foreground shrink-0"
                              >
                                limpar
                              </button>
                            </div>
                          ) : null}
                          <div className="flex items-end gap-2">
                            <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0 mb-1"
                                  title="Inserir emoji"
                                >
                                  <Smile className="h-4 w-4" />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent
                                side="top"
                                align="start"
                                className="w-72 sm:w-80 p-2 shadow-xl border border-border bg-background rounded-2xl max-h-72 overflow-y-auto z-50"
                              >
                                <div className="space-y-2">
                                  {EMOJI_CATEGORIES.map((cat) => (
                                    <div key={cat.name}>
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1 mb-1">
                                        {cat.name}
                                      </div>
                                      <div className="grid grid-cols-8 gap-1">
                                        {cat.emojis.map((emoji) => (
                                          <button
                                            key={emoji}
                                            type="button"
                                            onClick={() => handleInsertEmoji(emoji)}
                                            className="h-8 w-8 text-base rounded hover:bg-muted flex items-center justify-center transition-transform hover:scale-125"
                                          >
                                            {emoji}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </PopoverContent>
                            </Popover>
                            <Textarea
                              ref={composerRef}
                              value={composer}
                              onChange={handleComposerChange}
                              onKeyDown={handleComposerKeyDown}
                              onPaste={handleComposerPaste}
                              rows={1}
                              placeholder={
                                editingMessage
                                  ? "Edite sua mensagem... (Enter para salvar, Esc para cancelar)"
                                  : "Escreva uma mensagem... (Shift+Enter para nova linha, / para respostas rápidas)"
                              }
                              className="w-full resize-none border-none bg-transparent py-1.5 px-0 text-[13px] leading-relaxed outline-none shadow-none focus-visible:ring-0 placeholder:text-muted-foreground min-h-[36px] max-h-[140px] overflow-y-auto"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary shrink-0 mb-0.5"
                          title="Gravação de áudio"
                        >
                          <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSend()}
                          disabled={(!composer.trim() && !pendingAttachment) || sending}
                          title={
                            editingMessage
                              ? "Salvar alteração (Enter)"
                              : "Enviar mensagem (Enter)"
                          }
                          className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 shrink-0 shadow-2xs mb-0.5 transition-transform active:scale-95"
                        >
                          {editingMessage ? (
                            <Check className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          ) : (
                            <Send className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Selecione uma conversa para continuar.
                </div>
              )}
            </section>

            {/* Mobile Backdrop when lead details is open */}
            {showLeadDetails && selectedConversationVm && (
              <div
                className="fixed inset-0 z-30 bg-black/40 lg:hidden"
                onClick={() => setShowLeadDetails(false)}
              />
            )}

            {/* Column 3: Lead Details Panel */}
            <aside className={cn(
              "min-h-0 flex-col overflow-y-auto border-l border-border bg-card/50 transition-all duration-200 shrink-0",
              showLeadDetails
                ? "fixed inset-y-0 right-0 z-40 w-full max-w-[320px] bg-background shadow-2xl flex lg:static lg:w-[260px] xl:w-[280px] lg:shadow-none"
                : "hidden",
            )}>
              {selectedConversationVm ? (
                <>
                  <div className="flex items-center justify-between border-b border-border px-4 py-3 lg:hidden shrink-0">
                    <span className="text-sm font-bold">Detalhes do Lead</span>
                    <button
                      type="button"
                      onClick={() => setShowLeadDetails(false)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                      aria-label="Fechar detalhes"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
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
                    <div className="truncate text-base font-extrabold">
                      {selectedConversationVm.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">
                      {selectedConversationVm.phoneLabel}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5">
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
                        className="h-auto flex-col gap-1 rounded-xl px-1.5 py-2 text-[10px] font-bold"
                      >
                        <UserPlus className="h-4 w-4" />
                        <span className="truncate">
                          {selectedConversationVm.patientId
                            ? "Ver paciente"
                            : "Criar paciente"}
                        </span>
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
                        className="h-auto flex-col gap-1 rounded-xl px-1.5 py-2 text-[10px] font-bold"
                      >
                        <CalendarPlus className="h-4 w-4" />
                        <span className="truncate">Agendar</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setNoteDraft("");
                          setNoteOpen(true);
                        }}
                        className="h-auto flex-col gap-1 rounded-xl px-1.5 py-2 text-[10px] font-bold"
                      >
                        <StickyNote className="h-4 w-4" />
                        <span className="truncate">Nota</span>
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
                              index <=
                                selectedConversationVm.stage.progressIndex &&
                                "bg-primary",
                            )}
                          />
                        ))}
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-0.5 text-[8px] sm:text-[9px] font-bold text-muted-foreground text-center">
                        {progressLabels.map((label, index) => (
                          <span
                            key={`${label}-${index}`}
                            className={cn(
                              "truncate leading-tight px-0.5",
                              index ===
                                selectedConversationVm.stage.progressIndex &&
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
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
                          Detalhes do lead
                        </h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px] font-bold text-primary hover:bg-primary/10 gap-1 rounded-md"
                          onClick={handleOpenEditLead}
                          title="Editar origem, campanha e detalhes do lead"
                        >
                          <Edit3 className="h-3 w-3" />
                          Editar
                        </Button>
                      </div>
                      {selectedConversationVm.channel === "instagram" && (
                        <div className="mb-3.5 overflow-hidden rounded-2xl border border-primary/20 bg-primary/5 p-3 shadow-xs">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 font-bold text-xs">
                              <Instagram className="h-4 w-4 text-primary shrink-0" />
                              <span>Perfil do Instagram</span>
                            </div>
                            <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 shrink-0">
                              Direct
                            </span>
                          </div>
                          <div className="text-xs space-y-1.5">
                            <div className="flex items-center justify-between font-medium border-b border-border/40 pb-1">
                              <span className="text-muted-foreground shrink-0">
                                Handle IG:
                              </span>
                              <span className="font-bold text-foreground truncate ml-2">
                                {selectedConversationVm.instagramHandle ||
                                  "@instagram_user"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between font-medium border-b border-border/40 pb-1">
                              <span className="text-muted-foreground shrink-0">
                                Interações:
                              </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400 truncate ml-2">
                                1 Collab · 2 Stories
                              </span>
                            </div>
                            <a
                              href={`https://instagram.com/${(selectedConversationVm.instagramHandle || "").replace(/^@/, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 flex items-center justify-center gap-1 rounded-xl bg-primary px-2.5 py-1.5 text-[11px] font-bold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors"
                            >
                              <Instagram className="h-3.5 w-3.5 shrink-0" />
                              Ver Perfil no Instagram
                            </a>
                          </div>
                        </div>
                      )}
                      <div className="space-y-2 text-xs">
                        {typeof selectedConversationVm.leadScore ===
                        "number" ? (
                          <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                            <span className="font-semibold text-muted-foreground shrink-0">
                              Lead score
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-extrabold shrink-0",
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
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Origem
                          </span>
                          <span
                            onClick={handleOpenEditLead}
                            title="Clique para editar detalhes de captura"
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold shrink-0 cursor-pointer hover:opacity-85 transition-opacity",
                              selectedConversationVm.sourceLabel
                                .toLowerCase()
                                .includes("evento")
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                                : selectedConversationVm.sourceLabel
                                      .toLowerCase()
                                      .includes("template") ||
                                    selectedConversationVm.sourceLabel
                                      .toLowerCase()
                                      .includes("whatsapp")
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                                  : selectedConversationVm.sourceLabel
                                        .toLowerCase()
                                        .includes("instagram")
                                    ? "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20"
                                    : selectedConversationVm.sourceLabel
                                          .toLowerCase()
                                          .includes("site")
                                      ? "bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20"
                                      : "bg-secondary text-foreground border border-border/50",
                            )}
                          >
                            {selectedConversationVm.sourceLabel
                              .toLowerCase()
                              .includes("evento") ? (
                              <Sparkles className="h-[11px] w-[11px]" />
                            ) : selectedConversationVm.sourceLabel
                                .toLowerCase()
                                .includes("instagram") ? (
                              <Instagram className="h-[11px] w-[11px]" />
                            ) : selectedConversationVm.sourceLabel
                                .toLowerCase()
                                .includes("site") ? (
                              <Globe className="h-[11px] w-[11px]" />
                            ) : selectedConversationVm.sourceLabel
                                .toLowerCase()
                                .includes("template") ? (
                              <Send className="h-[11px] w-[11px]" />
                            ) : (
                              <TagIcon className="h-[11px] w-[11px]" />
                            )}
                            <span className="truncate max-w-[120px]">
                              {selectedConversationVm.sourceLabel}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Campanha
                          </span>
                          <span
                            onClick={handleOpenEditLead}
                            title="Clique para editar"
                            className="font-bold truncate max-w-[130px] text-right ml-2 cursor-pointer hover:underline"
                          >
                            {selectedConversationVm.campaignLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Convênio
                          </span>
                          <span
                            onClick={handleOpenEditLead}
                            title="Clique para editar"
                            className="font-bold truncate max-w-[130px] text-right ml-2 cursor-pointer hover:underline"
                          >
                            {selectedConversationVm.insuranceLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Interesse
                          </span>
                          <span
                            onClick={handleOpenEditLead}
                            title="Clique para editar"
                            className="font-bold truncate max-w-[130px] text-right ml-2 cursor-pointer hover:underline"
                          >
                            {selectedConversationVm.interestLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-border/50 py-1.5">
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Primeiro contato
                          </span>
                          <span className="font-bold truncate max-w-[130px] text-right ml-2">
                            {selectedConversationVm.firstContactLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1.5">
                          <span className="font-semibold text-muted-foreground shrink-0">
                            Responsável
                          </span>
                          <span className="font-bold truncate max-w-[130px] text-right ml-2">
                            {selectedConversationVm.ownerLabel}
                          </span>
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
                          className="inline-flex items-center gap-1 rounded-full border border-[hsl(211_90%_85%)] bg-[hsl(211_100%_97%)] px-2 py-0.5 text-[10px] font-bold text-[hsl(211_80%_40%)] hover:bg-[hsl(211_100%_94%)] disabled:opacity-60 shrink-0"
                        >
                          <Sparkles className="h-3 w-3 shrink-0" />
                          {aiBusy === "nextaction"
                            ? "Gerando…"
                            : "Sugerir (IA)"}
                        </button>
                      </div>
                      <div className="rounded-[10px] border border-[hsl(28_80%_85%)] bg-[hsl(28_92%_95%)] px-3 py-3">
                        <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.05em] text-[hsl(25_70%_38%)]">
                          <Clock3 className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {aiNextAction
                              ? "Próxima ação (IA)"
                              : selectedConversationVm.nextActionTitle}
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-bold text-[hsl(25_60%_25%)] break-words">
                          {aiNextAction ??
                            selectedConversationVm.nextActionBody}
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
                            className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-foreground transition-colors hover:bg-destructive/10 hover:text-destructive shrink-0"
                          >
                            #{tag.name}
                          </button>
                        ))}
                        {availableTagOptions.length > 0 && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="rounded-full px-2.5 py-1 text-[11px] font-bold text-primary shrink-0"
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
              )}
            </aside>
          </div>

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
            {(() => {
              const msg = messageMenu.message;
              const isOutbound = msg.direction === "outbound";
              const isDeleted = Boolean(
                msg.deletedAt || msg.status === "deleted",
              );
              if (isDeleted) return null;

              const msgTime = msg.timestamp
                ? new Date(msg.timestamp).getTime()
                : Date.now();
              const canEdit =
                isOutbound && Date.now() - msgTime < 15 * 60 * 1000;

              return (
                <>
                  <div className="my-1 border-t border-border/60" />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleEditMessage(msg)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left transition-colors hover:bg-secondary cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4 text-muted-foreground" />
                      Editar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenDeleteDialog(msg)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-left text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Excluir
                  </button>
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
                void handleDeleteConversation(conversationMenu.conversationId)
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

        {/* Modal: Editar Detalhes do Lead */}
        <Dialog open={editLeadOpen} onOpenChange={setEditLeadOpen}>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <Edit3 className="h-4 w-4 text-primary" />
                Editar Detalhes do Lead
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Ajuste a origem de captura, campanha, convênio e interesse deste contato.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2 text-xs">
              <div>
                <label className="mb-1.5 block font-bold text-foreground">
                  Origem / Canal de Captura
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {[
                    "Template de Evento",
                    "Template WhatsApp",
                    "Instagram Direct",
                    "Instagram Ads",
                    "Site Oficial",
                    "Indicação",
                    "Google Ads",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setEditLeadForm((prev) => ({
                          ...prev,
                          source: preset,
                          campaign:
                            preset === "Template de Evento" && !prev.campaign
                              ? "Evento"
                              : prev.campaign,
                        }));
                      }}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer border",
                        editLeadForm.source === preset
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/60 text-muted-foreground border-transparent hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      {preset === "Template de Evento" && "🎟️ "}
                      {preset === "Template WhatsApp" && "💬 "}
                      {preset === "Instagram Direct" && "📸 "}
                      {preset === "Instagram Ads" && "📢 "}
                      {preset === "Site Oficial" && "🌐 "}
                      {preset === "Indicação" && "👥 "}
                      {preset === "Google Ads" && "🔍 "}
                      {preset}
                    </button>
                  ))}
                </div>
                <Input
                  value={editLeadForm.source}
                  onChange={(e) =>
                    setEditLeadForm((prev) => ({ ...prev, source: e.target.value }))
                  }
                  placeholder="Ex: Template de Evento, Instagram Ads..."
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-foreground">
                  Nome da Campanha / Evento
                </label>
                <Input
                  value={editLeadForm.campaign}
                  onChange={(e) =>
                    setEditLeadForm((prev) => ({ ...prev, campaign: e.target.value }))
                  }
                  placeholder="Ex: Evento Juventus, Reativação de Evento, Corrida 2026..."
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block font-bold text-foreground">
                    Convênio
                  </label>
                  <Input
                    value={editLeadForm.insurance}
                    onChange={(e) =>
                      setEditLeadForm((prev) => ({ ...prev, insurance: e.target.value }))
                    }
                    placeholder="Ex: Particular, Bradesco..."
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-bold text-foreground">
                    Lead Score (0 a 100)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={editLeadForm.leadScore}
                    onChange={(e) =>
                      setEditLeadForm((prev) => ({
                        ...prev,
                        leadScore: Number(e.target.value) || 0,
                      }))
                    }
                    placeholder="50"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-foreground">
                  Interesse / Queixa Principal
                </label>
                <Input
                  value={editLeadForm.interest}
                  onChange={(e) =>
                    setEditLeadForm((prev) => ({ ...prev, interest: e.target.value }))
                  }
                  placeholder="Ex: Fisioterapia Esportiva, Avaliação de Joelho..."
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditLeadOpen(false)}
                disabled={savingLeadDetails}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveLeadDetails()}
                disabled={savingLeadDetails}
              >
                {savingLeadDetails ? "Salvando..." : "Salvar alterações"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <DeleteMessageDialog
          open={deleteDialog.open}
          onOpenChange={(open) =>
            setDeleteDialog((prev) => ({ ...prev, open }))
          }
          message={deleteDialog.message}
          onConfirm={handleConfirmDelete}
          isDeleting={deleteDialog.isDeleting}
        />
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
