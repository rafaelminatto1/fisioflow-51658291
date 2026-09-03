/**
 * VisualQAHistoryPage — histórico paginado de auditorias visuais.
 *
 * Consome GET /api/visual-qa/runs (com limit/offset) via React Query e renderiza
 * uma tabela com colunas ID, started_at, status e findings_count. Linhas com
 * status "running" recebem badge amarelo; "failed" vermelho; "passed" verde;
 * "cancelled" cinza — para inspeção rápida do estado das runs pós-deploy.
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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { request } from "@/api/v2/base";

interface QaAuditRunRow {
  id: string;
  trigger_source: string;
  commit_sha: string | null;
  deploy_url: string;
  environment: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  findings_count: number;
}

interface QaAuditRunsResponse {
  data: { runs: QaAuditRunRow[] };
}

const STATUS_VARIANT: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  running: "outline",
  passed: "secondary",
  failed: "destructive",
  cancelled: "outline",
};

function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_VARIANT[status] ?? "outline";
  const label =
    status === "running"
      ? "Em andamento"
      : status === "passed"
        ? "OK"
        : status === "failed"
          ? "Falhou"
          : status === "cancelled"
            ? "Cancelado"
            : status;
  return <Badge variant={variant}>{label}</Badge>;
}

function truncateId(id: string, head = 8, tail = 4) {
  if (id.length <= head + tail + 1) return id;
  return `${id.slice(0, head)}…${id.slice(-tail)}`;
}

function formatStartedAt(iso: string) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export function VisualQAHistoryPage() {
  const { data, isLoading, error } = useQuery<QaAuditRunsResponse>({
    queryKey: ["visual-qa", "runs", { limit: 20, offset: 0 }],
    queryFn: () => request<QaAuditRunsResponse>("/api/visual-qa/runs?limit=20&offset=0"),
  });

  const runs = data?.data.runs ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Histórico de Auditorias Visuais</h1>
        <p className="text-sm text-muted-foreground">
          Runs pós-deploy capturados pelo Browser Run. Use o ID da run na query de
          findings para inspeção detalhada.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Runs recentes</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : error ? (
            <div className="text-sm text-destructive">
              Falha ao carregar histórico de auditorias.
            </div>
          ) : runs.length === 0 ? (
            <div className="text-sm text-muted-foreground">
              Nenhuma run registrada. O trigger é feito pelo pipeline de deploy
              via POST /api/visual-qa/trigger com o header X-Internal-Token.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started at</TableHead>
                  <TableHead className="text-right">Findings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="font-mono text-xs">
                      {truncateId(run.id)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={run.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatStartedAt(run.started_at)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {run.findings_count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default VisualQAHistoryPage;