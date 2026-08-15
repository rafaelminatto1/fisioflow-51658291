import { useEffect, useState, useCallback } from "react";
import { Check, X, Dumbbell, ExternalLink, ClipboardList, RefreshCw, CheckCircle2 } from "lucide-react";
import { exerciseImportApi, type ImportCandidate } from "@/api/v2/exercises";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function ExerciseCuration() {
  const [items, setItems] = useState<ImportCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await exerciseImportApi.candidates("pending");
      setItems(res.data ?? []);
    } catch (e) {
      setError((e as Error).message ?? "Falha ao carregar candidatos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = useCallback(async (id: string, action: "approve" | "reject") => {
    setBusyId(id);
    try {
      await (action === "approve" ? exerciseImportApi.approve(id) : exerciseImportApi.reject(id));
      setItems((prev) => prev.filter((c) => c.id !== id));
    } catch (e) {
      setError((e as Error).message ?? "Falha na ação");
    } finally {
      setBusyId(null);
    }
  }, []);

  return (
    <div className="w-full px-4 sm:px-6 py-4 space-y-6">
      {/* Header Banner */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center font-bold">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Fila de Curadoria de Exercícios</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Revise, aprove ou descarte novos exercícios importados de fontes externas antes de liberar na biblioteca.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="bg-brand-blue/10 text-brand-blue border border-brand-blue/20 font-semibold px-3 py-1 text-xs">
            {loading ? "Carregando…" : `${items.length} pendente(s)`}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={load}
            disabled={loading}
            className="h-9 px-3 rounded-xl border-border/80 text-xs font-semibold gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Atualizar</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <div className="rounded-2xl border border-dashed border-border/80 bg-card p-12 text-center flex flex-col items-center justify-center gap-3">
          <div className="h-12 w-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-sm text-foreground">Fila de Curadoria Vazia</h3>
          <p className="text-xs text-muted-foreground max-w-sm">
            Todos os candidatos a exercícios importados foram devidamente revisados e categorizados.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => {
          const img = c.image_urls?.[0];
          const muscles = [...(c.muscles_primary ?? []), ...(c.muscles_secondary ?? [])].slice(0, 4);
          const isBusy = busyId === c.id;

          return (
            <Card
              key={c.id}
              className="flex flex-col justify-between overflow-hidden border border-border/80 bg-card rounded-2xl p-4 shadow-xs hover:shadow-md transition-all gap-3"
            >
              <div className="flex gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
                  {img ? (
                    <img src={img} alt={c.name} className="h-full w-full object-cover" />
                  ) : (
                    <Dumbbell className="h-6 w-6 text-muted-foreground/40" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="truncate text-sm font-bold text-foreground">{c.name}</h3>
                    {c.difficulty && (
                      <Badge variant="outline" className="text-[10px] uppercase font-bold shrink-0">
                        {c.difficulty}
                      </Badge>
                    )}
                  </div>

                  {muscles.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {muscles.map((m, i) => (
                        <Badge key={i} variant="secondary" className="h-4 px-1 text-[10px] bg-brand-blue/10 text-brand-blue border-0">
                          {m}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {c.instructions && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                      {c.instructions}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-border/60 pt-3 flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => act(c.id, "approve")}
                  disabled={isBusy}
                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Aprovar</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => act(c.id, "reject")}
                  disabled={isBusy}
                  className="h-8 px-3 rounded-lg border-border/80 text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-xs font-semibold gap-1.5"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Rejeitar</span>
                </Button>

                {c.source_url && (
                  <a
                    href={c.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-brand-blue"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>{c.source ?? "Fonte"}</span>
                  </a>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
