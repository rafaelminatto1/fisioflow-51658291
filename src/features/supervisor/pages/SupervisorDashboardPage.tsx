/**
 * SupervisorDashboardPage — R5 Fase 2.
 *
 * Cards de KPI (Pacientes Ativos, Consultas no Mes, Receita Mensal, Taxa
 * No-Show), tabela com top 5 protocolos e lista de alertas. Consome
 * GET /api/supervisor/kpis via React Query e exige header X-MFA-Verified
 * (gateado pela rota em src/routes/admin.tsx antes de montar este
 * componente).
 */

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { request } from "@/api/v2/base";
import { getMfaVerifiedHeader } from "@/features/supervisor/lib/mfaHeader";
import { AlertTriangle, Info, ShieldAlert, Users, CalendarDays, Banknote, Percent } from "lucide-react";

interface SupervisorKpisResponse {
  totalPatients: number;
  activeAppointments: number;
  monthlyRevenue: number;
  noShowRate: number;
  satisfactionScore: number;
  topProtocols: { name: string; count: number }[];
  alerts: { level: "info" | "warning" | "critical"; message: string }[];
}

interface KpiCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  hint?: string;
}

function KpiCard({ title, value, icon, hint }: KpiCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        {hint ? (
          <p className="text-xs text-muted-foreground mt-1">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

const ALERT_VARIANT: Record<
  "info" | "warning" | "critical",
  "default" | "destructive"
> = {
  info: "default",
  warning: "default",
  critical: "destructive",
};

const ALERT_ICON: Record<"info" | "warning" | "critical", React.ReactNode> = {
  info: <Info className="h-4 w-4" />,
  warning: <AlertTriangle className="h-4 w-4" />,
  critical: <ShieldAlert className="h-4 w-4" />,
};

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function defaultMonthRange(): { from: string; to: string } {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(first), to: iso(last) };
}

export function SupervisorDashboardPage() {
  const range = defaultMonthRange();
  const mfaHeader = getMfaVerifiedHeader();

  const { data, isLoading, error } = useQuery<SupervisorKpisResponse>({
    queryKey: ["supervisor", "kpis", range],
    queryFn: () =>
      request<SupervisorKpisResponse>(
        `/api/supervisor/kpis?from=${range.from}&to=${range.to}`,
        { headers: mfaHeader },
      ),
  });

  return (
    <div className="space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Portal Supervisor</h1>
        <p className="text-sm text-muted-foreground">
          Visão consolidada da operação clínica para o período de{" "}
          {range.from} a {range.to}. Sessão MFA obrigatória — ações sensíveis são
          registradas em supervisor_audit_log.
        </p>
      </header>

      {error ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Falha ao carregar KPIs</AlertTitle>
          <AlertDescription>
            Verifique se o token MFA está válido. Tente recarregar a página após
            confirmar o segundo fator.
          </AlertDescription>
        </Alert>
      ) : null}

      <section
        aria-label="KPIs"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4"
      >
        {isLoading || !data ? (
          <>
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </>
        ) : (
          <>
            <KpiCard
              title="Pacientes Ativos"
              value={data.totalPatients.toLocaleString("pt-BR")}
              icon={<Users className="h-4 w-4" />}
              hint="Total cadastrados na clínica"
            />
            <KpiCard
              title="Consultas no Mês"
              value={data.activeAppointments.toLocaleString("pt-BR")}
              icon={<CalendarDays className="h-4 w-4" />}
              hint="Agendamentos em aberto"
            />
            <KpiCard
              title="Receita Mensal"
              value={formatCurrency(data.monthlyRevenue)}
              icon={<Banknote className="h-4 w-4" />}
              hint="Pagamentos confirmados no período"
            />
            <KpiCard
              title="Taxa No-Show"
              value={formatPercent(data.noShowRate)}
              icon={<Percent className="h-4 w-4" />}
              hint={
                data.noShowRate > 0.07
                  ? "Acima da meta de 7%"
                  : "Dentro da meta (≤ 7%)"
              }
            />
          </>
        )}
      </section>

      <section aria-label="Top protocolos" className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Top 5 Protocolos</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : data.topProtocols.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sem sessões registradas no período.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Protocolo</TableHead>
                    <TableHead className="text-right">Sessões</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topProtocols.map((p) => (
                    <TableRow key={p.name}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.count.toLocaleString("pt-BR")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alertas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading || !data ? (
              <>
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </>
            ) : data.alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum alerta operacional no momento.
              </p>
            ) : (
              data.alerts.map((alert, idx) => (
                <Alert key={idx} variant={ALERT_VARIANT[alert.level]}>
                  {ALERT_ICON[alert.level]}
                  <AlertTitle className="capitalize">{alert.level}</AlertTitle>
                  <AlertDescription>{alert.message}</AlertDescription>
                </Alert>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      <footer className="text-xs text-muted-foreground">
        Ações nesta página geram auditoria em supervisor_audit_log com o header{" "}
        <Badge variant="outline">X-MFA-Verified</Badge>.
      </footer>
    </div>
  );
}

export default SupervisorDashboardPage;