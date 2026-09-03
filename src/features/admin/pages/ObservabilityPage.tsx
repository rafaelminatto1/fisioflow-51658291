/**
 * ObservabilityPage — dashboard admin de observabilidade (R5 / Fase 4).
 *
 * 3 widgets:
 *   1. Latência (p50/p95/p99 com sparkline SVG simples)
 *   2. Error rate (count + %)
 *   3. Copilot usage (requests/hora agregadas das últimas 24h)
 *
 * Sem teste de UI (cobertura via integração contra o backend).
 * Consome:
 *   - GET /api/health/metrics   → summary (requests, p50/p95/p99, errorRatePct, topRoutes)
 *   - GET /api/admin/metrics/copilot  → byOrg[] com toolCalls + approvals
 */

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { request } from "@/api/v2/base";

interface HealthMetricsSummary {
  window: string;
  summary: {
    requests: number;
    p50_ms: number;
    p95_ms: number;
    p99_ms: number;
    errors5xx: number;
    errorRatePct: number;
  };
  topRoutes: Array<{ route?: string; requests?: number }>;
}

interface CopilotByOrg {
  org: string;
  toolCalls: number;
  approvalsGranted: number;
  approvalsRejected: number;
}

interface CopilotResponse {
  data: { window: string; byOrg: CopilotByOrg[] };
}

/** Sparkline SVG simples — polyline com width=120, height=24. */
function Sparkline({ values, stroke = "currentColor" }: { values: number[]; stroke?: string }) {
  if (values.length === 0) return null;
  const w = 120;
  const h = 24;
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const points = values
    .map((v, i) => `${i * step},${h - (v / max) * (h - 4) - 2}`)
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="text-muted-foreground"
      aria-hidden="true"
    >
      <polyline fill="none" stroke={stroke} strokeWidth={1.5} points={points} />
    </svg>
  );
}

function pct(n: number): string {
  return `${n.toFixed(3)}%`;
}

export function ObservabilityPage() {
  const metrics = useQuery<{ data: HealthMetricsSummary }>({
    queryKey: ["observability", "health-metrics"],
    queryFn: () => request<{ data: HealthMetricsSummary }>("/api/health/metrics"),
    refetchInterval: 60_000,
  });

  const copilot = useQuery<CopilotResponse>({
    queryKey: ["observability", "copilot"],
    queryFn: () => request<CopilotResponse>("/api/admin/metrics/copilot"),
    refetchInterval: 60_000,
  });

  const summary = metrics.data?.data.summary;
  const topRoutes = metrics.data?.data.topRoutes ?? [];
  const byOrg = copilot.data?.data.byOrg ?? [];

  // Gera série pseudo-tempo para o sparkline baseada nos top routes
  // (sem série temporal real do AE: usa-se o volume como proxy).
  const sparklineValues = topRoutes.slice(0, 10).map((r) => Number(r.requests ?? 0));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Observabilidade</h1>
        <p className="text-sm text-muted-foreground">
          Métricas ao vivo da API e uso do copiloto. Atualiza a cada 60s.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Widget 1 — Latência */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Latência (última 1h)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {metrics.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : !summary ? (
              <div className="text-sm text-destructive">Falha ao carregar.</div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <div className="text-xs text-muted-foreground">p50</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {summary.p50_ms}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">p95</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {summary.p95_ms}ms
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">p99</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {summary.p99_ms}ms
                    </div>
                  </div>
                </div>
                <Sparkline values={sparklineValues} />
              </>
            )}
          </CardContent>
        </Card>

        {/* Widget 2 — Error rate */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Error rate (última 1h)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : !summary ? (
              <div className="text-sm text-destructive">Falha ao carregar.</div>
            ) : (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-semibold tabular-nums">
                    {pct(summary.errorRatePct)}
                  </span>
                  <Badge variant={summary.errorRatePct > 1 ? "destructive" : "secondary"}>
                    {summary.errors5xx} erros 5xx
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Base: {summary.requests.toLocaleString("pt-BR")} requisições.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Widget 3 — Copilot usage */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Copiloto (últimas 24h)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {copilot.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : byOrg.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                Nenhuma chamada registrada.
              </div>
            ) : (
              <>
                <div className="text-3xl font-semibold tabular-nums">
                  {byOrg.reduce((acc, o) => acc + o.toolCalls, 0).toLocaleString("pt-BR")}
                </div>
                <p className="text-xs text-muted-foreground">
                  tool calls totais · {byOrg.length} orgs
                </p>
                <ul className="mt-2 space-y-1 text-xs">
                  {byOrg.slice(0, 3).map((o) => (
                    <li key={o.org} className="flex justify-between gap-2">
                      <span className="truncate font-mono">{o.org}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {o.toolCalls.toLocaleString("pt-BR")}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default ObservabilityPage;