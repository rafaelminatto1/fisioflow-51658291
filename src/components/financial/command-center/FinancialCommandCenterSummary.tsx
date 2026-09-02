import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  Coins,
  FileSpreadsheet,
  HeartPulse,
  LineChart,
  Megaphone,
  Receipt,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Line, Tooltip, XAxis, YAxis } from "recharts";
import {
  type FinancialCommandCenterAlert,
  type FinancialCommandCenterData,
} from "@/api/v2/financial";
import { SafeResponsiveContainer } from "@/components/charts/SafeResponsiveContainer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_ROUTES, patientRoutes } from "@/lib/routing/appRoutes";
import { cn, formatCurrency } from "@/lib/utils";

interface FinancialCommandCenterSummaryProps {
  data: FinancialCommandCenterData;
  onNewTransaction: () => void;
}

function alertToneClasses(tone: FinancialCommandCenterAlert["tone"]) {
  if (tone === "critical") {
    return "border-rose-200/80 bg-rose-50/90 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-100";
  }

  if (tone === "warning") {
    return "border-amber-200/80 bg-amber-50/90 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-100";
  }

  return "border-sky-200/80 bg-sky-50/90 text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/20 dark:text-sky-100";
}

function toneBadgeClasses(tone: FinancialCommandCenterAlert["tone"]) {
  if (tone === "critical") return "bg-rose-500/10 text-rose-700 dark:text-rose-300";
  if (tone === "warning") return "bg-amber-500/10 text-amber-700 dark:text-amber-300";
  return "bg-sky-500/10 text-sky-700 dark:text-sky-300";
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  return (
    <Card className="overflow-hidden rounded-3xl border-white/70 bg-card shadow-[0_20px_70px_-45px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
              {label}
            </p>
            <p className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">
              {value}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{description}</p>
          </div>
          <div
            className={cn(
              "rounded-2xl p-3",
              tone === "success" && "bg-emerald-500/10 text-emerald-600",
              tone === "warning" && "bg-amber-500/10 text-amber-600",
              tone === "danger" && "bg-rose-500/10 text-rose-600",
              tone === "default" && "bg-primary/10 text-primary",
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickAction({
  to,
  label,
  description,
  icon: Icon,
}: {
  to: string;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      to={to}
      className="group flex min-w-[200px] items-center justify-between gap-4 rounded-2xl border border-white/70 bg-card px-4 py-3 shadow-[0_18px_40px_-35px_rgba(15,23,42,0.45)] transition-all hover:-translate-y-0.5 hover:border-primary/20 hover:bg-white dark:border-slate-800/70 dark:bg-slate-950/70 dark:hover:border-primary/40"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-950 dark:text-white">{label}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export function FinancialCommandCenterSummary({
  data,
  onNewTransaction,
}: FinancialCommandCenterSummaryProps) {
  const growthPositive = (data.summary?.monthlyGrowth ?? 0) >= 0;
  const aiData = data.integrations?.ai ?? {
    totalRequests: 0,
    avgLatency: 0,
    totalTokens: 0,
    gatewayTokens: 0,
    approximateCostBrl: 0,
  };
  const scheduleData = data.integrations?.schedule ?? {
    scheduledNext7Days: 0,
    noShowRate90d: 0,
  };
  const documentsData = data.documents ?? {
    receiptsInPeriod: 0,
    lastReceiptNumber: 0,
    pendingNfse: 0,
    authorizedNfse: 0,
    failedNfse: 0,
  };
  const recentDocs = data.recentDocuments ?? [];
  const suggestions = data.suggestions ?? [];
  const periodLabel = data.period?.label?.toLowerCase() ?? "selecionado";

  return (
    <div className="space-y-6">
      <div className="grid gap-3 xl:grid-cols-12">
        <Card className="overflow-hidden rounded-[28px] border-primary/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(241,248,255,0.94),rgba(238,252,246,0.88))] shadow-[0_30px_90px_-55px_rgba(37,99,235,0.45)] dark:border-primary/20 dark:bg-[linear-gradient(135deg,rgba(15,23,42,0.94),rgba(17,24,39,0.92),rgba(6,78,59,0.18))] xl:col-span-7">
          <CardContent className="flex h-full flex-col justify-between gap-6 p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3">
                <Badge className="rounded-full bg-card px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-700 shadow-sm dark:bg-slate-900/70 dark:text-slate-200">
                  Command Center Financeiro
                </Badge>
                <div className="space-y-2">
                  <h2 className="max-w-2xl text-2xl font-black tracking-tight text-slate-950 dark:text-white md:text-3xl">
                    O financeiro agora abre pelo que realmente exige decisão.
                  </h2>
                  <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                    Período {periodLabel} com visão unificada de caixa,
                    cobranças, agenda, CRM e marketing.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={onNewTransaction}
                  className="h-10 rounded-2xl px-5 font-bold shadow-sm"
                >
                  Nova transação
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-10 rounded-2xl border-primary/20 bg-card px-5 font-bold dark:bg-slate-950/40"
                >
                  <Link to={`${APP_ROUTES.FINANCIAL}?tab=collections&collections=receivables`}>
                    Ir para cobrança
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-3xl border border-white/70 bg-card p-4 dark:border-slate-800/70 dark:bg-slate-950/40">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
                  Saldo do período
                </p>
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {formatCurrency(data.summary.cashPosition)}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Badge
                    className={cn(
                      "rounded-full border-0 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em]",
                      growthPositive
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/10 text-rose-700 dark:text-rose-300",
                    )}
                  >
                    {growthPositive ? (
                      <TrendingUp className="mr-1 h-3 w-3" />
                    ) : (
                      <TrendingDown className="mr-1 h-3 w-3" />
                    )}
                    {Math.abs(data.summary.monthlyGrowth).toFixed(1)}%
                  </Badge>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    vs período anterior
                  </span>
                </div>
              </div>

              <div className="rounded-3xl border border-white/70 bg-card p-4 dark:border-slate-800/70 dark:bg-slate-950/40">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
                  Receita ajustada 30d
                </p>
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {formatCurrency(data.projection.adjustedExpectedRevenue)}
                </p>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Bruto de {formatCurrency(data.projection.rawExpectedRevenue)} com ajuste de
                  no-show.
                </p>
              </div>

              <div className="rounded-3xl border border-white/70 bg-card p-4 dark:border-slate-800/70 dark:bg-slate-950/40">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
                  Sessões previstas 30d
                </p>
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {data.projection.scheduledSessions}
                </p>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  No-show recente em {(data.projection.noShowRate * 100).toFixed(1)}% no horizonte
                  projetado.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
          <CardContent className="space-y-4 p-5 md:p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-emerald-500/10 p-2 text-emerald-600">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-black text-slate-950 dark:text-white">
                  Ações rápidas conectadas
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Atalhos para os fluxos que destravam caixa.
                </p>
              </div>
            </div>

            <div className="grid gap-2 xl:col-span-5">
              <QuickAction
                to={APP_ROUTES.AGENDA}
                label="Agenda"
                description="Ajustar ocupação e faltas"
                icon={CalendarDays}
              />
              <QuickAction
                to={APP_ROUTES.PATIENTS}
                label="Pacientes"
                description="Ver risco e saldos"
                icon={Users}
              />
              <QuickAction
                to="/crm"
                label="CRM"
                description="Atacar pipeline quente"
                icon={ClipboardList}
              />
              <QuickAction
                to="/marketing/dashboard"
                label="Marketing"
                description="ROI, recall e referrals"
                icon={Megaphone}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <StatCard
          label="Caixa disponível"
          value={formatCurrency(data.summary.cashPosition)}
          description="Leitura líquida do período selecionado."
          icon={Wallet}
          tone="success"
        />
        <StatCard
          label="A receber"
          value={formatCurrency(data.summary.pendingReceivables)}
          description={`${data.collections.overdueCount} vencidas + ${data.collections.dueTodayCount} hoje`}
          icon={TrendingUp}
          tone="warning"
        />
        <StatCard
          label="A pagar"
          value={formatCurrency(data.summary.pendingPayables)}
          description="Passivos abertos do financeiro."
          icon={FileSpreadsheet}
          tone="default"
        />
        <StatCard
          label="Inadimplência"
          value={formatCurrency(data.summary.overdueAmount)}
          description="Valor já vencido e em risco de caixa."
          icon={TrendingDown}
          tone="danger"
        />
        <StatCard
          label="Ticket médio"
          value={formatCurrency(data.summary.averageTicket)}
          description="Baseado em sessões atendidas."
          icon={Activity}
          tone="default"
        />
        <StatCard
          label="Margem estimada"
          value={`${data.summary.estimatedMargin.toFixed(1)}%`}
          description={`Efetivação em ${data.summary.collectionRate.toFixed(0)}% no período.`}
          icon={LineChart}
          tone={data.summary.estimatedMargin >= 0 ? "success" : "danger"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="grid gap-4 xl:col-span-7">
          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
              <div>
                <CardTitle className="text-lg font-black tracking-tight text-slate-950 dark:text-white">
                  Fluxo de caixa e projeção 30 dias
                </CardTitle>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Entradas, saídas, saldo acumulado e forecast operacional na mesma leitura.
                </p>
              </div>
              <Button asChild variant="ghost" className="rounded-2xl text-xs font-bold">
                <Link to={`${APP_ROUTES.FINANCIAL}?tab=cashflow`}>
                  Abrir fluxo
                  <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 pt-2">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-emerald-500/8 p-3">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700/70 dark:text-emerald-300/70">
                    Entradas
                  </p>
                  <p className="mt-2 text-xl font-black text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(data.cashflow.totals.income)}
                  </p>
                </div>
                <div className="rounded-2xl bg-rose-500/8 p-3">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-700/70 dark:text-rose-300/70">
                    Saídas
                  </p>
                  <p className="mt-2 text-xl font-black text-rose-700 dark:text-rose-300">
                    {formatCurrency(data.cashflow.totals.expense)}
                  </p>
                </div>
                <div className="rounded-2xl bg-primary/8 p-3">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/70">
                    Saldo acumulado
                  </p>
                  <p className="mt-2 text-xl font-black text-slate-950 dark:text-white">
                    {formatCurrency(data.cashflow.totals.balance)}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700/70 dark:text-emerald-300/70">
                    Agenda bruta 30d
                  </p>
                  <p className="mt-2 text-xl font-black text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(data.projection.rawExpectedRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-emerald-800/70 dark:text-emerald-200/70">
                    {data.projection.scheduledSessions} sessões mapeadas na projeção.
                  </p>
                </div>
                <div className="rounded-2xl border border-primary/10 bg-primary/5 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/70">
                    Receita ajustada
                  </p>
                  <p className="mt-2 text-xl font-black text-slate-950 dark:text-white">
                    {formatCurrency(data.projection.adjustedExpectedRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    No-show recente em {(data.projection.noShowRate * 100).toFixed(1)}%.
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-100 bg-amber-50/80 p-4 dark:border-amber-900/40 dark:bg-amber-950/20">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-700/70 dark:text-amber-300/70">
                    Carteira de pacotes
                  </p>
                  <p className="mt-2 text-xl font-black text-amber-700 dark:text-amber-300">
                    {formatCurrency(data.projection.packageInventoryValue)}
                  </p>
                  <p className="mt-1 text-xs text-amber-800/70 dark:text-amber-200/70">
                    Valor ainda não realizado nos pacotes ativos.
                  </p>
                </div>
              </div>

              <div className="h-[280px] w-full">
                <SafeResponsiveContainer className="h-full" minHeight={280}>
                  <AreaChart data={data.cashflow.points}>
                    <defs>
                      <linearGradient id="command-center-income" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="command-center-expense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity={0.24} />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 6" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      tickFormatter={(value) => `R$${Math.round(value / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value: number) => formatCurrency(Number(value))}
                      contentStyle={{
                        borderRadius: "18px",
                        border: "1px solid rgba(226,232,240,0.8)",
                        boxShadow: "0 24px 60px -40px rgba(15,23,42,0.45)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke="#10b981"
                      fill="url(#command-center-income)"
                      strokeWidth={2.5}
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke="#ef4444"
                      fill="url(#command-center-expense)"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="balance"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </AreaChart>
                </SafeResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
              <div>
                <CardTitle className="text-base font-black text-slate-950 dark:text-white">
                  Movimentações recentes
                </CardTitle>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Lançamentos que ajudam a validar o que entrou e saiu do caixa.
                </p>
              </div>
              <Button asChild variant="ghost" className="rounded-2xl text-xs font-bold">
                <Link to={`${APP_ROUTES.FINANCIAL}?tab=billing&billing=operations`}>
                  Abrir faturamento
                  <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recentTransactions.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Sem movimentações recentes registradas no financeiro.
                </p>
              ) : (
                data.recentTransactions.slice(0, 5).map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-muted p-4 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-950 dark:text-white">
                        {transaction.description}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {transaction.tipo} •{" "}
                        {new Date(transaction.createdAt).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-950 dark:text-white">
                        {formatCurrency(transaction.amount)}
                      </p>
                      <Badge className="mt-1 rounded-full border-0 bg-slate-900/5 text-[10px] font-black uppercase tracking-[0.16em] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        {transaction.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 xl:col-span-5">
          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Alertas operacionais
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.alerts.length === 0 ? (
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/90 p-4 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-100">
                  Nenhum alerta crítico no momento. O hub segue estável para o período selecionado.
                </div>
              ) : (
                data.alerts.map((alert) => (
                  <Link
                    key={alert.id}
                    to={alert.href}
                    className={cn(
                      "block rounded-2xl border p-4 transition-all hover:-translate-y-0.5",
                      alertToneClasses(alert.tone),
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2">
                        <Badge
                          className={cn(
                            "rounded-full border-0 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em]",
                            toneBadgeClasses(alert.tone),
                          )}
                        >
                          {alert.tone === "critical"
                            ? "Crítico"
                            : alert.tone === "warning"
                              ? "Atenção"
                              : "Monitorar"}
                        </Badge>
                        <div>
                          <p className="text-sm font-black">{alert.title}</p>
                          <p className="mt-1 text-xs opacity-80">{alert.description}</p>
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 opacity-60" />
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
                <Wallet className="h-4 w-4 text-primary" />
                Cobranças a fazer hoje
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.collections.todayCollections.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Nenhuma cobrança urgente para hoje ou vencida no momento.
                </p>
              ) : (
                data.collections.todayCollections.map((account) => {
                  const accountContent = (
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-950 dark:text-white">
                          {account.patientName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {account.description}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-slate-950 dark:text-white">
                          {formatCurrency(account.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Vence {account.dueDate || "sem data"}
                        </p>
                      </div>
                    </div>
                  );

                  if (account.patientId) {
                    return (
                      <Link
                        key={account.id}
                        to={patientRoutes.profile(account.patientId)}
                        className="block rounded-2xl border border-slate-100 bg-muted p-4 transition-all hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/60"
                      >
                        {accountContent}
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={account.id}
                      className="rounded-2xl border border-slate-100 bg-muted p-4 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      {accountContent}
                    </div>
                  );
                })
              )}
              <Button asChild variant="outline" className="w-full rounded-2xl font-bold">
                <Link to={`${APP_ROUTES.FINANCIAL}?tab=collections&collections=receivables`}>
                  Abrir central de cobrança
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-4">
        <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
              <HeartPulse className="h-4 w-4 text-rose-500" />
              Pacientes com risco financeiro
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.integrations.patients.riskPatients.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Nenhum paciente em destaque por saldo ou faltas no período.
              </p>
            ) : (
              data.integrations.patients.riskPatients.map((patient) => (
                <Link
                  key={patient.id}
                  to={patientRoutes.profile(patient.id)}
                  className="block rounded-2xl border border-slate-100 bg-muted p-4 transition-all hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-950 dark:text-white">
                        {patient.fullName}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Última sessão: {patient.lastAppointment || "sem registro"} •{" "}
                        {patient.missedCount} faltas
                      </p>
                    </div>
                    <p className="text-sm font-black text-rose-600">
                      {formatCurrency(patient.openAmount)}
                    </p>
                  </div>
                </Link>
              ))
            )}
            <Button asChild variant="ghost" className="rounded-2xl px-0 text-xs font-bold">
              <Link to={APP_ROUTES.PATIENTS}>
                Abrir pacientes
                <ArrowRight className="ml-2 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
              <ClipboardList className="h-4 w-4 text-primary" />
              CRM + Marketing no caixa
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-primary/8 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary/70">
                  Pipeline ativo
                </p>
                <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                  {data.integrations.crm.pipelineLeads}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {data.integrations.crm.hotLeads} leads quentes • estágio líder{" "}
                  {data.integrations.crm.topStage.name}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-500/8 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-700/70 dark:text-emerald-300/70">
                  Marketing acionável
                </p>
                <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                  {data.integrations.marketing.recallActive}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  recalls ativos • {data.integrations.marketing.referralRedemptions} referrals no
                  período
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-muted p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    Tarefas atrasadas no CRM
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.integrations.crm.overdueTasks} atrasadas •{" "}
                    {data.integrations.crm.openTasks} abertas
                  </p>
                </div>
                <Button asChild variant="outline" className="rounded-2xl font-bold">
                  <Link to="/crm">Abrir CRM</Link>
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-muted p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-950 dark:text-white">
                    Agenda com impacto em receita
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.integrations.schedule.scheduledNext7Days} sessões em 7 dias • no-show
                    recente {(data.integrations.schedule.noShowRate90d * 100).toFixed(1)}%
                  </p>
                </div>
                <Button asChild variant="outline" className="rounded-2xl font-bold">
                  <Link to={APP_ROUTES.AGENDA}>Ver agenda</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
              <Sparkles className="h-4 w-4 text-primary" />
              Inteligência Clínica
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-indigo-500/8 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-indigo-700/70 dark:text-indigo-300/70">
                  Total de Requisições
                </p>
                <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                  {aiData.totalRequests}
                </p>
                <div className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="h-3 w-3" />
                  {aiData.avgLatency.toFixed(0)}ms latência média
                </div>
              </div>
              <div className="rounded-2xl bg-amber-500/8 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-700/70 dark:text-amber-300/70">
                  Tokens Consumidos
                </p>
                <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                  {(aiData.totalTokens / 1000).toFixed(1)}k
                </p>
                <div className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Zap className="h-3 w-3" />
                  {(
                    (aiData.gatewayTokens / (aiData.totalTokens || 1)) * 100 ||
                    0
                  ).toFixed(0)}
                  % via Gateway
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-emerald-500/10 p-2 text-emerald-600">
                    <Coins className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-950 dark:text-white">
                      Investimento Estimado
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Custo aproximado em IA para o período
                    </p>
                  </div>
                </div>
                <p className="text-lg font-black text-emerald-600">
                  {formatCurrency(aiData.approximateCostBrl)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-muted p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                A FisioFlow utiliza modelos de alta performance para resumos SOAP e triagem,
                otimizando o tempo clínico do terapeuta em até 15 min por sessão.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-black text-slate-950 dark:text-white">
                <Receipt className="h-4 w-4 text-primary" />
                Documentos recentes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-muted p-4 dark:bg-slate-900/60">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    Recibos emitidos
                  </p>
                  <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                    {documentsData.receiptsInPeriod}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Último número #{documentsData.lastReceiptNumber}
                  </p>
                </div>
                <div className="rounded-2xl bg-muted p-4 dark:bg-slate-900/60">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    NFS-e
                  </p>
                  <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
                    {documentsData.pendingNfse}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    pendentes • {documentsData.authorizedNfse} autorizadas •{" "}
                    {documentsData.failedNfse} com erro
                  </p>
                </div>
              </div>
              {recentDocs.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Sem documentos recentes emitidos no período.
                </p>
              ) : (
                data.recentDocuments.slice(0, 4).map((document) => (
                  <Link
                    key={document.id}
                    to={document.href}
                    className="block rounded-2xl border border-slate-100 bg-muted p-4 transition-all hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-950 dark:text-white">
                          {document.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {document.counterpart}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-slate-950 dark:text-white">
                          {formatCurrency(document.amount)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {document.status}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))
              )}
              <Button asChild variant="outline" className="w-full rounded-2xl font-bold">
                <Link to={`${APP_ROUTES.FINANCIAL}?tab=documents&documents=receipts`}>
                  Abrir documentos
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-white/70 bg-card shadow-[0_24px_70px_-52px_rgba(15,23,42,0.45)] dark:border-slate-800/80 dark:bg-slate-950/70">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-black text-slate-950 dark:text-white">
                IA financeira acionável
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.suggestions.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  A IA não apontou novas ações prioritárias para o período atual.
                </p>
              ) : (
                data.suggestions.map((suggestion) => (
                  <Link
                    key={suggestion.id}
                    to={suggestion.href}
                    className="block rounded-2xl border border-slate-100 bg-muted p-4 transition-all hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <p className="text-sm font-bold text-slate-950 dark:text-white">
                      {suggestion.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {suggestion.description}
                    </p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
