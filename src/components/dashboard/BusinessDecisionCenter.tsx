import React from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Calculator,
  Coins,
  Crown,
  DollarSign,
  PieChart as PieChartIcon,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { SafeResponsiveContainer } from "@/components/charts/SafeResponsiveContainer";

interface BusinessDecisionCenterProps {
  hideFinancials?: boolean;
}

const SPECIALTY_REVENUE_DATA = [
  { specialty: "Fisioterapia Ortopédica", revenue: 24500, patients: 112, color: "#0284c7" },
  { specialty: "Reabilitação Esportiva", revenue: 18200, patients: 68, color: "#10b981" },
  { specialty: "Pilates Clínico", revenue: 14800, patients: 54, color: "#06b6d4" },
  { specialty: "RPG & Postura", revenue: 9500, patients: 32, color: "#f59e0b" },
];

export function BusinessDecisionCenter({ hideFinancials = false }: BusinessDecisionCenterProps) {
  const cac = 120;
  const ltv = 1850;
  const ltvCacRatio = (ltv / cac).toFixed(1);
  const paybackSessions = 1.2;

  return (
    <div className="space-y-6 mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-500" />
              Inteligência de Negócio & Unit Economics
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Métricas de CAC, LTV, rentabilidade por especialidade e impacto de decisões
          </p>
        </div>
        <Badge
          variant="outline"
          className="self-start sm:self-auto border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-[10px] font-black uppercase tracking-wider px-2.5 py-1"
        >
          LTV/CAC: {ltvCacRatio}x (Excelente)
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. CAC vs LTV Card */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Eficiência de Aquisição
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900 dark:text-white">
                  {ltvCacRatio}x
                </span>
                <span className="text-xs font-bold text-emerald-600">Retorno sobre CAC</span>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <Crown className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>LTV Médio por Paciente:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {hideFinancials ? "••••••••" : `R$ ${ltv.toLocaleString("pt-BR")}`}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Custo de Aquisição (CAC):</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {hideFinancials ? "••••••••" : `R$ ${cac.toLocaleString("pt-BR")}`}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Payback do Paciente:</span>
              <span className="font-bold text-emerald-600">{paybackSessions} sessões</span>
            </div>
          </div>
        </Card>

        {/* 2. Simulador de Oportunidade de Receita (IA Recommendation) */}
        <Card className="rounded-[2rem] border border-sky-200/80 dark:border-sky-900/40 bg-sky-50/40 dark:bg-sky-950/20 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <Badge className="bg-sky-500 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full mb-1">
                Simulador de Oportunidade
              </Badge>
              <h3 className="text-xs font-black uppercase tracking-wider text-sky-950 dark:text-sky-200 mt-1">
                Redução de No-Show
              </h3>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white">
              <Zap className="h-5 w-5" />
            </div>
          </div>

          <p className="text-xs text-sky-800 dark:text-sky-300 mt-2 leading-relaxed font-medium">
            Se reduzirmos a taxa de no-show de <strong>11%</strong> para <strong>5%</strong> via
            confirmação ativa no WhatsApp, o incremento estimado é de:
          </p>

          <div className="mt-3 pt-2 border-t border-sky-200/60 dark:border-sky-900/40 flex items-center justify-between">
            <span className="text-lg font-black text-sky-950 dark:text-white">
              {hideFinancials ? "••••••••" : "+ R$ 4.850,00 / mês"}
            </span>
            <span className="text-[10px] font-bold uppercase text-sky-600 dark:text-sky-400">
              +28 sessões salvas
            </span>
          </div>
        </Card>

        {/* 3. Ticket Médio & Capacidade de Fechamento */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Taxa de Fechamento de Planos
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-black text-slate-900 dark:text-white">74%</span>
                <span className="text-xs font-bold text-emerald-600">Alta conversão</span>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Target className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Avaliações Iniciais no mês:</span>
              <span className="font-bold text-slate-900 dark:text-white">38</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Planos Fechados:</span>
              <span className="font-bold text-emerald-600">28 pacientes</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Média de sessões/plano:</span>
              <span className="font-bold text-slate-900 dark:text-white">10.4 sessões</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Receita por Especialidade / Linha de Cuidado */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart className="h-4 w-4 text-primary" />
              Faturamento por Linha de Cuidado & Especialidade
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Contribuição de cada área clínica na receita do período
            </p>
          </div>
        </CardHeader>

        <CardContent className="p-0 pt-2">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="h-56 w-full">
              <SafeResponsiveContainer width="100%" height="100%">
                <BarChart data={SPECIALTY_REVENUE_DATA} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <XAxis
                    type="number"
                    stroke="#94a3b8"
                    fontSize={10}
                    tickFormatter={(v) => (hideFinancials ? "••" : `R$ ${v / 1000}k`)}
                  />
                  <YAxis type="category" dataKey="specialty" stroke="#94a3b8" fontSize={11} width={140} tickLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 shadow-md text-xs">
                            <p className="font-bold">{payload[0]?.payload?.specialty}</p>
                            <p className="text-primary font-black mt-1">
                              {hideFinancials
                                ? "••••••••"
                                : Number(payload[0]?.value).toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                  })}
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {payload[0]?.payload?.patients} pacientes ativos
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="revenue" radius={[0, 8, 8, 0]}>
                    {SPECIALTY_REVENUE_DATA.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </SafeResponsiveContainer>
            </div>

            <div className="space-y-3">
              {SPECIALTY_REVENUE_DATA.map((item) => (
                <div
                  key={item.specialty}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <div>
                      <p className="text-xs font-black text-slate-900 dark:text-white">
                        {item.specialty}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {item.patients} pacientes ativos
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {hideFinancials
                      ? "••••••••"
                      : item.revenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
