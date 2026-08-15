import { useState } from "react";
import { Search, Sparkles, Dumbbell, ArrowRight, Eye, RefreshCw } from "lucide-react";
import { exercisesApi } from "@/api/v2/exercises";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ExerciseDifficultyBadge } from "@/components/exercises/ExerciseDifficultyBadge";
import { ExerciseViewModal } from "@/components/exercises/ExerciseViewModal";
import type { Exercise } from "@/hooks/useExercises";

type Result = {
  id: string;
  name?: string;
  description?: string;
  difficulty?: string;
  category?: string;
  imageUrl?: string;
  image_url?: string;
  thumbnailUrl?: string;
  similarity?: number;
  sets?: number;
  repetitions?: number;
  duration?: number;
};

const SUGGESTIONS = [
  "fortalecimento de glúteo sem equipamento",
  "mobilidade de ombro pós-cirúrgico",
  "estabilização lombar para dor crônica",
  "propriocepção de tornozelo",
  "ganho de ADM de joelho após LCA",
];

export default function SemanticExerciseSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  async function run(text: string) {
    const query = text.trim();
    if (query.length < 2 || loading) return;
    setQ(query);
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await exercisesApi.searchSemantic(query, 18);
      setResults((res.data ?? []) as Result[]);
    } catch (e) {
      setError((e as Error).message ?? "Falha na busca semântica");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full px-1 sm:px-2 py-1.5 space-y-3.5">
      {/* Header Banner */}
      <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center font-bold">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">Busca Inteligente por Objetivos Clínicos</h2>
            <p className="text-xs text-muted-foreground">
              Utilize linguagem natural para encontrar exercícios pela queixa, patologia ou objetivo do paciente.
            </p>
          </div>
        </div>

        <Badge variant="secondary" className="bg-brand-blue/10 text-brand-blue border-0 font-semibold px-2.5 py-1 text-xs">
          IA Vetorial Ativa
        </Badge>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(q);
        }}
        className="flex gap-2.5 items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex.: fortalecer glúteo médio em cadeia cinética fechada sem impacto…"
            className="h-11 pl-9 pr-4 rounded-xl border-border/80 bg-card text-sm focus-visible:ring-brand-blue"
          />
        </div>
        <Button
          type="submit"
          disabled={loading || q.trim().length < 2}
          className="h-11 px-5 rounded-xl bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold text-xs sm:text-sm gap-2"
        >
          {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          <span>{loading ? "Buscando…" : "Buscar"}</span>
        </Button>
      </form>

      {/* Suggested Prompts */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-muted-foreground mr-1">Sugestões rápidas:</span>
        {SUGGESTIONS.map((s) => (
          <Button
            key={s}
            variant="outline"
            size="sm"
            onClick={() => run(s)}
            className="h-8 px-3 rounded-lg text-xs border-border/80 hover:border-brand-blue/60 hover:bg-brand-blue/5 hover:text-brand-blue transition-all"
          >
            {s}
          </Button>
        ))}
      </div>

      {/* Error Notice */}
      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Results Grid */}
      {searched && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              {results.length > 0
                ? `${results.length} exercício(s) encontrado(s) por relevância semântica`
                : "Nenhum exercício encontrado com estes critérios"}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((r) => {
              const img = r.thumbnailUrl || r.image_url || r.imageUrl;
              return (
                <Card
                  key={r.id}
                  className="overflow-hidden border border-border/80 bg-card rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="h-16 w-16 rounded-xl overflow-hidden bg-muted flex-shrink-0 flex items-center justify-center">
                        {img ? (
                          <img src={img} alt={r.name} className="h-full w-full object-cover" />
                        ) : (
                          <Dumbbell className="h-6 w-6 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-foreground truncate">{r.name}</h4>
                        {r.category && (
                          <span className="text-[11px] text-muted-foreground block truncate mt-0.5">
                            {r.category}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {r.difficulty && (
                            <ExerciseDifficultyBadge difficulty={r.difficulty} size="sm" />
                          )}
                          {r.similarity && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-brand-blue/10 text-brand-blue border-0">
                              {Math.round(r.similarity * 100)}% relevância
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {r.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {r.description}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-border/60 p-3 bg-muted/20 flex items-center justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-3 rounded-lg text-xs font-semibold text-brand-blue hover:bg-brand-blue/10 gap-1.5"
                      onClick={() => setSelectedExercise(r as unknown as Exercise)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Ver Detalhes</span>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* View Exercise Details Modal */}
      {selectedExercise && (
        <ExerciseViewModal
          open={!!selectedExercise}
          onOpenChange={(open) => !open && setSelectedExercise(null)}
          exercise={selectedExercise}
        />
      )}
    </div>
  );
}
