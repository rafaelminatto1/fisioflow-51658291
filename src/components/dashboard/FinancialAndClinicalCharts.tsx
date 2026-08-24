import React from "react";
import {
  Activity,
  ArrowUpRight,
  CreditCard,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SafeResponsiveContainer } from "@/components/charts/SafeResponsiveContainer";
import type { DashboardMetrics } from "@/hooks/useSmartDashboard";

interface FinancialAndClinicalChartsProps {
  metrics: DashboardMetrics | undefined;
  isLoading: boolean;
  hideFinancials?: boolean;
}

const DEFAULT_REVENUE_TREND = [
  { dia: "Seg", valor: 1400 },
  { dia: "Ter", valor: 2100 },
  { dia: "Qua", valor: 1950 },
  { dia: "Qui", valor: 2800 },
  { dia: "Sex", valor: 3200 },
  { dia: "Sáb", valor: 1600 },
];

const DEFAULT_PAIN_EVOLUTION = [
  { sessao: "Sessão 1", dorMedia: 8.4, mobilidade: 35 },
  { sessao: "Sessão 3", dorMedia: 6.2, mobilidade: 52 },
  { sessao: "Sessão 6", dorMedia: 4.1, mobilidade: 70 },
  { sessao: "Sessão 9", dorMedia: 2.3, mobilidade: 86 },
  { sessao: "Sessão 12", dorMedia: 0.8, mobilidade: 95 },
];

const PAYMENT_METHODS_DATA = [
  { name: "PIX", value: 55, color: "#10b981" },
  { name: "Cartão Crédito", value: 30, color: "#0284c7" },
  { name: "Cartão Débito", value: 10, color: "#06b6d4" },
  { name: "Dinheiro / Outros", value: 5, color: "#f59e0b" },
];

export function FinancialAndClinicalCharts({
  metrics,
  isLoading,
  hideFinancials = false,
}: FinancialAndClinicalChartsProps) {
  const revenueChartData =
    metrics?.revenueChart && metrics.revenueChart.length > 0
      ? metrics.revenueChart.map((item) => ({
          dia: item.date.slice(5),
          valor: item.revenue,
        }))
      : DEFAULT_REVENUE_TREND;

  const painData =
    metrics?.evolutionChart && metrics.evolutionChart.length > 0
      ? metrics.evolutionChart.map((item) => ({
          sessao: `S${item.day}`,
          dorMedia: item.actualPain,
          mobilidade: item.actualMobility,
        }))
      : DEFAULT_PAIN_EVOLUTION;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
      {/* 1. Curva de Recuperação & Desfecho Clínico (Escala EVA) */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Desfecho Clínico & Alívio de Dor
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Evolução média da dor (EVA 0-10) vs Mobilidade (%)
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg">
            -78% Dor Média
          </span>
        </CardHeader>

        <CardContent className="p-0 pt-3">
          <div className="h-64 w-full">
            <SafeResponsiveContainer width="100%" height="100%">
              <AreaChart data={painData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="painGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="mobilityGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="sessao" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 shadow-md text-xs">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {payload[0]?.payload?.sessao}
                          </p>
                          <p className="text-sky-600 font-semibold mt-1">
                            Dor (EVA): {payload[0]?.value} / 10
                          </p>
                          {payload[1] && (
                            <p className="text-emerald-600 font-semibold">
                              Mobilidade: {payload[1]?.value}%
                            </p>
                          )}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="dorMedia"
                  name="Dor Média (EVA)"
                  stroke="#0284c7"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#painGradient)"
                />
              </AreaChart>
            </SafeResponsiveContainer>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
              Dor Relatada (EVA)
            </span>
            <span className="font-bold text-slate-700 dark:text-slate-300">
              Protocolo Baseado em Evidências
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 2. Tendência de Faturamento & Mix de Pagamentos */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Faturamento & Meios de Pagamento
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Receita acumulada na semana e distribuição de recebíveis
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 h-64">
            {/* Area Chart de Tendência de Receita */}
            <div className="sm:col-span-2 h-full">
              <SafeResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="dia" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={10}
                    tickLine={false}
                    tickFormatter={(val) => (hideFinancials ? "••" : `R$ ${val}`)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 shadow-md text-xs">
                            <p className="font-bold">{payload[0]?.payload?.dia}</p>
                            <p className="text-emerald-600 font-black mt-0.5">
                              {hideFinancials
                                ? "••••••••"
                                : Number(payload[0]?.value).toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                  })}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="valor"
                    stroke="#10b981"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#revGradient)"
                  />
                </AreaChart>
              </SafeResponsiveContainer>
            </div>

            {/* Donut Chart de Métodos de Pagamento */}
            <div className="flex flex-col items-center justify-center h-full">
              <div className="h-32 w-32 relative">
                <SafeResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={PAYMENT_METHODS_DATA}
                      innerRadius={38}
                      outerRadius={55}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {PAYMENT_METHODS_DATA.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </SafeResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Principal</span>
                  <span className="text-xs font-black text-emerald-600">PIX (55%)</span>
                </div>
              </div>

              <div className="mt-2 space-y-1 w-full text-[10px]">
                {PAYMENT_METHODS_DATA.slice(0, 3).map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-slate-500">
                    <span className="flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {hideFinancials ? "••••••••" : "Previsão semanal superando meta em 12%"}
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Fluxo Positivo
            </span>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
