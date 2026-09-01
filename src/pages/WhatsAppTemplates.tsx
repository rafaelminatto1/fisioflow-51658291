import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  RefreshCw,
  Loader2,
  Edit,
  CheckCircle2,
  XCircle,
  Clock,
  Pause,
  Variable,
  Plus,
  Send,
  Sparkles,
  BarChart2,
  Search,
  ExternalLink,
  Info,
  Check,
} from "lucide-react";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "sonner";
import {
  fetchTemplates,
  syncTemplatesWithMeta,
  type Template,
} from "@/services/whatsapp-api";
import { whatsappCampaignsApi } from "@/services/whatsappCampaignsApi";
import { MetaTemplateBuilderModal } from "@/components/whatsapp/MetaTemplateBuilderModal";
import type { TemplateMetrics } from "@/types/whatsappCampaigns";

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType; color: string; badgeVariant: string }
> = {
  APPROVED: {
    label: "Aprovado",
    icon: CheckCircle2,
    color: "text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    badgeVariant: "default",
  },
  PENDING: {
    label: "Pendente",
    icon: Clock,
    color: "text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
    badgeVariant: "secondary",
  },
  REJECTED: {
    label: "Rejeitado",
    icon: XCircle,
    color: "text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300",
    badgeVariant: "destructive",
  },
  PAUSED: {
    label: "Pausado",
    icon: Pause,
    color: "text-zinc-600 bg-zinc-50 border-zinc-200 dark:bg-zinc-900/40 dark:text-zinc-400",
    badgeVariant: "outline",
  },
  ACTIVE: {
    label: "Ativo",
    icon: CheckCircle2,
    color: "text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    badgeVariant: "default",
  },
};

function highlightVariables(text?: string | null) {
  const parts = (text ?? "").split(/({{[^}]+}})/g);
  return parts.filter(Boolean).map((part) => {
    if (/^{{[^}]+}}$/.test(part)) {
      return (
        <span
          key={part}
          className="bg-primary/10 text-primary font-mono text-xs px-1 py-0.5 rounded"
        >
          {part}
        </span>
      );
    }
    return <span key={`t-${part.slice(0, 20)}`}>{part}</span>;
  });
}

export default function WhatsAppTemplatesPage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [metrics, setMetrics] = useState<Record<string, TemplateMetrics>>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Modal do Construtor Completo de Modelos Meta
  const [showBuilderModal, setShowBuilderModal] = useState(false);

  // Modal de Preview
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);

  // Modal de Teste Rápido
  const [showTestDialog, setShowTestDialog] = useState(false);
  const [testTemplate, setTestTemplate] = useState<Template | null>(null);
  const [testPhone, setTestPhone] = useState("11993524642");
  const [testVars, setTestVars] = useState<Record<string, string>>({});
  const [sendingTest, setSendingTest] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [tplData, metricsData] = await Promise.allSettled([
        fetchTemplates(),
        whatsappCampaignsApi.getTemplateMetrics(),
      ]);

      if (tplData.status === "fulfilled") {
        setTemplates(tplData.value);
      }
      if (metricsData.status === "fulfilled" && metricsData.value) {
        setMetrics(metricsData.value as unknown as Record<string, TemplateMetrics>);
      }
    } catch (err) {
      console.error("Erro ao carregar templates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncTemplatesWithMeta();
      await loadData();
      toast.success("Templates sincronizados com o Meta!");
    } catch {
      toast.error("Falha ao sincronizar com o Meta.");
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenTest = (template: Template) => {
    setTestTemplate(template);
    const initialVars: Record<string, string> = {};
    if (template.variables) {
      template.variables.forEach((v, idx) => {
        initialVars[v] = idx === 0 ? "Rafael" : idx === 1 ? "15/09/2026" : `Exemplo ${v}`;
      });
    }
    setTestVars(initialVars);
    setShowTestDialog(true);
  };

  const handleSendTest = async () => {
    if (!testTemplate || !testPhone.trim()) {
      toast.error("Informe o telefone para teste.");
      return;
    }

    setSendingTest(true);
    try {
      const varValues = (testTemplate.variables || []).map((v) => testVars[v] || "");
      await whatsappCampaignsApi.sendSingle({
        phone: testPhone.trim(),
        template_name: testTemplate.name,
        language: testTemplate.language || "pt_BR",
        variables: varValues,
      });

      toast.success(`Teste enviado com sucesso para ${testPhone}!`);
      setShowTestDialog(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao enviar teste";
      toast.error(msg);
    } finally {
      setSendingTest(false);
    }
  };

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const q = search.toLowerCase();
      const matchesSearch =
        t.name.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (statusFilter === "ALL") return true;
      const statusKey = (t.status || "").toUpperCase();
      return statusKey === statusFilter;
    });
  }, [templates, search, statusFilter]);

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title={
            <>
              <FileText className="h-6 w-6 text-blue-600" />
              Templates &amp; Modelos WhatsApp
            </>
          }
          subtitle="Crie, acompanhe a aprovação na Meta e monitore métricas de envio de cada modelo"
          actions={
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowBuilderModal(true)} className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white">
                <Plus className="h-4 w-4" /> Criar Novo Modelo (Meta)
              </Button>
              <Button variant="outline" onClick={handleSync} disabled={syncing}>
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Sincronizar com Meta
              </Button>
            </div>
          }
        />

        {/* Filter & Search Bar */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-muted/20 p-3 rounded-lg border">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, conteúdo ou categoria..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-xs"
              />
            </div>

            {/* Status Filter Chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "ALL", label: "Todos" },
                { id: "APPROVED", label: "Aprovados" },
                { id: "PENDING", label: "Pendentes" },
                { id: "REJECTED", label: "Rejeitados" },
                { id: "PAUSED", label: "Pausados" },
              ].map((tab) => (
                <Button
                  key={tab.id}
                  variant={statusFilter === tab.id ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setStatusFilter(tab.id)}
                  className="h-7 text-xs"
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Template Cards Grid */}
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredTemplates.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Nenhum template encontrado"
              description="Crie um novo modelo compatível com a Meta ou sincronize com sua conta do WhatsApp Business."
              action={
                <Button onClick={() => setShowBuilderModal(true)}>
                  <Plus className="h-4 w-4 mr-2" /> Criar Novo Modelo
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredTemplates.map((template) => {
                const statusKey = (template.status || "APPROVED").toUpperCase();
                const status = STATUS_CONFIG[statusKey] || STATUS_CONFIG.APPROVED;
                const StatusIcon = status.icon;
                const metric = metrics[template.name];

                return (
                  <Card key={template.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 flex-1 min-w-0">
                          <CardTitle className="text-sm font-bold truncate flex items-center gap-1.5" title={template.name}>
                            <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                            <span className="truncate">{template.name}</span>
                          </CardTitle>
                          <CardDescription className="text-[11px]">
                            {template.category} • {(template.language || "pt_BR").toUpperCase()}
                          </CardDescription>
                        </div>

                        <Badge variant="outline" className={`text-[10px] shrink-0 font-medium ${status.color}`}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {status.label}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3 flex-1 flex flex-col justify-between">
                      {/* Body snippet */}
                      <div className="space-y-1.5">
                        {template.header?.text && (
                          <p className="font-semibold text-xs text-foreground line-clamp-1">
                            {highlightVariables(template.header.text)}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                          {highlightVariables(template.body)}
                        </p>
                      </div>

                      {/* Metrics bar if available */}
                      {metric ? (
                        <div className="p-2 rounded-md bg-muted/40 border text-[11px] space-y-1">
                          <div className="flex items-center justify-between text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <BarChart2 className="w-3 h-3 text-blue-600" /> Disparos
                            </span>
                            <span className="font-semibold text-foreground">
                              {metric.total_sent} enviados
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1 text-[10px] pt-0.5 border-t">
                            <span>Entregues: <strong>{metric.delivery_rate}%</strong></span>
                            <span>Lidos: <strong>{metric.read_rate}%</strong></span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-2 rounded-md bg-muted/20 border text-[11px] text-muted-foreground flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <BarChart2 className="w-3 h-3" /> Status de Envio
                          </span>
                          <span>Pronto para disparo</span>
                        </div>
                      )}

                      {/* Card Actions */}
                      <div className="pt-2 border-t flex items-center justify-between gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs px-2"
                          onClick={() => {
                            setSelectedTemplate(template);
                            setShowPreviewDialog(true);
                          }}
                        >
                          Visualizar
                        </Button>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs px-2 gap-1 text-blue-600 hover:bg-blue-50 border-blue-200"
                            onClick={() => handleOpenTest(template)}
                            title="Enviar teste para 1 número"
                          >
                            <Send className="w-3 h-3" /> Teste
                          </Button>

                          <Button
                            size="sm"
                            className="h-7 text-xs px-2.5 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => navigate(`/whatsapp/campaigns/new`)}
                            title="Criar campanha com este template"
                          >
                            <Sparkles className="w-3 h-3" /> Disparar
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal de Preview do Template */}
        {selectedTemplate && (
          <Dialog open={showPreviewDialog} onOpenChange={setShowPreviewDialog}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <FileText className="w-4 h-4 text-blue-600" />
                  {selectedTemplate.name}
                </DialogTitle>
              </DialogHeader>
              
              <div className="p-4 bg-[#e5ddd5] dark:bg-[#111b21] rounded-xl border">
                <div className="bg-white dark:bg-[#1f2c34] p-3.5 rounded-xl shadow-sm space-y-2">
                  {selectedTemplate.header?.text && (
                    <div className="font-bold text-xs text-foreground">
                      {highlightVariables(selectedTemplate.header.text)}
                    </div>
                  )}
                  <div className="text-xs leading-relaxed whitespace-pre-wrap">
                    {highlightVariables(selectedTemplate.body)}
                  </div>
                  {selectedTemplate.footer && (
                    <div className="text-[10px] text-muted-foreground pt-1 italic">
                      {selectedTemplate.footer}
                    </div>
                  )}
                  {selectedTemplate.buttons && selectedTemplate.buttons.length > 0 && (
                    <div className="pt-2 border-t space-y-1">
                      {selectedTemplate.buttons.map((b, i) => (
                        <div key={i} className="w-full py-1.5 bg-muted/40 rounded text-center text-xs text-blue-600 font-semibold border">
                          {b.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Fechar</Button>
                </DialogClose>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => {
                    setShowPreviewDialog(false);
                    navigate("/whatsapp/campaigns/new");
                  }}
                >
                  Usar em Nova Campanha
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Modal de Teste Rápido */}
        {testTemplate && (
          <Dialog open={showTestDialog} onOpenChange={setShowTestDialog}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <Send className="w-4 h-4 text-blue-600" />
                  Enviar Teste: {testTemplate.name}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Telefone de Destino *</Label>
                  <Input
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="11993524642"
                    className="text-xs font-mono"
                  />
                  <span className="text-[10px] text-muted-foreground">
                    Ex: 11993524642 ou +5511993524642
                  </span>
                </div>

                {testTemplate.variables && testTemplate.variables.length > 0 && (
                  <div className="space-y-2 p-3 bg-muted/20 rounded-lg border">
                    <Label className="text-xs font-semibold">Variáveis do Template</Label>
                    {testTemplate.variables.map((v) => (
                      <div key={v} className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                          &#123;&#123;{v}&#125;&#125;
                        </Badge>
                        <Input
                          value={testVars[v] || ""}
                          onChange={(e) =>
                            setTestVars((prev) => ({ ...prev, [v]: e.target.value }))
                          }
                          placeholder={`Valor para {{${v}}}`}
                          className="h-7 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost">Cancelar</Button>
                </DialogClose>
                <Button
                  onClick={handleSendTest}
                  disabled={sendingTest || !testPhone.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {sendingTest && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Disparar Mensagem Agora
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {/* Modal do Construtor Completo Meta */}
        <MetaTemplateBuilderModal
          open={showBuilderModal}
          onOpenChange={setShowBuilderModal}
          onSuccess={loadData}
        />
      </PageContainer>
    </PageLayout>
  );
}
