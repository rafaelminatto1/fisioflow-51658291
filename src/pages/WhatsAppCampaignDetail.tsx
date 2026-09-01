import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  PageLayout,
  PageContainer,
  PageHeader,
} from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pause,
  Play,
  Send,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Clock,
  Trash2,
  Download,
  BarChart3,
  ArrowLeft,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  whatsappCampaignsApi,
  type CampaignWithStats,
  type CampaignStatus,
  type CampaignRecipient,
} from "@/services/whatsappCampaignsApi";
import { CampaignProgressBar } from "@/components/whatsapp/CampaignWizard/CampaignProgressBar";
import { RecipientStatusBadge } from "@/components/whatsapp/CampaignWizard/RecipientStatusBadge";

const STATUS_CONFIG: Record<CampaignStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Rascunho", variant: "outline" },
  queued: { label: "Na Fila", variant: "secondary" },
  processing: { label: "Enviando", variant: "default" },
  completed: { label: "Concluída", variant: "default" },
  failed: { label: "Falhou", variant: "destructive" },
  paused: { label: "Pausada", variant: "secondary" },
  cancelled: { label: "Cancelada", variant: "outline" },
};

export function WhatsAppCampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [campaign, setCampaign] = useState<CampaignWithStats | null>(null);
  const [recipients, setRecipients] = useState<CampaignRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  const loadCampaign = async () => {
    if (!id) return;
    try {
      const data = await whatsappCampaignsApi.get(id);
      setCampaign(data);
      const recips = await whatsappCampaignsApi.getRecipients(id, { limit: 100 });
      setRecipients(recips);
    } catch (err) {
      console.error("Failed to load campaign:", err);
      toast({ title: "Erro ao carregar campanha", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) loadCampaign();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!id) {
    return null;
  }

  if (loading || !campaign) {
    return (
      <PageLayout>
        <PageContainer>
          <PageHeader title="Carregando..." />
          <div className="px-4 py-6">
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          </div>
        </PageContainer>
      </PageLayout>
    );
  }

  const handleSend = async () => {
    try {
      await whatsappCampaignsApi.send(campaign.id);
      toast({ title: "Envio iniciado" });
      loadCampaign();
    } catch (err) {
      toast({ title: "Erro ao iniciar envio", variant: "destructive" });
    }
  };

  const handlePause = async () => {
    try {
      await whatsappCampaignsApi.update(campaign.id, { status: "paused" });
      toast({ title: "Campanha pausada" });
      loadCampaign();
    } catch (err) {
      toast({ title: "Erro", variant: "destructive" });
    }
  };

  const handleRetryFailed = async () => {
    try {
      const result = await whatsappCampaignsApi.retryFailed(campaign.id);
      toast({ title: `${result.retried} mensagens reenviadas` });
      loadCampaign();
    } catch (err) {
      toast({ title: "Erro ao reenviar", variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!confirm("Excluir esta campanha? Esta ação não pode ser desfeita.")) return;
    try {
      await whatsappCampaignsApi.delete(campaign.id);
      toast({ title: "Campanha excluída" });
      navigate("/whatsapp/campaigns");
    } catch (err) {
      toast({ title: "Erro ao excluir", variant: "destructive" });
    }
  };

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title={campaign.name}
          subtitle={campaign.description ?? "Sem descrição"}
          actions={
            <div className="flex gap-2">
              {campaign.status === "draft" && (
                <Button onClick={handleSend}>
                  <Play className="h-4 w-4 mr-2" />
                  Iniciar Envio
                </Button>
              )}
              {(campaign.status === "processing" || campaign.status === "queued") && (
                <Button variant="outline" onClick={handlePause}>
                  <Pause className="h-4 w-4 mr-2" />
                  Pausar
                </Button>
              )}
              {campaign.failed_count > 0 && campaign.status === "completed" && (
                <Button variant="outline" onClick={handleRetryFailed}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reenviar Falhas
                </Button>
              )}
              <Button variant="outline" onClick={() => navigate("/whatsapp/campaigns")}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
            </div>
          }
        />

        <div className="px-4 py-6">
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-lg">Progresso do Envio</h3>
                  <p className="text-sm text-muted-foreground">
                    Template: <strong>{campaign.template_name}</strong>
                  </p>
                </div>
                <Badge variant={STATUS_CONFIG[campaign.status]?.variant ?? "outline"}>
                  {STATUS_CONFIG[campaign.status]?.label ?? campaign.status}
                </Badge>
              </div>

              <CampaignProgressBar
                status={campaign.status}
                total={campaign.total_recipients}
                sent={campaign.sent_count}
                failed={campaign.failed_count}
                pending={campaign.pending_count}
              />
            </CardContent>
          </Card>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="overview">Resumo</TabsTrigger>
              <TabsTrigger value="recipients">Destinatários</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="errors">Erros</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-4">
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">Total</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{campaign.total_recipients}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">Enviados</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">{campaign.sent_count}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium">Falhas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-red-600">{campaign.failed_count}</div>
                  </CardContent>
                </Card>
              </div>

              <Card className="mt-4">
                <CardHeader>
                  <CardTitle>Detalhes da Campanha</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Origem:</span>
                    <span>{campaign.source_type === "csv" && "Upload CSV"}
                      {campaign.source_type === "filtered" && "Filtros de pacientes"}
                      {campaign.source_type === "manual" && "Lista manual"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Taxa (msg/s):</span>
                    <span>{campaign.rate_limit_per_second}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Lote:</span>
                    <span>{campaign.batch_size}</span>
                  </div>
                  {campaign.scheduled_at && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Agendamento:</span>
                      <span>{new Date(campaign.scheduled_at).toLocaleString("pt-BR")}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Criada em:</span>
                    <span>{new Date(campaign.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="recipients" className="mt-4">
              <div className="flex justify-end mb-4">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Exportar CSV
                </Button>
              </div>
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Telefone</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Erro</TableHead>
                      <TableHead>Enviado às</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recipients.slice(0, 100).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-sm">{r.phone_e164}</TableCell>
                        <TableCell>{r.variables.name ?? "—"}</TableCell>
                        <TableCell>
                          <RecipientStatusBadge status={r.status} error={r.error_message} />
                        </TableCell>
                        <TableCell className="text-sm text-red-600">
                          {r.error_message ?? "—"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {r.sent_at ? new Date(r.sent_at).toLocaleString("pt-BR") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="analytics" className="mt-4">
              <div className="flex gap-2 mb-4">
                <Button variant="outline" size="sm">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Últimas 24h
                </Button>
              </div>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Métricas de analytics estarão disponíveis após o envio ser concluído.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="errors" className="mt-4">
              {campaign.error_samples && campaign.error_samples.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Telefone</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Mensagem de Erro</TableHead>
                      <TableHead>Em</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaign.error_samples.map((err) => (
                      <TableRow key={err.id}>
                        <TableCell className="font-mono text-sm">{err.phone_e164}</TableCell>
                        <TableCell>
                          <RecipientStatusBadge status={err.status} />
                        </TableCell>
                        <TableCell className="text-sm text-red-600">{err.error_message}</TableCell>
                        <TableCell>
                          {err.failed_at ? new Date(err.failed_at).toLocaleString("pt-BR") : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                  <p className="text-muted-foreground">Nenhum erro registrado</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </PageContainer>
    </PageLayout>
  );
}

export default WhatsAppCampaignDetail;
