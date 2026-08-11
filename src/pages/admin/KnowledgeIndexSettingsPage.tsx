import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, BookOpen, CheckCircle2, Database, Dumbbell, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { request } from "@/api/v2/base";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

type KnowledgeType = "exercises" | "protocols" | "wiki";
type ReindexStatus = { errors: number; pending: number; errorKeys: string[] };

const SOURCES: Array<{ id: KnowledgeType; label: string; description: string; icon: typeof BookOpen }> = [
  { id: "exercises", label: "Exercícios", description: "Biblioteca clínica e contraindicações", icon: Dumbbell },
  { id: "protocols", label: "Protocolos", description: "Protocolos e progressões da clínica", icon: BookOpen },
  { id: "wiki", label: "Wiki", description: "Base técnica e artigos internos", icon: Database },
];

export default function KnowledgeIndexSettingsPage() {
  const [selected, setSelected] = useState<KnowledgeType[]>(["exercises", "protocols", "wiki"]);
  const [status, setStatus] = useState<ReindexStatus>({ errors: 0, pending: 0, errorKeys: [] });
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [starting, setStarting] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const result = await request<ReindexStatus>("/api/ai-search/reindex/status");
      setStatus(result);
    } catch (error) {
      if ((error as { status?: number }).status !== 403) {
        toast.error("Não foi possível consultar o status da indexação.");
      }
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (status.pending === 0) return;
    const timer = window.setInterval(() => void loadStatus(), 5000);
    return () => window.clearInterval(timer);
  }, [status.pending, loadStatus]);

  const allSelected = selected.length === SOURCES.length;
  const statusLabel = useMemo(() => {
    if (status.pending > 0) return `${status.pending} item(ns) em processamento`;
    if (status.errors > 0) return `${status.errors} item(ns) com erro`;
    return "Base sincronizada";
  }, [status]);

  const toggleSource = (source: KnowledgeType) => {
    setSelected((current) =>
      current.includes(source) ? current.filter((item) => item !== source) : [...current, source],
    );
  };

  const startReindex = async () => {
    if (selected.length === 0 || starting) return;
    const names = SOURCES.filter((source) => selected.includes(source.id)).map((source) => source.label).join(", ");
    if (!window.confirm(`Reindexar ${names}? A operação pode levar alguns minutos.`)) return;

    setStarting(true);
    try {
      const result = await request<{ success: boolean; enqueued: Record<KnowledgeType, number> }>("/api/ai-search/reindex", {
        method: "POST",
        body: JSON.stringify({ types: selected }),
      });
      const total = Object.values(result.enqueued).reduce((sum, count) => sum + count, 0);
      toast.success(`${total} item(ns) enfileirado(s) para reindexação.`);
      await loadStatus();
    } catch (error) {
      const statusCode = (error as { status?: number }).status;
      toast.error(statusCode === 403 ? "Apenas administradores podem reindexar a base." : "Falha ao iniciar a reindexação.");
    } finally {
      setStarting(false);
    }
  };

  return (
    <main className="container mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <div className="flex items-center gap-2 text-primary"><Sparkles className="h-5 w-5" /><span className="text-sm font-semibold">Inteligência clínica</span></div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">IA e Conhecimento</h1>
        <p className="mt-2 text-muted-foreground">Atualize a base usada pelo assistente de prescrição com o conteúdo da sua clínica.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Reindexar base clínica</CardTitle>
          <CardDescription>A operação apenas atualiza a busca da IA. Nenhum exercício é aplicado automaticamente a pacientes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 md:grid-cols-3">
            {SOURCES.map(({ id, label, description, icon: Icon }) => (
              <label key={id} className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 hover:bg-muted/50">
                <Checkbox checked={selected.includes(id)} onCheckedChange={() => toggleSource(id)} />
                <span className="space-y-1"><span className="flex items-center gap-2 font-medium"><Icon className="h-4 w-4 text-primary" />{label}</span><span className="block text-xs text-muted-foreground">{description}</span></span>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setSelected(allSelected ? [] : SOURCES.map((source) => source.id))}>{allSelected ? "Limpar seleção" : "Selecionar tudo"}</Button>
            <Button onClick={() => void startReindex()} disabled={selected.length === 0 || starting}>
              {starting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              {starting ? "Enfileirando…" : "Reindexar selecionados"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div><CardTitle className="text-lg">Status da indexação</CardTitle><CardDescription>Atualizado automaticamente durante o processamento.</CardDescription></div>
          <Button variant="ghost" size="icon" onClick={() => void loadStatus()} disabled={loadingStatus}><RefreshCw className={loadingStatus ? "h-4 w-4 animate-spin" : "h-4 w-4"} /></Button>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2"><Badge variant={status.pending > 0 ? "secondary" : status.errors > 0 ? "destructive" : "default"}>{status.pending > 0 ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : status.errors > 0 ? <AlertCircle className="mr-1 h-3 w-3" /> : <CheckCircle2 className="mr-1 h-3 w-3" />}{statusLabel}</Badge></div>
          {status.errors > 0 && <p className="mt-3 text-sm text-destructive">Alguns documentos não foram indexados. Corrija o conteúdo e execute novamente.</p>}
        </CardContent>
      </Card>
    </main>
  );
}
