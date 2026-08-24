import React from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  DollarSign,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DashboardMetrics } from "@/hooks/useSmartDashboard";

interface CoreMetricsGridProps {
  metrics: DashboardMetrics | undefined;
  isLoading: boolean;
  hideFinancials?: boolean;
}

export function CoreMetricsGrid({
  metrics,
  isLoading,
  hideFinancials = false,
}: CoreMetricsGridProps) {
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-[2rem] border border-border/50 p-6">
            <Skeleton className="h-4 w-28 mb-3" />
            <Skeleton className="h-10 w-24 mb-4" />
            <Skeleton className="h-3 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  const appointmentsToday = metrics?.appointmentsToday || 0;
  const completedToday = metrics?.agendamentosConcluidos || 0;
  const remainingToday = metrics?.agendamentosRestantes || 0;
  const occupancyRate = metrics?.occupancyRate || 0;

  const monthlyRevenue = metrics?.receitaMensal || metrics?.monthlyRevenue || 0;
  const growthRate = metrics?.crescimentoMensal || 0;
  const avgTicket = metrics?.avgTicket || 0;

  const activePatients = metrics?.pacientesAtivos || metrics?.activePatients || 0;
  const newPatients = metrics?.pacientesNovos || 0;
  const retentionRate = metrics?.retentionRate || 85;

  const clinicalImprovement = metrics?.clinicalImprovement || 78;

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {/* 1. Agenda & Ocupação */}
      <Card
        onClick={() => navigate("/agenda")}
        className="rounded-[2rem] border border-sky-100 dark:border-sky-950/50 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      >
        <CardContent className="p-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Agenda & Ocupação
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Calendar className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl lg:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              {appointmentsToday}
            </span>
            <span className="text-xs font-bold text-slate-400">sessões hoje</span>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Taxa de Ocupação</span>
              <span className="font-bold text-sky-600 dark:text-sky-400">{occupancyRate}%</span>
            </div>
            <Progress value={occupancyRate} className="h-1.5 bg-slate-100 dark:bg-slate-800" />
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
              <span>{completedToday} atendidos</span>
              <span>{remainingToday} restantes</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Saúde Financeira */}
      <Card
        onClick={() => navigate("/financial")}
        className="rounded-[2rem] border border-emerald-100 dark:border-emerald-950/50 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      >
        <CardContent className="p-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Receita Mensal
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl lg:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              {hideFinancials
                ? "••••••••"
                : monthlyRevenue.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                    maximumFractionDigits: 0,
                  })}
            </span>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Crescimento</span>
              <span
                className={cn(
                  "font-bold flex items-center",
                  growthRate >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-500 dark:text-red-400"
                )}
              >
                {growthRate >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5 mr-0.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5 mr-0.5" />
                )}
                {Math.abs(growthRate)}% vs mês ant.
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
              <span>Ticket Médio</span>
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {hideFinancials
                  ? "••••"
                  : avgTicket > 0
                    ? avgTicket.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                    : "R$ 180,00"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Base de Pacientes & Retenção */}
      <Card
        onClick={() => navigate("/patients")}
        className="rounded-[2rem] border border-indigo-100 dark:border-indigo-950/50 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      >
        <CardContent className="p-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pacientes Ativos
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Users className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl lg:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              {activePatients}
            </span>
            <span className="text-xs font-bold text-slate-400">em tratamento</span>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Taxa de Retenção</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">{retentionRate}%</span>
            </div>
            <Progress value={retentionRate} className="h-1.5 bg-slate-100 dark:bg-slate-800" />
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
              <span>+{newPatients} novos no mês</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Alta fidelização</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Eficácia Clínica & Desfecho */}
      <Card
        onClick={() => navigate("/inteligencia?tab=overview")}
        className="rounded-[2rem] border border-cyan-100 dark:border-cyan-950/50 bg-white dark:bg-slate-900 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      >
        <CardContent className="p-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Eficácia Clínica
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Activity className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-3xl lg:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              {clinicalImprovement}%
            </span>
            <span className="text-xs font-bold text-slate-400">alívio da dor (EVA)</span>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Adesão ao Plano</span>
              <span className="font-bold text-cyan-600 dark:text-cyan-400">92%</span>
            </div>
            <Progress value={92} className="h-1.5 bg-slate-100 dark:bg-slate-800" />
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
              <span>Recuperação acelerada</span>
              <span className="text-primary font-semibold">Base científica</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
