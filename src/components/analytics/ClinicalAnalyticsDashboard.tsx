/**
 * Clinical Analytics Dashboard
 *
 * Displays compact clinical insights and outcomes from BigQuery.
 */

import React from "react";
import { SafeResponsiveContainer } from "@/components/charts/SafeResponsiveContainer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useClinicalAnalytics } from "@/hooks/useClinicalAnalytics";
import { Users, Activity, TrendingUp, AlertCircle, Dumbbell, Clock, RefreshCw, BarChart2 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#06b6d4"];

export function ClinicalAnalyticsDashboard() {
  const { dashboard, topExercises, isLoading, error, refetch } = useClinicalAnalytics();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="rounded-2xl border border-border/80 p-4">
              <Skeleton className="h-16 w-full rounded-xl" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-[240px] w-full rounded-2xl" />
          <Skeleton className="h-[240px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center border border-dashed border-border/80 rounded-2xl bg-card space-y-3">
        <AlertCircle className="h-10 w-10 mx-auto text-destructive" />
        <h3 className="text-sm font-bold text-foreground">Não foi possível carregar o Analytics Clínico</h3>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Verifique a conexão de dados ou tente recarregar as métricas.
        </p>
        <Button onClick={refetch} variant="outline" size="sm" className="h-9 px-4 rounded-xl text-xs font-semibold">
          <RefreshCw className="mr-2 h-3.5 w-3.5" />
          Tentar Novamente
        </Button>
      </div>
    );
  }

  const hasTopExercises = (topExercises?.length || 0) > 0;
  const hasPainRegions = (dashboard?.topPainRegions?.length || 0) > 0;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center font-bold">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-foreground">Analytics Clínico & Desfechos</h3>
            <p className="text-xs text-muted-foreground">
              Métricas de adesão, sessões realizadas e prescrições terapêuticas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Badge variant="secondary" className="bg-brand-blue/10 text-brand-blue border-0 text-xs font-semibold px-2.5 py-1">
            BigQuery Sync
          </Badge>
          <Button
            onClick={refetch}
            variant="outline"
            size="sm"
            className="h-8 px-3 rounded-xl border-border/80 text-xs font-semibold gap-1.5 hover:bg-brand-blue/5 hover:text-brand-blue"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Atualizar</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards (Compact 4-column Grid) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KPICard
          title="Total de Pacientes"
          value={dashboard?.totalPatients || 0}
          icon={<Users className="h-4 w-4" />}
          description="Total na base clínica"
        />
        <KPICard
          title="Sessões Realizadas"
          value={dashboard?.completedAppointments || 0}
          icon={<Activity className="h-4 w-4" />}
          description="Sessões concluídas"
        />
        <KPICard
          title="Engajamento Geral"
          value={`${dashboard?.engagementScore || 0}%`}
          icon={<TrendingUp className="h-4 w-4" />}
          description="Taxa de adesão aos treinos"
        />
        <KPICard
          title="Tempo Médio"
          value={`${dashboard?.avgSessionDuration || 0} min`}
          icon={<Clock className="h-4 w-4" />}
          description="Duração média da sessão"
        />
      </div>

      {/* Charts (Compact 2-column Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Exercises */}
        <Card className="border border-border/80 bg-card rounded-2xl shadow-xs overflow-hidden">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-brand-blue" />
              Exercícios Mais Prescritos
            </CardTitle>
            <CardDescription className="text-xs">Frequência de prescrição por categoria clínica</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {hasTopExercises ? (
              <div className="h-[220px]">
                <SafeResponsiveContainer className="h-full" minHeight={220}>
                  <BarChart data={topExercises}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: "0.75rem", fontSize: "12px" }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {topExercises?.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </SafeResponsiveContainer>
              </div>
            ) : (
              <div className="h-[180px] rounded-xl border border-dashed border-border/60 flex flex-col items-center justify-center gap-2 text-center p-4">
                <BarChart2 className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-xs font-semibold text-muted-foreground">Nenhuma prescrição computada no período</p>
                <span className="text-[11px] text-muted-foreground/80">Os dados são sincronizados automaticamente conforme as sessões são evoluídas.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pain Analysis */}
        <Card className="border border-border/80 bg-card rounded-2xl shadow-xs overflow-hidden">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-rose-500" />
              Distribuição de Regiões de Dor
            </CardTitle>
            <CardDescription className="text-xs">Principais queixas mapeadas no prontuário</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {hasPainRegions ? (
              <div className="h-[220px]">
                <SafeResponsiveContainer className="h-full" minHeight={220}>
                  <PieChart>
                    <Pie
                      data={dashboard?.topPainRegions || []}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {(dashboard?.topPainRegions || []).map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: "0.75rem", fontSize: "12px" }} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                  </PieChart>
                </SafeResponsiveContainer>
              </div>
            ) : (
              <div className="h-[180px] rounded-xl border border-dashed border-border/60 flex flex-col items-center justify-center gap-2 text-center p-4">
                <Activity className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-xs font-semibold text-muted-foreground">Nenhum mapa de dor registrado</p>
                <span className="text-[11px] text-muted-foreground/80">Conforme os mapas de dor dos pacientes forem preenchidos, os clusters aparecerão aqui.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KPICard({
  title,
  value,
  icon,
  description,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  description: string;
}) {
  return (
    <Card className="border border-border/80 bg-card rounded-2xl shadow-xs p-3.5 sm:p-4 flex flex-col justify-between hover:border-brand-blue/30 transition-all">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-muted-foreground">{title}</p>
        <div className="h-7 w-7 rounded-lg bg-brand-blue/10 text-brand-blue flex items-center justify-center">
          {icon}
        </div>
      </div>
      <div className="mt-2.5">
        <div className="text-xl font-extrabold text-foreground tracking-tight">{value}</div>
        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{description}</p>
      </div>
    </Card>
  );
}
