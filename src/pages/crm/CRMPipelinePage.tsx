import React, { useState, useMemo } from "react";
import { LeadsContent } from "@/components/crm/LeadsContent";
import { LeadScoring } from "@/components/crm/LeadScoring";
import { LeadFunnel } from "@/components/crm/LeadFunnel";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { 
  ChevronRight, 
  ChevronLeft, 
  LayoutDashboard, 
  Filter, 
  Users, 
  TrendingUp, 
  DollarSign, 
  MessageSquare, 
  Calendar,
  Flame,
  Clock,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLeads, useLeadMetrics } from "@/hooks/useLeads";
import { Link } from "react-router-dom";

const ESTAGIOS = [
  { value: "aguardando", label: "Aguardando", color: "bg-slate-500" },
  { value: "em_contato", label: "Em Contato", color: "bg-blue-500" },
  { value: "avaliacao_agendada", label: "Avaliação Agendada", color: "bg-amber-500" },
  { value: "avaliacao_realizada", label: "Avaliação Realizada", color: "bg-emerald-500" },
  { value: "efetivado", label: "Efetivado", color: "bg-emerald-500" },
  { value: "nao_efetivado", label: "Não Efetivado", color: "bg-rose-500" },
];

export default function CRMPipelinePage() {
  const [view, setView] = useState<"kanban" | "funnel">("kanban");
  const [showScoring, setShowScoring] = useState(false);

  const { data: leads = [] } = useLeads();
  const { data: _metrics } = useLeadMetrics();

  // Computação de KPIs integrados em tempo real
  const kpiData = useMemo(() => {
    const totalLeads = leads.length;
    const totalValor = leads.reduce((acc, lead) => {
      const val = Number((lead as any).valor_estimado) || 0;
      return acc + val;
    }, 0);

    const quentes = leads.filter(
      (l) => (l as any).contact_score_temperature === "quente"
    ).length;

    const efetivados = leads.filter((l) => l.estagio === "efetivado").length;
    const taxaConversao = totalLeads > 0 ? ((efetivados / totalLeads) * 100).toFixed(1) : "0";

    return {
      totalLeads,
      totalValor,
      quentes,
      efetivados,
      taxaConversao,
    };
  }, [leads]);

  return (
    <div className="flex flex-col h-full bg-background animate-in fade-in duration-300">
      {/* Top Header com KPI Cards & Atalhos para o Sistema */}
      <div className="bg-card border-b border-border p-3 sm:p-4 space-y-3 sm:space-y-4">
        {/* KPI Mini-Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3">
          <Card className="bg-muted/40 border border-border shadow-2xs py-2 px-2.5 sm:py-2.5 sm:px-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Total Leads</span>
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-lg sm:text-xl font-bold text-foreground">{kpiData.totalLeads}</span>
              <span className="text-[10px] sm:text-[11px] text-emerald-600 font-medium">{kpiData.efetivados} conv.</span>
            </div>
          </Card>

          <Card className="bg-muted/40 border border-border shadow-2xs py-2 px-2.5 sm:py-2.5 sm:px-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Valor Funil</span>
              <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400">
                R$ {kpiData.totalValor.toLocaleString("pt-BR")}
              </span>
            </div>
          </Card>

          <Card className="bg-muted/40 border border-border shadow-2xs py-2 px-2.5 sm:py-2.5 sm:px-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Conversão</span>
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-lg sm:text-xl font-bold text-foreground">{kpiData.taxaConversao}%</span>
              <span className="text-[10px] sm:text-[11px] text-muted-foreground">global</span>
            </div>
          </Card>

          <Card className="bg-muted/40 border border-border shadow-2xs py-2 px-2.5 sm:py-2.5 sm:px-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Leads Quentes</span>
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-lg sm:text-xl font-bold text-rose-600 dark:text-rose-400">{kpiData.quentes}</span>
              <Badge variant="outline" className="text-[9px] bg-rose-500/10 text-rose-600 border-rose-500/20">Alta</Badge>
            </div>
          </Card>

          {/* Atalhos do Sistema */}
          <div className="hidden lg:flex flex-col justify-center gap-1.5 border-l border-border pl-4">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Atalhos</span>
            <div className="flex items-center gap-2">
              <Link to="/crm-whatsapp">
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  Inbox WhatsApp
                </Button>
              </Link>
              <Link to="/agenda">
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  Agenda
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Barra de Ações e Modos de Visão */}
        <div className="flex items-center justify-between pt-2 border-t border-border">
          <Tabs value={view} onValueChange={(v) => setView(v as "kanban" | "funnel")} className="w-[240px] sm:w-[300px]">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="kanban" className="flex items-center gap-1.5 text-xs font-semibold">
                <LayoutDashboard className="w-3.5 h-3.5" />
                Kanban
              </TabsTrigger>
              <TabsTrigger value="funnel" className="flex items-center gap-1.5 text-xs font-semibold">
                <Filter className="w-3.5 h-3.5" />
                Funil
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowScoring(!showScoring)}
              className={cn(
                "flex items-center gap-1.5 text-xs font-semibold h-8",
                showScoring && "bg-primary/10 border-primary/30 text-primary"
              )}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">Lead Scoring IA</span>
              <span className="sm:hidden">Scoring</span>
              {showScoring ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal do Pipeline */}
      <div className="flex flex-1 overflow-hidden relative">
        <div className={cn(
          "flex-1 overflow-auto transition-all duration-300",
          showScoring ? "pr-0" : ""
        )}>
          {view === "kanban" ? (
            <LeadsContent />
          ) : (
            <div className="p-3 sm:p-6">
              <LeadFunnel leads={leads} estagios={ESTAGIOS} />
            </div>
          )}
        </div>

        {showScoring && (
          <div className="fixed inset-y-0 right-0 z-40 w-full max-w-[360px] md:relative md:inset-auto md:z-auto md:w-[360px] border-l border-border bg-card shadow-2xl md:shadow-none overflow-auto animate-in slide-in-from-right-8 duration-300">
            <div className="p-4">
              <div className="flex items-center justify-between md:hidden pb-3 mb-3 border-b border-border">
                <span className="font-bold text-sm">Lead Scoring IA</span>
                <Button size="sm" variant="ghost" onClick={() => setShowScoring(false)}>✕</Button>
              </div>
              <LeadScoring />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

