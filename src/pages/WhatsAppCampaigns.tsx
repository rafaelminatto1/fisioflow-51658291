import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, RefreshCw, Filter } from "lucide-react";
import {
  PageLayout,
  PageContainer,
  PageHeader,
} from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { whatsappCampaignsApi, type WhatsAppCampaign, type CampaignStatus } from "@/services/whatsappCampaignsApi";
import { CampaignProgressBar } from "@/components/whatsapp/CampaignWizard/CampaignProgressBar";

const STATUS_CONFIG: Record<CampaignStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Rascunho", variant: "outline" },
  queued: { label: "Na Fila", variant: "secondary" },
  processing: { label: "Enviando", variant: "default" },
  completed: { label: "Concluída", variant: "default" },
  failed: { label: "Falhou", variant: "destructive" },
  paused: { label: "Pausada", variant: "secondary" },
  cancelled: { label: "Cancelada", variant: "outline" },
};

export function WhatsAppCampaigns() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<WhatsAppCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadCampaigns = async () => {
    try {
      const data = await whatsappCampaignsApi.list();
      setCampaigns(data);
    } catch (err) {
      console.error("Failed to load campaigns:", err);
      toast({ title: "Erro ao carregar campanhas", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = campaigns.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.template_name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleStatusAction = async (campaign: WhatsAppCampaign, action: string) => {
    try {
      switch (action) {
        case "send":
          await whatsappCampaignsApi.send(campaign.id);
          toast({ title: "Envio iniciado" });
          break;
        case "pause":
          await whatsappCampaignsApi.update(campaign.id, { status: "paused" as CampaignStatus });
          toast({ title: "Campanha pausada" });
          break;
        case "resume":
          await whatsappCampaignsApi.send(campaign.id);
          toast({ title: "Campanha retomada" });
          break;
      }
      loadCampaigns();
    } catch (err) {
      console.error("Action failed:", err);
      toast({ title: "Erro na ação", variant: "destructive" });
    }
  };

  if (loading) {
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

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title="Campanhas WhatsApp"
          subtitle="Gerencie suas campanhas de mensagens template"
          actions={
            <Button onClick={() => navigate("/whatsapp/campaigns/new")}>
              <Plus className="h-4 w-4 mr-2" />
              Nova Campanha
            </Button>
          }
        />

        <div className="px-4 py-6 max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar campanhas..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadCampaigns}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-12 text-center">
              <Plus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Nenhuma campanha</h3>
              <p className="text-muted-foreground mb-4">
                Crie sua primeira campanha WhatsApp para começar a enviar mensagens em massa.
              </p>
              <Button onClick={() => navigate("/whatsapp/campaigns/new")}>
                <Plus className="h-4 w-4 mr-2" />
                Nova Campanha
              </Button>
            </Card>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campanha</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progresso</TableHead>
                  <TableHead>Destinatários</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((campaign) => (
                  <TableRow key={campaign.id}>
                    <TableCell>
                      <div className="font-medium">{campaign.name}</div>
                      {campaign.description && (
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {campaign.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{campaign.template_name}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_CONFIG[campaign.status]?.variant ?? "outline"}>
                        {STATUS_CONFIG[campaign.status]?.label ?? campaign.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="w-48">
                        <CampaignProgressBar
                          status={campaign.status}
                          total={campaign.total_recipients}
                          sent={campaign.sent_count}
                          failed={campaign.failed_count}
                          pending={campaign.pending_count}
                        />
                      </div>
                    </TableCell>
                    <TableCell>{campaign.total_recipients}</TableCell>
                    <TableCell>
                      {new Date(campaign.created_at).toLocaleDateString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <Filter className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Ações</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => navigate(`/whatsapp/campaigns/${campaign.id}`)}>
                            Ver detalhes
                          </DropdownMenuItem>
                          {campaign.status === "draft" && (
                            <DropdownMenuItem
                              onClick={() => handleStatusAction(campaign, "send")}
                            >
                              Iniciar envio
                            </DropdownMenuItem>
                          )}
                          {(campaign.status === "processing" || campaign.status === "queued") && (
                            <DropdownMenuItem
                              onClick={() => handleStatusAction(campaign, "pause")}
                            >
                              Pausar envio
                            </DropdownMenuItem>
                          )}
                          {(campaign.status === "paused" || campaign.status === "draft") && campaign.status !== "draft" && (
                            <DropdownMenuItem
                              onClick={() => handleStatusAction(campaign, "resume")}
                            >
                              Retomar envio
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={async () => {
                              await whatsappCampaignsApi.delete(campaign.id);
                              toast({ title: "Campanha excluída" });
                              loadCampaigns();
                            }}
                            className="text-red-600"
                          >
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </PageContainer>
    </PageLayout>
  );
}

export default WhatsAppCampaigns;
