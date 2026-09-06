import { useParams, useNavigate } from "react-router-dom";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { useEvento } from "@/hooks/useEventos";
import { useParticipantes } from "@/hooks/useParticipantes";
import { useEventoContratados } from "@/hooks/useEventoContratados";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Calendar, MapPin, DollarSign, Edit, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState, LoadingSkeleton } from "@/components/ui";
import { ChecklistTab } from "@/components/eventos/ChecklistTab";
import { ParticipantesTab } from "@/components/eventos/ParticipantesTab";
import { FinanceiroTab } from "@/components/eventos/FinanceiroTab";
import { ContratadosTab } from "@/components/eventos/ContratadosTab";
import { EventoFinancialReportButton } from "@/components/eventos/EventoFinancialReportButton";
import { SaveAsTemplateButton } from "@/components/eventos/SaveAsTemplateButton";
import { EditEventoModal } from "@/components/eventos/EditEventoModal";
import { useState } from "react";
import { cn } from "@/lib/utils";

const _statusColors = {
  AGENDADO: "bg-blue-500",
  EM_ANDAMENTO: "bg-yellow-500",
  CONCLUIDO: "bg-green-500",
  CANCELADO: "bg-red-500",
};

const _categoriaLabels = {
  corrida: "Corrida",
  corporativo: "Corporativo",
  ativacao: "Ativação",
  workshop: "Workshop",
  outro: "Outro",
};

function formatDataEvento(dateStr?: string | null) {
  if (!dateStr) return null;
  const dateOnly = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
  const parts = dateOnly.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR");
}

export default function EventoDetalhes() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: evento, isLoading } = useEvento(id!);
  const { data: participantes = [] } = useParticipantes(id!);
  const { data: contratados = [] } = useEventoContratados(id!);
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading) {
    return (
      <PageLayout>
        <PageContainer>
          <div className="container mx-auto p-6 space-y-6">
            <LoadingSkeleton type="card" rows={3} />
          </div>
        </PageContainer>
      </PageLayout>
    );
  }

  if (!evento) {
    return (
      <PageLayout>
        <PageContainer>
          <div className="container mx-auto p-6">
            <EmptyState
              icon={Calendar}
              title="Evento não encontrado"
              description="O evento que você procura não existe ou foi removido."
              action={{
                label: "Voltar para Eventos",
                onClick: () => navigate("/eventos"),
              }}
            />
          </div>
        </PageContainer>
      </PageLayout>
    );
  }

  const dataInicioFormatada = formatDataEvento(evento.data_inicio);
  const dataFimFormatada = formatDataEvento(evento.data_fim);
  const temDataFimDiferente =
    Boolean(dataFimFormatada &&
    dataFimFormatada !== dataInicioFormatada &&
    !dataFimFormatada.includes("1969") &&
    !dataFimFormatada.includes("1970"));

  const totalParticipantes = participantes.length || (evento as any).total_participantes || 0;
  const totalSeguem = participantes.filter((p) => p.segue_perfil).length;
  const totalColaboradores = contratados.length || evento.colaboradores_confirmados || 0;

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title={<>{evento.nome}</>}
          actions={
            <>
              <Button variant="ghost" size="icon" onClick={() => navigate("/eventos")}>
                <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </>
          }
        />
        <div className="container mx-auto p-4 sm:p-6 space-y-4 sm:space-y-6 animate-fade-in">
          {evento && <EditEventoModal open={editOpen} onOpenChange={setEditOpen} evento={evento} />}

          {/* Header responsivo */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <EventoFinancialReportButton eventoId={id!} />
              <SaveAsTemplateButton eventoId={id!} eventoNome={evento.nome} />
              <Button onClick={() => setEditOpen(true)} className="w-full sm:w-auto">
                <Edit className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Editar Evento</span>
                <span className="sm:hidden">Editar</span>
              </Button>
            </div>
          </div>

          {/* Info Cards responsivos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Período
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-semibold">
                  {dataInicioFormatada || "A definir"}
                  {temDataFimDiferente && ` até ${dataFimFormatada}`}
                  {(evento.hora_inicio || evento.hora_fim) && (
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      • {evento.hora_inicio || "--:--"} às {evento.hora_fim || "--:--"}
                    </span>
                  )}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Local
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-semibold">{evento.local || "Não informado"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Tipo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-semibold">{evento.gratuito ? "Gratuito" : "Pago"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Participantes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <p className="text-base font-bold">
                    {totalParticipantes}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {totalParticipantes === 1 ? "inscrito" : "inscritos"}
                    </span>
                    {evento.participantes_previstos && evento.participantes_previstos > 0 ? (
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}/ {evento.participantes_previstos} previstos
                      </span>
                    ) : null}
                  </p>
                  {evento.participantes_previstos && evento.participantes_previstos > 0 ? (
                    <Badge
                      className={cn(
                        "text-[10px] font-bold ml-auto",
                        totalParticipantes >= evento.participantes_previstos
                          ? "bg-green-500"
                          : totalParticipantes / evento.participantes_previstos >= 0.5
                            ? "bg-yellow-500"
                            : "bg-blue-500",
                      )}
                    >
                      {Math.round((totalParticipantes / evento.participantes_previstos) * 100)}%
                    </Badge>
                  ) : null}
                </div>
                {totalSeguem > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {totalSeguem} {totalSeguem === 1 ? "segue" : "seguem"} no Instagram
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Equipe (Quórum)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold">
                    {totalColaboradores} / {evento.minimo_colaboradores || 0}
                  </p>
                  {evento.minimo_colaboradores && evento.minimo_colaboradores > 0 ? (
                    <Badge
                      className={cn(
                        "text-[10px] font-bold",
                        totalColaboradores / evento.minimo_colaboradores >= 1
                          ? "bg-green-500"
                          : totalColaboradores / evento.minimo_colaboradores >= 0.5
                            ? "bg-yellow-500"
                            : "bg-red-500",
                      )}
                    >
                      {Math.round(
                        (totalColaboradores / evento.minimo_colaboradores) * 100,
                      )}
                      %
                    </Badge>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Descrição */}
          {evento.descricao && (
            <Card>
              <CardHeader>
                <CardTitle>Descrição</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{evento.descricao}</p>
              </CardContent>
            </Card>
          )}

          {/* Tabs responsivos */}
          <Tabs defaultValue="colaboradores" className="w-full">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
              <TabsTrigger value="colaboradores" className="text-sm">
                Colaboradores {totalColaboradores > 0 ? `(${totalColaboradores})` : ""}
              </TabsTrigger>
              <TabsTrigger value="checklist" className="text-sm">
                Checklist
              </TabsTrigger>
              <TabsTrigger value="participantes" className="text-sm">
                Participantes {totalParticipantes > 0 ? `(${totalParticipantes})` : ""}
              </TabsTrigger>
              <TabsTrigger value="financeiro" className="text-sm">
                Financeiro
              </TabsTrigger>
            </TabsList>

            <TabsContent value="colaboradores">
              <ContratadosTab
                eventoId={id!}
                evento={{
                  data_inicio: evento.data_inicio,
                  data_fim: evento.data_fim,
                  hora_inicio: evento.hora_inicio,
                  hora_fim: evento.hora_fim,
                }}
              />
            </TabsContent>

            <TabsContent value="checklist">
              <ChecklistTab eventoId={id!} evento={evento} />
            </TabsContent>

            <TabsContent value="participantes">
              <ParticipantesTab eventoId={id!} />
            </TabsContent>

            <TabsContent value="financeiro">
              <FinanceiroTab eventoId={id!} evento={evento} />
            </TabsContent>
          </Tabs>
        </div>
      </PageContainer>
    </PageLayout>
  );
}
