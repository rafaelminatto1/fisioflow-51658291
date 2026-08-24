import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Coins,
  Eye,
  EyeOff,
  Filter,
  HeartPulse,
  LayoutDashboard,
  Settings2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSmartDashboardData, type DashboardViewMode } from "@/hooks/useSmartDashboard";
import { cn } from "@/lib/utils";
import { DailyBriefingBanner } from "./DailyBriefingBanner";
import { ClinicPendingGrid } from "./ClinicPendingGrid";
import { CoreMetricsGrid } from "./CoreMetricsGrid";
import { TodayLiveSchedule } from "./TodayLiveSchedule";
import { FinancialAndClinicalCharts } from "./FinancialAndClinicalCharts";
import { RetentionAndTeamCard } from "./RetentionAndTeamCard";
import { BusinessDecisionCenter } from "./BusinessDecisionCenter";
import { ConversionFunnelCard } from "./ConversionFunnelCard";
import { CapacityHeatmapCard } from "./CapacityHeatmapCard";
import { ClinicalOutcomesCard } from "./ClinicalOutcomesCard";
import { PatientEngagementCard } from "./PatientEngagementCard";
import { OperationalHealthCard } from "./OperationalHealthCard";

export function FisioFlowCockpit() {
  const [searchParams, setSearchParams] = useSearchParams();
  const viewMode = (searchParams.get("view") || "today") as DashboardViewMode;
  const activeTab = searchParams.get("tab") || "overview";
  const [hideFinancials, setHideFinancials] = useState<boolean>(() => {
    return localStorage.getItem("fisioflow_hide_financials") === "true";
  });

  const { data, isLoading } = useSmartDashboardData(viewMode);

  const handleViewModeChange = (mode: DashboardViewMode) => {
    setSearchParams(
      (curr) => {
        const next = new URLSearchParams(curr);
        next.set("view", mode);
        return next;
      },
      { replace: true },
    );
  };

  const handleTabChange = (tab: string) => {
    setSearchParams(
      (curr) => {
        const next = new URLSearchParams(curr);
        next.set("tab", tab);
        return next;
      },
      { replace: true },
    );
  };

  const handleToggleHideFinancials = () => {
    setHideFinancials((prev) => {
      const next = !prev;
      localStorage.setItem("fisioflow_hide_financials", String(next));
      return next;
    });
  };

  const metrics = data?.metrics;
  const appointments = data?.appointmentsToday || [];
  const therapists = data?.therapists || [];
  const medicalReturns = data?.medicalReturnsUpcoming || [];
  const birthdaysToday = data?.birthdaysToday || [];
  const atRiskPatients = data?.atRiskPatients || [];

  const churnRiskList = atRiskPatients.map((p) => ({
    id: p.id,
    name: p.name,
    daysInactive: p.daysInactive || 15,
    phone: p.phone,
  }));

  const overduePaymentsCount = 3;
  const overdueTotalAmount = 1850;

  return (
    <div data-testid="fisioflow-cockpit-dashboard" className="animate-fade-in space-y-4">
      {/* Tabs de Navegação do Centro de Decisão com Seletor de Período Integrado */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 bg-muted/60 p-1.5 rounded-2xl border border-border/80 mb-4">
          <TabsList className="h-9 bg-transparent p-0 gap-1 overflow-x-auto justify-start flex-nowrap">
            <TabsTrigger
              value="overview"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <LayoutDashboard className="mr-1.5 h-3.5 w-3.5" />
              Operacional 360°
            </TabsTrigger>
            <TabsTrigger
              value="outcomes"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <HeartPulse className="mr-1.5 h-3.5 w-3.5" />
              Desfechos Clínicos
            </TabsTrigger>
            <TabsTrigger
              value="engagement"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <UserCheck className="mr-1.5 h-3.5 w-3.5" />
              Engajamento
            </TabsTrigger>
            <TabsTrigger
              value="business"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <Coins className="mr-1.5 h-3.5 w-3.5" />
              Unit Economics
            </TabsTrigger>
            <TabsTrigger
              value="funnel"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <Filter className="mr-1.5 h-3.5 w-3.5" />
              Funil Comercial
            </TabsTrigger>
            <TabsTrigger
              value="operations"
              className="rounded-xl px-3 text-[10px] sm:text-xs font-black uppercase tracking-wider data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm whitespace-nowrap"
            >
              <Settings2 className="mr-1.5 h-3.5 w-3.5" />
              Saúde Operacional
            </TabsTrigger>
          </TabsList>

          {/* Seletor de Período & Privacidade Integrados */}
          <div className="flex items-center gap-1.5 shrink-0 self-end lg:self-auto">
            <div className="flex items-center gap-1 bg-background/80 p-0.5 rounded-xl border border-border/50">
              {(["today", "week", "month"] as DashboardViewMode[]).map((mode) => (
                <Button
                  key={mode}
                  variant={viewMode === mode ? "default" : "ghost"}
                  size="sm"
                  onClick={() => handleViewModeChange(mode)}
                  className={cn(
                    "h-7 rounded-lg px-2.5 text-[11px] font-bold transition-all",
                    viewMode === mode
                      ? "bg-primary text-primary-foreground shadow-sm font-black"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {mode === "today" ? "Hoje" : mode === "week" ? "Esta Semana" : "Este Mês"}
                </Button>
              ))}
            </div>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleToggleHideFinancials}
                    className={cn(
                      "h-8 w-8 p-0 rounded-xl font-bold transition-colors border-border/80",
                      hideFinancials && "bg-amber-500/10 text-amber-600 border-amber-500/30",
                    )}
                  >
                    {hideFinancials ? (
                      <EyeOff className="h-3.5 w-3.5 text-amber-500" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="text-xs">
                    {hideFinancials ? "Exibir valores financeiros" : "Ocultar valores ao atender"}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

          {/* TAB 1: Operacional & Clínico */}
          <TabsContent value="overview" className="space-y-6 mt-0">
            <DailyBriefingBanner
              medicalReturnsCount={medicalReturns.length}
              churnRiskPatients={churnRiskList}
              birthdaysToday={birthdaysToday}
              overduePaymentsCount={overduePaymentsCount}
              overdueTotalAmount={overdueTotalAmount}
              hideFinancials={hideFinancials}
            />
            <ClinicPendingGrid />
            <CoreMetricsGrid
              metrics={metrics}
              isLoading={isLoading}
              hideFinancials={hideFinancials}
            />
            <TodayLiveSchedule
              appointments={appointments}
              isLoading={isLoading}
            />
            <FinancialAndClinicalCharts
              metrics={metrics}
              isLoading={isLoading}
              hideFinancials={hideFinancials}
            />
            <RetentionAndTeamCard
              therapists={therapists}
              isLoading={isLoading}
            />
          </TabsContent>

          {/* TAB 2: Desfechos Clínicos — PROMs, Conclusão, Visitas/Episódio */}
          <TabsContent value="outcomes" className="space-y-6 mt-0">
            <ClinicalOutcomesCard />
          </TabsContent>

          {/* TAB 3: Engajamento & Retenção — PES, Referral, 90 Days, HEP */}
          <TabsContent value="engagement" className="space-y-6 mt-0">
            <PatientEngagementCard />
          </TabsContent>

          {/* TAB 4: Gestão de Negócio & Unit Economics */}
          <TabsContent value="business" className="space-y-6 mt-0">
            <BusinessDecisionCenter hideFinancials={hideFinancials} />
          </TabsContent>

          {/* TAB 5: Funil Comercial & Conversão */}
          <TabsContent value="funnel" className="space-y-6 mt-0">
            <ConversionFunnelCard />
            <CapacityHeatmapCard />
          </TabsContent>

          {/* TAB 6: Saúde Operacional — Equipe, Burnout, Salas, Docs */}
          <TabsContent value="operations" className="space-y-6 mt-0">
            <OperationalHealthCard />
          </TabsContent>
        </Tabs>
      </div>
  );
}
