import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BellRing,
  Bot,
  CheckCircle2,
  Hash,
  LayoutTemplate,
  Loader2,
  MessageSquareText,
  Plug,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
  Zap,
} from "lucide-react";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  createQuickReplyRow,
  createTag,
  deleteQuickReply,
  deleteTag,
  deleteTemplate,
  fetchAutomationLog,
  fetchCrmSettings,
  fetchQuickReplies,
  fetchTags,
  fetchTemplates,
  sendTestMessage,
  syncTemplatesWithMeta,
  updateCrmSettings,
  updateQuickReply,
  type AutomationLogEntry,
  type ConciergeConfig,
  type ConciergeIntent,
  type CrmSettings,
  type FunnelStage,
  type QuickReplyRow,
  type ReminderConfig,
  type Tag,
  type Template,
} from "@/services/whatsapp-api";
import { cn } from "@/lib/utils";
import { TemplateBuilderDialog } from "@/components/crm/TemplateBuilderDialog";

// Espelho client-side de computeReminderSendAt (apenas para o preview da aba Lembretes).
function previewReminderSendAt(apptDateStr: string, apptTimeStr: string, cfg: ReminderConfig): Date {
  const apptHour = Number(apptTimeStr.slice(0, 2));
  const apptMinute = Number(apptTimeStr.slice(3, 5)) || 0;
  const localToUtc = (dateStr: string, h: number, m: number) =>
    Date.parse(`${dateStr}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`) -
    cfg.tzOffsetMinutes * 60_000;

  if (cfg.sendTimingMode === "fixed_time") {
    const band = cfg.bands?.find((b) => apptHour >= b.fromHour && apptHour <= b.toHour);
    if (band) {
      const ms = Date.parse(`${apptDateStr}T00:00:00Z`) + band.sendDayOffset * 86_400_000;
      const d = new Date(ms).toISOString().slice(0, 10);
      return new Date(localToUtc(d, band.sendHour, band.sendMinute));
    }
    const dayOffset = typeof cfg.preferredSendDayOffset === "number" ? cfg.preferredSendDayOffset : -1;
    const hour = typeof cfg.preferredSendHour === "number" ? cfg.preferredSendHour : 9;
    const minute = typeof cfg.preferredSendMinute === "number" ? cfg.preferredSendMinute : 0;
    const ms = Date.parse(`${apptDateStr}T00:00:00Z`) + dayOffset * 86_400_000;
    const d = new Date(ms).toISOString().slice(0, 10);
    return new Date(localToUtc(d, hour, minute));
  }

  const band = cfg.bands.find((b) => apptHour >= b.fromHour && apptHour <= b.toHour);
  if (band) {
    const ms = Date.parse(`${apptDateStr}T00:00:00Z`) + band.sendDayOffset * 86_400_000;
    const d = new Date(ms).toISOString().slice(0, 10);
    return new Date(localToUtc(d, band.sendHour, band.sendMinute));
  }
  return new Date(localToUtc(apptDateStr, apptHour, apptMinute) - cfg.defaultHoursBefore * 3_600_000);
}

function fmtSendAt(d: Date, tzOffsetMinutes: number): string {
  // Renderiza no fuso da clínica
  const shifted = new Date(d.getTime() + tzOffsetMinutes * 60_000);
  const wd = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][shifted.getUTCDay()];
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mi = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${wd} ${dd}/${mm} às ${hh}:${mi}`;
}

const INTENT_LABELS: Record<ConciergeIntent, string> = {
  scheduling: "Agendamento",
  information: "Informação / dúvida",
  urgent: "Urgência",
  other: "Outros",
};

const TONE_LABELS: Record<ConciergeConfig["greetingTone"], string> = {
  acolhedor: "Acolhedor",
  direto: "Direto",
  formal: "Formal",
};

const AVAILABILITY_SCOPE_LABELS: Record<ConciergeConfig["availabilityScope"], string> = {
  organization: "Agenda da clínica",
  public_profile: "Perfil público específico",
};

const AUTOMATION_TEMPLATE_LABELS: Record<string, string> = {
  boas_vindas_paciente: "Boas-vindas",
  feedback_atendimento: "Feedback do atendimento",
  avaliacao_google: "Avaliação no Google",
  lembrete_exercicios_v1: "Lembrete de exercícios",
};

const TEMPLATE_STATUS_BADGE: Record<string, { label: string; className: string }> = {
  APPROVED: { label: "Aprovado", className: "bg-[hsl(142_70%_94%)] text-[hsl(142_60%_28%)]" },
  PENDING: { label: "Em análise", className: "bg-amber-100 text-amber-800" },
  REJECTED: { label: "Rejeitado", className: "bg-destructive/10 text-destructive" },
  PAUSED: { label: "Pausado", className: "bg-muted text-muted-foreground" },
  DISABLED: { label: "Desativado", className: "bg-muted text-muted-foreground" },
  ACTIVE: { label: "Ativo (local)", className: "bg-muted text-muted-foreground" },
};

function formatLogTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function FieldRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-2.5 text-sm last:border-none">
      <span className="font-medium text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

export default function CrmWhatsAppSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<CrmSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [concierge, setConcierge] = useState<ConciergeConfig | null>(null);
  const [funnel, setFunnel] = useState<FunnelStage[]>([]);
  const [reminders, setReminders] = useState<ReminderConfig | null>(null);
  const [automationsEnabled, setAutomationsEnabled] = useState(false);
  const [routing, setRouting] = useState<{
    enabled: boolean;
    strategy: "round_robin" | "least_busy";
  }>({ enabled: false, strategy: "round_robin" });
  const [automationLog, setAutomationLog] = useState<AutomationLogEntry[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  const [testNumber, setTestNumber] = useState("");
  const [testing, setTesting] = useState(false);

  const [quickReplies, setQuickReplies] = useState<QuickReplyRow[]>([]);
  const [newQrTitle, setNewQrTitle] = useState("");
  const [newQrContent, setNewQrContent] = useState("");

  const [tags, setTags] = useState<Tag[]>([]);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#0A84FF");

  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setTemplatesLoading(true);
    try {
      setTemplates(await fetchTemplates());
    } catch {
      toast({ variant: "destructive", title: "Não foi possível carregar os templates" });
    } finally {
      setTemplatesLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const handleSyncTemplates = async () => {
    setSyncing(true);
    try {
      await syncTemplatesWithMeta();
      await loadTemplates();
      toast({ title: "Status sincronizado com a Meta" });
    } catch {
      toast({ variant: "destructive", title: "Falha ao sincronizar com a Meta" });
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await deleteTemplate(id);
      await loadTemplates();
      toast({ title: "Template removido" });
    } catch {
      toast({ variant: "destructive", title: "Falha ao remover o template" });
    } finally {
      setConfirmDeleteId(null);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchCrmSettings(), fetchQuickReplies(), fetchTags()])
      .then(([cfg, qrs, tgs]) => {
        if (!active) return;
        setSettings(cfg);
        setConcierge(cfg.concierge);
        setFunnel(cfg.funnel);
        setReminders(cfg.reminders);
        setAutomationsEnabled(cfg.automationsEnabled);
        if (cfg.routing) setRouting(cfg.routing);
        setQuickReplies((qrs as unknown as QuickReplyRow[]) ?? []);
        setTags((tgs as Tag[]) ?? []);
      })
      .catch(() => toast({ title: "Falha ao carregar configurações", variant: "destructive" }))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [toast]);

  const loadAutomationLog = useCallback(async () => {
    setLogLoading(true);
    try {
      setAutomationLog(await fetchAutomationLog());
    } catch {
      // best-effort — não bloqueia a tela
    } finally {
      setLogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAutomationLog();
  }, [loadAutomationLog]);

  const dirty = useMemo(() => {
    if (!settings || !concierge) return false;
    return (
      JSON.stringify(concierge) !== JSON.stringify(settings.concierge) ||
      JSON.stringify(funnel) !== JSON.stringify(settings.funnel) ||
      JSON.stringify(reminders) !== JSON.stringify(settings.reminders) ||
      automationsEnabled !== settings.automationsEnabled ||
      JSON.stringify(routing) !== JSON.stringify(settings.routing)
    );
  }, [settings, concierge, funnel, reminders, automationsEnabled, routing]);

  const handleSave = async () => {
    if (!concierge || !dirty) return;

    const normalizedConcierge: ConciergeConfig = {
      ...concierge,
      availabilityProfileSlug: concierge.availabilityProfileSlug.trim(),
    };

    if (
      normalizedConcierge.availabilityAutoReply &&
      normalizedConcierge.availabilityScope === "public_profile" &&
      !normalizedConcierge.availabilityProfileSlug
    ) {
      toast({
        title: "Informe o slug do perfil público",
        description: "Para usar um perfil público específico, preencha o slug do agendamento.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const saved = await updateCrmSettings({
        concierge: normalizedConcierge,
        funnel,
        reminders: reminders ?? undefined,
        automationsEnabled,
        routing,
      });
      setSettings((prev) =>
        prev
          ? {
              ...prev,
              concierge: saved.concierge,
              funnel: saved.funnel,
              reminders: saved.reminders,
              automationsEnabled: saved.automationsEnabled,
              routing: saved.routing,
            }
          : prev,
      );
      setReminders(saved.reminders);
      setAutomationsEnabled(saved.automationsEnabled);
      setConcierge(saved.concierge);
      if (saved.routing) setRouting(saved.routing);
      toast({ title: "Configurações salvas" });
    } catch {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggleApprovalIntent = (intent: ConciergeIntent) => {
    setConcierge((prev) => {
      if (!prev) return prev;
      const has = prev.approvalIntents.includes(intent);
      return {
        ...prev,
        approvalIntents: has
          ? prev.approvalIntents.filter((i) => i !== intent)
          : [...prev.approvalIntents, intent],
      };
    });
  };

  const handleTest = async () => {
    const digits = testNumber.replace(/\D/g, "");
    if (digits.length < 10) {
      toast({ title: "Informe um número válido com DDD", variant: "destructive" });
      return;
    }
    setTesting(true);
    try {
      const res = await sendTestMessage(digits);
      toast({
        title: res.accepted ? "Mensagem de teste enviada" : "Envio recusado pela Meta",
        description: res.accepted
          ? "Confira o WhatsApp do número informado."
          : "Verifique o número e a conta na Meta.",
        variant: res.accepted ? "default" : "destructive",
      });
    } catch {
      toast({ title: "Falha ao enviar teste", variant: "destructive" });
    } finally {
      setTesting(false);
    }
  };

  const handleAddQuickReply = async () => {
    if (!newQrTitle.trim() || !newQrContent.trim()) return;
    try {
      const created = await createQuickReplyRow({
        title: newQrTitle.trim(),
        content: newQrContent.trim(),
      });
      setQuickReplies((prev) => [...prev, created]);
      setNewQrTitle("");
      setNewQrContent("");
    } catch {
      toast({ title: "Erro ao criar resposta rápida", variant: "destructive" });
    }
  };

  const handleDeleteQuickReply = async (id: string) => {
    try {
      await deleteQuickReply(id);
      setQuickReplies((prev) => prev.filter((q) => q.id !== id));
    } catch {
      toast({ title: "Erro ao remover", variant: "destructive" });
    }
  };

  const handleSaveQuickReply = async (qr: QuickReplyRow) => {
    try {
      await updateQuickReply(qr.id, { title: qr.title, content: qr.content });
      toast({ title: "Resposta atualizada" });
    } catch {
      toast({ title: "Erro ao atualizar", variant: "destructive" });
    }
  };

  const handleAddTag = async () => {
    if (!newTagName.trim()) return;
    try {
      const created = (await createTag(newTagName.trim(), newTagColor)) as Tag;
      setTags((prev) => [...prev, created]);
      setNewTagName("");
    } catch {
      toast({ title: "Erro ao criar etiqueta", variant: "destructive" });
    }
  };

  const handleDeleteTag = async (id: string) => {
    try {
      await deleteTag(id);
      setTags((prev) => prev.filter((t) => t.id !== id));
    } catch {
      toast({ title: "Erro ao remover etiqueta", variant: "destructive" });
    }
  };

  return (
    <PageLayout>
      <PageContainer>
        <div className="mb-4 flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" className="h-9 w-9">
            <Link to="/crm-whatsapp" aria-label="Voltar ao CRM">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <PageHeader
            title="Configurações · CRM·WhatsApp"
            subtitle="Conexão, AI Concierge, respostas rápidas e funil"
          />
        </div>

        {loading || !concierge ? (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Carregando…
          </div>
        ) : (
          <Tabs defaultValue="conexao" className="w-full">
            <TabsList className="mb-6 flex flex-wrap">
              <TabsTrigger value="conexao" className="gap-1.5">
                <Plug className="h-4 w-4" /> Conexão
              </TabsTrigger>
              <TabsTrigger value="concierge" className="gap-1.5">
                <Bot className="h-4 w-4" /> AI Concierge
              </TabsTrigger>
              <TabsTrigger value="respostas" className="gap-1.5">
                <MessageSquareText className="h-4 w-4" /> Respostas rápidas
              </TabsTrigger>
              <TabsTrigger value="templates" className="gap-1.5">
                <LayoutTemplate className="h-4 w-4" /> Templates
              </TabsTrigger>
              <TabsTrigger value="funil" className="gap-1.5">
                <Hash className="h-4 w-4" /> Funil + Etiquetas
              </TabsTrigger>
              <TabsTrigger value="lembretes" className="gap-1.5">
                <BellRing className="h-4 w-4" /> Lembretes
              </TabsTrigger>
              <TabsTrigger value="automacoes" className="gap-1.5">
                <Zap className="h-4 w-4" /> Automações
              </TabsTrigger>
            </TabsList>

            {/* ── Conexão ── */}
            <TabsContent value="conexao">
              <div className="max-w-2xl space-y-6">
                <div className="rounded-xl border border-border bg-card p-5">
                  <div className="mb-3 flex items-center gap-2">
                    {settings?.connection.connected ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[hsl(142_70%_94%)] px-2.5 py-1 text-xs font-bold text-[hsl(142_60%_28%)]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Conectado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-bold text-destructive">
                        <XCircle className="h-3.5 w-3.5" /> Não conectado
                      </span>
                    )}
                  </div>
                  <FieldRow label="Número" value={settings?.connection.phoneNumber ?? "—"} />
                  <FieldRow label="Phone Number ID" value={settings?.connection.phoneNumberId ?? "—"} />
                  <FieldRow
                    label="WhatsApp Business Account"
                    value={settings?.connection.businessAccountId ?? "—"}
                  />
                  <FieldRow
                    label="Webhook"
                    value={
                      <span className="max-w-[280px] truncate text-xs font-mono text-muted-foreground">
                        {settings?.connection.webhookUrl}
                      </span>
                    }
                  />
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-1 text-sm font-bold">Enviar mensagem de teste</h3>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Envia o template <code>hello_world</code> para validar a entrega.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={testNumber}
                      onChange={(e) => setTestNumber(e.target.value)}
                      placeholder="Ex.: 11 99999-0000"
                    />
                    <Button onClick={handleTest} disabled={testing}>
                      {testing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="ml-1.5">Enviar</span>
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ── AI Concierge ── */}
            <TabsContent value="concierge">
              <div className="max-w-2xl space-y-6">
                {/* ── Motor de IA Geral ── */}
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-bold">Motor de IA Geral</Label>
                      <p className="text-xs text-muted-foreground">
                        Chave mestra do assistente virtual (triagem e respostas automáticas).
                      </p>
                    </div>
                    <Switch
                      checked={concierge.enabled}
                      onCheckedChange={(v) => setConcierge({ ...concierge, enabled: v })}
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-bold">Tom da saudação</Label>
                    <Select
                      value={concierge.greetingTone}
                      onValueChange={(v) =>
                        setConcierge({ ...concierge, greetingTone: v as ConciergeConfig["greetingTone"] })
                      }
                    >
                      <SelectTrigger className="mt-1.5 w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(TONE_LABELS) as ConciergeConfig["greetingTone"][]).map((t) => (
                          <SelectItem key={t} value={t}>
                            {TONE_LABELS[t]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* ── Canais de Atendimento por Plataforma (Ativação Independente) ── */}
                <div className="space-y-3">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">Ativação por Plataforma</h3>
                    <p className="text-xs text-muted-foreground">
                      Ligue ou desligue o Concierge individualmente em cada canal de atendimento.
                    </p>
                  </div>

                  {/* 🟢 WhatsApp */}
                  <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 font-bold text-sm">
                          💬
                        </div>
                        <div>
                          <Label className="text-sm font-bold">Concierge WhatsApp</Label>
                          <p className="text-xs text-muted-foreground">
                            Responda automaticamente a novos pacientes e leads recebidos no WhatsApp.
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={concierge.autoReplyNewLeads}
                        onCheckedChange={(v) => setConcierge({ ...concierge, autoReplyNewLeads: v })}
                      />
                    </div>
                  </div>

                  {/* 📸 Instagram */}
                  <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 font-bold text-sm">
                          📸
                        </div>
                        <div>
                          <Label className="text-sm font-bold">Concierge Instagram</Label>
                          <p className="text-xs text-muted-foreground">
                            Responda a dúvidas em Direct Messages (DMs) do Instagram.
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={concierge.instagramAutoReply}
                        onCheckedChange={(v) => setConcierge({ ...concierge, instagramAutoReply: v })}
                      />
                    </div>
                    {concierge.instagramAutoReply && (
                      <div className="flex items-center gap-3 pt-1 border-t border-border/50">
                        <Label className="text-sm">Atraso para resposta:</Label>
                        <Input
                          type="number"
                          min={0}
                          max={120}
                          value={concierge.instagramReplyDelayMinutes}
                          onChange={(e) =>
                            setConcierge({
                              ...concierge,
                              instagramReplyDelayMinutes: Number(e.target.value) || 0,
                            })
                          }
                          className="w-20"
                        />
                        <span className="text-xs text-muted-foreground">
                          minutos (dá tempo do atendente humano responder 1º)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 🌐 Chat do Site (Webchat) */}
                  <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 font-bold text-sm">
                          🌐
                        </div>
                        <div>
                          <Label className="text-sm font-bold">Concierge Chat do Site (Webchat)</Label>
                          <p className="text-xs text-muted-foreground">
                            Responda dúvidas no widget do site e direcione interessados para o WhatsApp.
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={concierge.webchatAutoReply !== false}
                        onCheckedChange={(v) => setConcierge({ ...concierge, webchatAutoReply: v })}
                      />
                    </div>
                    {concierge.webchatAutoReply !== false && (
                      <div className="flex items-center gap-3 pt-1 border-t border-border/50">
                        <Label className="text-sm">Atraso para resposta:</Label>
                        <Input
                          type="number"
                          min={0}
                          max={20}
                          value={concierge.webchatReplyDelaySeconds ?? 10}
                          onChange={(e) =>
                            setConcierge({
                              ...concierge,
                              webchatReplyDelaySeconds: Math.min(
                                Math.max(Number(e.target.value) || 0, 0),
                                20,
                              ),
                            })
                          }
                          className="w-20"
                        />
                        <span className="text-xs text-muted-foreground">
                          segundos no chat do site
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-bold">
                        Responder disponibilidade automaticamente
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Permite que o concierge use a configuração de agenda para responder perguntas
                        como “quais horários disponíveis para amanhã?”.
                      </p>
                    </div>
                    <Switch
                      checked={concierge.availabilityAutoReply}
                      onCheckedChange={(v) =>
                        setConcierge({ ...concierge, availabilityAutoReply: v })
                      }
                    />
                  </div>

                  <div>
                    <Label className="text-sm font-bold">Fonte da disponibilidade</Label>
                    <Select
                      value={concierge.availabilityScope}
                      onValueChange={(value) =>
                        setConcierge({
                          ...concierge,
                          availabilityScope: value as ConciergeConfig["availabilityScope"],
                        })
                      }
                    >
                      <SelectTrigger className="mt-1.5 w-64">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(
                          AVAILABILITY_SCOPE_LABELS,
                        ) as ConciergeConfig["availabilityScope"][]).map((scope) => (
                          <SelectItem key={scope} value={scope}>
                            {AVAILABILITY_SCOPE_LABELS[scope]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Use agenda da clínica para disponibilidade geral ou informe um perfil público
                      específico para consultar o booking por slug.
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-bold">Slug do perfil público</Label>
                    <Input
                      value={concierge.availabilityProfileSlug}
                      onChange={(e) =>
                        setConcierge({ ...concierge, availabilityProfileSlug: e.target.value })
                      }
                      disabled={concierge.availabilityScope !== "public_profile"}
                      className="mt-1.5 max-w-sm"
                      placeholder="Ex.: rafael-minatto"
                    />
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Preencha quando a fonte for um perfil público específico do agendamento online.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-bold">Alerta de lead sem resposta (SLA)</Label>
                      <p className="text-xs text-muted-foreground">
                        Avisa a equipe quando um lead aguarda resposta humana há muito tempo.
                      </p>
                    </div>
                    <Switch
                      checked={concierge.slaEnabled}
                      onCheckedChange={(v) => setConcierge({ ...concierge, slaEnabled: v })}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Label className="text-sm">Alertar após</Label>
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      value={concierge.slaMinutes}
                      disabled={!concierge.slaEnabled}
                      onChange={(e) =>
                        setConcierge({ ...concierge, slaMinutes: Number(e.target.value) || 1 })
                      }
                      className="w-20"
                    />
                    <span className="text-sm text-muted-foreground">minutos sem resposta</span>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                  <div>
                    <Label className="text-sm font-bold">Silêncio após atendimento humano</Label>
                    <p className="text-xs text-muted-foreground">
                      Quando um atendente humano responde a conversa, o concierge para de
                      responder automaticamente para não atropelar o atendimento. Aqui você
                      define por quanto tempo ele fica em silêncio.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Label className="text-sm">Pausar por</Label>
                    <Input
                      type="number"
                      min={0}
                      max={720}
                      value={concierge.humanReplyPauseHours ?? 0}
                      disabled={!concierge.enabled}
                      onChange={(e) =>
                        setConcierge({
                          ...concierge,
                          humanReplyPauseHours: Math.min(
                            Math.max(Number(e.target.value) || 0, 0),
                            720,
                          ),
                        })
                      }
                      className="w-20"
                    />
                    <span className="text-sm text-muted-foreground">
                      horas (0 = até a conversa ser resolvida/fechada)
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold">Identidade e base de conhecimento</h3>
                    <p className="text-xs text-muted-foreground">
                      Como o concierge se apresenta e as informações oficiais que ele pode usar
                      nas respostas. Alterações valem na próxima mensagem — sem deploy.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <div>
                      <Label className="text-sm font-bold">Nome do atendente</Label>
                      <Input
                        value={concierge.attendantName ?? "Rafael"}
                        onChange={(e) =>
                          setConcierge({ ...concierge, attendantName: e.target.value })
                        }
                        className="mt-1.5 w-48"
                        placeholder="Rafael"
                      />
                    </div>
                    <div>
                      <Label className="text-sm font-bold">Nome da clínica</Label>
                      <Input
                        value={concierge.clinicName ?? "Activity Fisioterapia"}
                        onChange={(e) =>
                          setConcierge({ ...concierge, clinicName: e.target.value })
                        }
                        className="mt-1.5 w-64"
                        placeholder="Activity Fisioterapia"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-bold">Divulgar que é um assistente virtual</Label>
                      <p className="text-xs text-muted-foreground">
                        Na 1ª saudação, apresenta-se como "assistente virtual da clínica"
                        (transparência). Desligue para manter a persona humana ("Sou o Rafael…").
                      </p>
                    </div>
                    <Switch
                      checked={concierge.discloseAi !== false}
                      onCheckedChange={(v) => setConcierge({ ...concierge, discloseAi: v })}
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-bold">Informações oficiais da clínica</Label>
                    <Textarea
                      value={concierge.knowledgeBase ?? ""}
                      onChange={(e) =>
                        setConcierge({ ...concierge, knowledgeBase: e.target.value })
                      }
                      rows={10}
                      className="mt-1.5 font-mono text-xs"
                      placeholder={
                        "Deixe vazio para usar o padrão da Activity.\n\nUma informação por linha, ex.:\n- Endereço: Rua X, 123 — Bairro, Cidade/UF\n- Valores: avaliação R$ 180,00; sessão avulsa R$ 180,00\n- Horário: segunda a sexta das 07h às 21h; sábado das 07h às 13h\n- Não aceita convênios; fornecemos nota fiscal para reembolso"
                      }
                    />
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      O concierge responde APENAS com o que estiver aqui (endereço, valores,
                      horários, formas de pagamento etc.). Perguntas fora desta lista vão para um
                      humano.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="text-sm font-bold">Exigir aprovação humana</h3>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Para estas intenções, a IA sugere a resposta mas só envia após aprovação.
                  </p>
                  <div className="space-y-3">
                    {(settings?.intents ?? []).map((intent) => (
                      <div key={intent} className="flex items-center justify-between">
                        <span className="text-sm">{INTENT_LABELS[intent]}</span>
                        <Switch
                          checked={concierge.approvalIntents.includes(intent)}
                          onCheckedChange={() => toggleApprovalIntent(intent)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ── Respostas rápidas ── */}
            <TabsContent value="respostas">
              <div className="max-w-2xl space-y-4">
                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-3 text-sm font-bold">Nova resposta rápida</h3>
                  <div className="space-y-2">
                    <Input
                      value={newQrTitle}
                      onChange={(e) => setNewQrTitle(e.target.value)}
                      placeholder="Título (ex.: Horários disponíveis)"
                    />
                    <Textarea
                      value={newQrContent}
                      onChange={(e) => setNewQrContent(e.target.value)}
                      rows={2}
                      placeholder="Conteúdo da mensagem"
                    />
                    <Button onClick={handleAddQuickReply} disabled={!newQrTitle.trim() || !newQrContent.trim()}>
                      <Plus className="mr-1.5 h-4 w-4" /> Adicionar
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  {quickReplies.length === 0 && (
                    <p className="px-1 text-sm text-muted-foreground">Nenhuma resposta rápida ainda.</p>
                  )}
                  {quickReplies.map((qr, index) => (
                    <div key={qr.id} className="rounded-xl border border-border bg-card p-4">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 space-y-2">
                          <Input
                            value={qr.title ?? ""}
                            onChange={(e) =>
                              setQuickReplies((prev) =>
                                prev.map((p, i) => (i === index ? { ...p, title: e.target.value } : p)),
                              )
                            }
                            className="font-semibold"
                          />
                          <Textarea
                            value={qr.content ?? ""}
                            rows={2}
                            onChange={(e) =>
                              setQuickReplies((prev) =>
                                prev.map((p, i) => (i === index ? { ...p, content: e.target.value } : p)),
                              )
                            }
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <Button size="sm" variant="secondary" onClick={() => handleSaveQuickReply(qr)}>
                            Salvar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteQuickReply(qr.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* ── Templates ── */}
            <TabsContent value="templates">
              <div className="max-w-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold">Templates de mensagem</h3>
                    <p className="text-sm text-muted-foreground">
                      Modelos aprovados pela Meta para iniciar conversas fora da janela de 24h.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleSyncTemplates} disabled={syncing}>
                      {syncing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                      Sincronizar com Meta
                    </Button>
                    <Button onClick={() => setBuilderOpen(true)}>
                      <Plus className="mr-2 h-4 w-4" /> Novo template
                    </Button>
                  </div>
                </div>

                {templatesLoading ? (
                  <div className="flex h-32 items-center justify-center text-muted-foreground">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Carregando…
                  </div>
                ) : templates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    Nenhum template ainda. Clique em “Novo template” para criar o primeiro.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {templates.map((tpl) => {
                      const badge = TEMPLATE_STATUS_BADGE[tpl.status] ?? TEMPLATE_STATUS_BADGE.ACTIVE;
                      return (
                        <div key={tpl.id} className="rounded-xl border border-border bg-card p-4">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{tpl.name}</span>
                              <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", badge.className)}>{badge.label}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{tpl.category}</span>
                              <span>·</span>
                              <span>{tpl.language}</span>
                              {confirmDeleteId === tpl.id ? (
                                <>
                                  <Button size="sm" variant="destructive" onClick={() => handleDeleteTemplate(tpl.id)}>Confirmar</Button>
                                  <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>Cancelar</Button>
                                </>
                              ) : (
                                <Button size="icon" variant="ghost" onClick={() => setConfirmDeleteId(tpl.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{tpl.body}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <TemplateBuilderDialog open={builderOpen} onOpenChange={setBuilderOpen} onCreated={loadTemplates} />
            </TabsContent>

            {/* ── Funil + Etiquetas ── */}
            <TabsContent value="funil">
              <div className="grid max-w-4xl gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-1 text-sm font-bold">Estágios do funil</h3>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Renomeie os estágios e ajuste as cores (HSL, ex.: <code>211 100% 50%</code>).
                  </p>
                  <div className="space-y-2">
                    {funnel.map((stage, index) => (
                      <div key={stage.key} className="flex items-center gap-2">
                        <span
                          className="h-4 w-4 shrink-0 rounded-full"
                          style={{ background: `hsl(${stage.color})` }}
                        />
                        <Input
                          value={stage.label}
                          onChange={(e) =>
                            setFunnel((prev) =>
                              prev.map((s, i) => (i === index ? { ...s, label: e.target.value } : s)),
                            )
                          }
                          className="flex-1"
                        />
                        <Input
                          value={stage.color}
                          onChange={(e) =>
                            setFunnel((prev) =>
                              prev.map((s, i) => (i === index ? { ...s, color: e.target.value } : s)),
                            )
                          }
                          className="w-32 font-mono text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-3 text-sm font-bold">Etiquetas</h3>
                  <div className="mb-4 flex gap-2">
                    <input
                      type="color"
                      value={newTagColor}
                      onChange={(e) => setNewTagColor(e.target.value)}
                      className="h-9 w-9 shrink-0 cursor-pointer rounded border border-border"
                      aria-label="Cor da etiqueta"
                    />
                    <Input
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="Nome da etiqueta"
                    />
                    <Button onClick={handleAddTag} disabled={!newTagName.trim()}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <span
                        key={tag.id}
                        className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-bold"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: tag.color ?? "#6b7280" }}
                        />
                        {tag.name}
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(tag.id)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Remover ${tag.name}`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                    {tags.length === 0 && (
                      <p className="text-sm text-muted-foreground">Nenhuma etiqueta.</p>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ── Lembretes ── */}
            <TabsContent value="lembretes">
              {reminders && (
                <div className="max-w-3xl space-y-6">
                  <div className="rounded-xl border border-border bg-card p-5 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-bold">Lembretes de sessão ativos</Label>
                        <p className="text-xs text-muted-foreground">
                          Dispara automaticamente o lembrete de cada sessão pelo WhatsApp com botões de confirmação.
                        </p>
                      </div>
                      <Switch
                        checked={reminders.enabled}
                        onCheckedChange={(v) => setReminders({ ...reminders, enabled: v })}
                      />
                    </div>

                    <div className="border-t border-border/60 pt-4 space-y-4">
                      <div>
                        <Label className="text-sm font-bold">Modo de disparo do lembrete</Label>
                        <p className="text-xs text-muted-foreground">
                          Defina se deseja disparar em um horário fixo do dia (ex: 09:00 na véspera) ou por antecedência relativa.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setReminders({ ...reminders, sendTimingMode: "fixed_time" })}
                          className={cn(
                            "flex flex-col items-start p-3.5 rounded-xl border text-left transition-all",
                            (reminders.sendTimingMode ?? "hours_before") === "fixed_time"
                              ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                              : "border-border bg-card text-foreground hover:bg-muted/50"
                          )}
                        >
                          <span className="font-bold text-sm">Horário Fixo do Dia (Recomendado)</span>
                          <span className="text-xs text-muted-foreground mt-1">
                            Dispara todos os lembretes pontualmente na hora escolhida (ex: 09:00).
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setReminders({ ...reminders, sendTimingMode: "hours_before" })}
                          className={cn(
                            "flex flex-col items-start p-3.5 rounded-xl border text-left transition-all",
                            (reminders.sendTimingMode ?? "hours_before") === "hours_before"
                              ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                              : "border-border bg-card text-foreground hover:bg-muted/50"
                          )}
                        >
                          <span className="font-bold text-sm">Antecedência Relativa</span>
                          <span className="text-xs text-muted-foreground mt-1">
                            Dispara X horas antes do início de cada sessão agendada.
                          </span>
                        </button>
                      </div>

                      {(reminders.sendTimingMode ?? "hours_before") === "fixed_time" ? (
                        <div className="rounded-lg bg-muted/40 border border-border/80 p-4 space-y-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <Label className="text-sm font-semibold">Disparar</Label>
                            <Select
                              value={String(reminders.preferredSendDayOffset ?? -1)}
                              onValueChange={(v) =>
                                setReminders({ ...reminders, preferredSendDayOffset: Number(v) })
                              }
                            >
                              <SelectTrigger className="w-44 bg-background">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="-1">na véspera (dia anterior)</SelectItem>
                                <SelectItem value="0">no mesmo dia da consulta</SelectItem>
                              </SelectContent>
                            </Select>

                            <Label className="text-sm font-semibold">às</Label>
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number"
                                min={0}
                                max={23}
                                value={reminders.preferredSendHour ?? 9}
                                onChange={(e) =>
                                  setReminders({
                                    ...reminders,
                                    preferredSendHour: Math.max(0, Math.min(23, Number(e.target.value) || 0)),
                                  })
                                }
                                className="w-16 bg-background text-center font-bold"
                              />
                              <span className="font-bold">:</span>
                              <Input
                                type="number"
                                min={0}
                                max={59}
                                step={5}
                                value={reminders.preferredSendMinute ?? 0}
                                onChange={(e) =>
                                  setReminders({
                                    ...reminders,
                                    preferredSendMinute: Math.max(0, Math.min(59, Number(e.target.value) || 0)),
                                  })
                                }
                                className="w-16 bg-background text-center font-bold"
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">(Horário de Brasília)</span>
                          </div>

                          <div className="flex items-start gap-2 text-xs text-muted-foreground bg-primary/5 p-2.5 rounded-md border border-primary/10">
                            <Zap className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                            <span>
                              <strong>Recomendação Científica (Fatoye et al., 2024):</strong> Lembretes enviados às <strong>08h-09h da véspera</strong> apresentam as maiores taxas de leitura e confirmação, reduzindo faltas (no-show) em mais de 50%.
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 rounded-lg bg-muted/40 border border-border/80 p-4">
                          <Label className="text-sm font-semibold">Enviar</Label>
                          <Input
                            type="number"
                            min={1}
                            max={72}
                            value={reminders.defaultHoursBefore}
                            onChange={(e) =>
                              setReminders({ ...reminders, defaultHoursBefore: Number(e.target.value) || 1 })
                            }
                            className="w-20 bg-background text-center font-bold"
                          />
                          <span className="text-sm text-muted-foreground">horas antes da consulta</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-5">
                    <h3 className="text-sm font-bold">Exceções por horário da sessão</h3>
                    <p className="mb-3 text-xs text-muted-foreground">
                      Para sessões nessas faixas, ignore a regra das {reminders.defaultHoursBefore}h e
                      envie no horário definido (evita disparo de madrugada).
                    </p>
                    <div className="space-y-2">
                      <div className="grid grid-cols-5 items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        <span>Sessão das</span>
                        <span>até</span>
                        <span className="text-center">enviar</span>
                        <span>hora</span>
                        <span>min</span>
                      </div>
                      {reminders.bands.map((band, index) => (
                        <div key={index} className="grid grid-cols-5 items-center gap-2">
                          <Input
                            type="number"
                            min={0}
                            max={23}
                            value={band.fromHour}
                            onChange={(e) =>
                              setReminders({
                                ...reminders,
                                bands: reminders.bands.map((b, i) =>
                                  i === index ? { ...b, fromHour: Number(e.target.value) } : b,
                                ),
                              })
                            }
                          />
                          <Input
                            type="number"
                            min={0}
                            max={23}
                            value={band.toHour}
                            onChange={(e) =>
                              setReminders({
                                ...reminders,
                                bands: reminders.bands.map((b, i) =>
                                  i === index ? { ...b, toHour: Number(e.target.value) } : b,
                                ),
                              })
                            }
                          />
                          <Select
                            value={String(band.sendDayOffset)}
                            onValueChange={(v) =>
                              setReminders({
                                ...reminders,
                                bands: reminders.bands.map((b, i) =>
                                  i === index ? { ...b, sendDayOffset: Number(v) } : b,
                                ),
                              })
                            }
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="-1">véspera</SelectItem>
                              <SelectItem value="0">mesmo dia</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            type="number"
                            min={0}
                            max={23}
                            value={band.sendHour}
                            onChange={(e) =>
                              setReminders({
                                ...reminders,
                                bands: reminders.bands.map((b, i) =>
                                  i === index ? { ...b, sendHour: Number(e.target.value) } : b,
                                ),
                              })
                            }
                          />
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min={0}
                              max={59}
                              value={band.sendMinute}
                              onChange={(e) =>
                                setReminders({
                                  ...reminders,
                                  bands: reminders.bands.map((b, i) =>
                                    i === index ? { ...b, sendMinute: Number(e.target.value) } : b,
                                  ),
                                })
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setReminders({
                                  ...reminders,
                                  bands: reminders.bands.filter((_, i) => i !== index),
                                })
                              }
                              className="text-muted-foreground hover:text-destructive"
                              aria-label="Remover faixa"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-3"
                      onClick={() =>
                        setReminders({
                          ...reminders,
                          bands: [
                            ...reminders.bands,
                            { fromHour: 13, toHour: 13, sendDayOffset: 0, sendHour: 8, sendMinute: 0 },
                          ],
                        })
                      }
                    >
                      <Plus className="mr-1.5 h-4 w-4" /> Adicionar faixa
                    </Button>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-bold">Enviar endereço só na 1ª sessão/avaliação</Label>
                        <p className="text-xs text-muted-foreground">
                          O endereço acompanha o lembrete apenas no primeiro atendimento do paciente.
                        </p>
                      </div>
                      <Switch
                        checked={reminders.sendAddressOnlyFirstVisit}
                        onCheckedChange={(v) =>
                          setReminders({ ...reminders, sendAddressOnlyFirstVisit: v })
                        }
                      />
                    </div>
                    <Textarea
                      value={reminders.addressText}
                      onChange={(e) => setReminders({ ...reminders, addressText: e.target.value })}
                      rows={2}
                      placeholder="Endereço da clínica (ex.: Rua tal, 123 — Mooca, São Paulo. Ref.: ...)"
                    />
                  </div>

                  <div className="rounded-xl border border-border bg-card p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-sm font-bold">
                          Lembrete com botões (Confirmar / Remarcar)
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Usa o template <code>lembrete_consulta_botoes</code>. Ative só depois que a
                          Meta aprovar o template (senão o envio falha).
                        </p>
                      </div>
                      <Switch
                        checked={reminders.useButtons}
                        onCheckedChange={(v) => setReminders({ ...reminders, useButtons: v })}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/40 p-5">
                    <h3 className="mb-3 text-sm font-bold">Pré-visualização (quando o lembrete sai)</h3>
                    <div className="space-y-1.5 text-sm">
                      {["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "14:00", "18:00"].map(
                        (t) => (
                          <div key={t} className="flex items-center justify-between border-b border-border/50 py-1">
                            <span className="text-muted-foreground">Sessão às {t}</span>
                            <span className="font-semibold">
                              {fmtSendAt(
                                previewReminderSendAt("2026-07-15", t, reminders),
                                reminders.tzOffsetMinutes,
                              )}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Exemplo para uma sessão em qua 15/07. O scheduler roda a cada 15 min.
                    </p>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ── Automações ── */}
            <TabsContent value="automacoes">
              <div className="max-w-2xl space-y-6">
                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label className="text-sm font-bold">Automações de WhatsApp</Label>
                      <p className="text-xs text-muted-foreground">
                        Liga/desliga todos os disparos automáticos abaixo. Só funciona com os
                        templates aprovados na Meta.
                      </p>
                    </div>
                    <Switch
                      checked={automationsEnabled}
                      onCheckedChange={setAutomationsEnabled}
                    />
                  </div>

                  {automationsEnabled && (
                    <div className="rounded-lg border border-[hsl(28_70%_60%)] bg-[hsl(28_100%_97%)] px-3 py-2 text-xs font-medium text-[hsl(28_80%_32%)]">
                      Ligado: mensagens reais serão enviadas aos pacientes conforme os gatilhos
                      abaixo. Clique em <strong>Salvar</strong> para aplicar.
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label className="text-sm font-bold">Roteamento automático de conversas</Label>
                      <p className="text-xs text-muted-foreground">
                        Distribui novas conversas automaticamente entre os atendentes.
                      </p>
                    </div>
                    <Switch
                      checked={routing.enabled}
                      onCheckedChange={(v) => setRouting((r) => ({ ...r, enabled: v }))}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <Label className="text-sm">Estratégia</Label>
                    <Select
                      value={routing.strategy}
                      onValueChange={(v) =>
                        setRouting((r) => ({ ...r, strategy: v as "round_robin" | "least_busy" }))
                      }
                    >
                      <SelectTrigger className="w-56" disabled={!routing.enabled}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="round_robin">Rodízio (round-robin)</SelectItem>
                        <SelectItem value="least_busy">Menos ocupado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <h3 className="mb-3 text-sm font-bold">O que é enviado</h3>
                  <ul className="space-y-3 text-sm">
                    <li className="flex flex-col">
                      <span className="font-semibold">Boas-vindas</span>
                      <span className="text-xs text-muted-foreground">
                        Ao cadastrar um novo paciente com telefone.
                      </span>
                    </li>
                    <li className="flex flex-col">
                      <span className="font-semibold">Feedback do atendimento</span>
                      <span className="text-xs text-muted-foreground">
                        2 horas após a consulta ser concluída.
                      </span>
                    </li>
                    <li className="flex flex-col">
                      <span className="font-semibold">Avaliação no Google</span>
                      <span className="text-xs text-muted-foreground">
                        Na 5ª sessão concluída do paciente.
                      </span>
                    </li>
                    <li className="flex flex-col">
                      <span className="font-semibold">Lembrete de exercícios</span>
                      <span className="text-xs text-muted-foreground">
                        2 dias após a sessão (enviado às 9h).
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold">Últimos disparos</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void loadAutomationLog()}
                      disabled={logLoading}
                    >
                      <RefreshCw className={cn("h-4 w-4", logLoading && "animate-spin")} />
                      <span className="ml-1.5">Atualizar</span>
                    </Button>
                  </div>
                  {automationLog.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Nenhum disparo ainda. As mensagens aparecem aqui conforme os gatilhos
                      acontecem.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {automationLog.map((entry, i) => (
                        <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {AUTOMATION_TEMPLATE_LABELS[entry.template_key] ?? entry.template_key}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {entry.phone ?? "—"} · {formatLogTime(entry.created_at)}
                            </p>
                          </div>
                          {entry.accepted ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[hsl(142_70%_94%)] px-2 py-0.5 text-xs font-bold text-[hsl(142_60%_28%)]">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Enviado
                            </span>
                          ) : (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive"
                              title={entry.error ?? undefined}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Falhou
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}

        {/* Save bar (Concierge + Funil) */}
        {dirty && (
          <div className="sticky bottom-0 mt-6 flex items-center justify-end gap-3 border-t border-border bg-background py-3">
            <span className="mr-auto text-sm text-muted-foreground">Alterações não salvas</span>
            <Button
              variant="ghost"
              onClick={() => {
                if (settings) {
                  setConcierge(settings.concierge);
                  setFunnel(settings.funnel);
                  setReminders(settings.reminders);
                }
              }}
            >
              Descartar
            </Button>
            <Button onClick={handleSave} disabled={saving} className={cn(saving && "opacity-70")}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Salvar
            </Button>
          </div>
        )}
      </PageContainer>
    </PageLayout>
  );
}
