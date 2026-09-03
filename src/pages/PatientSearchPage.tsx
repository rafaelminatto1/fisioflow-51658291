/**
 * Patient Search Page (R8.1)
 *
 * Tela de busca semântica de pacientes via pgvector + Workers AI.
 * O usuário digita um texto livre (ex: "lombalgia crônica refratária
 * a 8 semanas") e recebe a lista de pacientes cujo composite embedding
 * mais se aproxima, ordenada por similaridade decrescente.
 *
 * Cada hit mostra:
 *   - nome do paciente (link para o prontuário)
 *   - score de similaridade (0–1, com badge colorido)
 *   - snippet do material indexado (até 500 chars)
 *
 * Não usa o sistema de features (src/features/patients/pages) — fica em
 * src/pages/ para seguir o padrão das outras páginas de paciente
 * (PatientEvolution, PatientEvolutionReport, etc.).
 */

import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Search, User, Sparkles, ExternalLink } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageLayout, PageContainer } from "@/components/layout/PageLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/v2/client";

type PatientSearchHit = {
  patientId: string;
  patientName: string | null;
  similarity: number;
  snippet: string | null;
  sourceKind: "composite" | "evolution" | "anamnesis" | "note";
};

type PatientSearchResponse = {
  query: string;
  hits: PatientSearchHit[];
  model: string;
  dimensions: number;
};

const SIMILARITY_THRESHOLDS = [
  { min: 0.85, label: "Muito alta", classes: "bg-green-100 text-green-800 border-green-300" },
  { min: 0.7, label: "Alta", classes: "bg-blue-100 text-blue-800 border-blue-300" },
  { min: 0.5, label: "Moderada", classes: "bg-yellow-100 text-yellow-800 border-yellow-300" },
  { min: 0, label: "Baixa", classes: "bg-gray-100 text-gray-800 border-gray-300" },
];

function similarityBadge(similarity: number) {
  const tier = SIMILARITY_THRESHOLDS.find((t) => similarity >= t.min) ?? SIMILARITY_THRESHOLDS[3];
  return (
    <Badge variant="outline" className={tier.classes}>
      {(similarity * 100).toFixed(1)}% · {tier.label}
    </Badge>
  );
}

const EXAMPLE_QUERIES = [
  "lombalgia crônica refratária a tratamento conservador",
  "pós-operatório de reconstrução do manguito rotador",
  "hérnia de disco L4-L5 com irradiação para membro inferior",
  "AVC isquêmico em reabilitação de membros superiores",
];

export function PatientSearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      toast.error("Digite ao menos 3 caracteres para buscar.");
      return;
    }
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await apiClient.post<{ data: PatientSearchResponse }>(
        "/api/patient-search/search",
        { query: trimmed, limit: 10 },
      );
      setResults(res.data?.data?.hits ?? []);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro na busca";
      toast.error("Falha na busca semântica", { description: message });
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, [query]);

  const handleExample = (example: string) => {
    setQuery(example);
  };

  return (
    <MainLayout>
      <PageLayout>
        <PageContainer>
          <div className="space-y-6">
            <div>
              <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
                <Sparkles className="h-7 w-7 text-purple-600" aria-hidden />
                Busca Semântica de Pacientes
              </h1>
              <p className="mt-2 text-muted-foreground">
                Descreva o quadro clínico em linguagem natural e encontre
                pacientes cujo prontuário mais se aproxima — busca vetorial
                com Workers AI + pgvector.
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Consulta</CardTitle>
                <CardDescription>
                  Quanto mais específico o quadro clínico, melhor o ranking.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSearch();
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      type="search"
                      placeholder="Ex: lombalgia crônica refratária a 8 semanas de tratamento"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="pl-9"
                      aria-label="Texto da busca semântica"
                      maxLength={500}
                      disabled={searching}
                    />
                  </div>
                  <Button type="submit" disabled={searching || query.trim().length < 3}>
                    {searching ? "Buscando…" : "Buscar"}
                  </Button>
                </form>

                <div>
                  <p className="mb-2 text-xs uppercase text-muted-foreground">
                    Exemplos
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_QUERIES.map((example) => (
                      <Button
                        key={example}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleExample(example)}
                        disabled={searching}
                      >
                        {example}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  Resultados
                  {hasSearched && !searching && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      ({results.length})
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {searching ? (
                  <div className="space-y-3" aria-busy="true" aria-live="polite">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-20 w-full" />
                    ))}
                  </div>
                ) : !hasSearched ? (
                  <EmptyState
                    title="Nenhuma busca ainda"
                    description="Digite um quadro clínico acima e clique em Buscar."
                  />
                ) : results.length === 0 ? (
                  <EmptyState
                    title="Nenhum paciente compatível"
                    description="Tente reformular a busca ou aguarde o reindex da base."
                  />
                ) : (
                  <ul className="space-y-3" aria-label="Resultados da busca">
                    {results.map((hit) => (
                      <li
                        key={hit.patientId}
                        className="flex items-start gap-4 rounded-md border p-4 transition-colors hover:bg-muted/50"
                      >
                        <User
                          className="mt-1 h-5 w-5 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link
                              to={`/patients/${hit.patientId}`}
                              className="flex items-center gap-1 font-medium hover:underline"
                            >
                              {hit.patientName ?? "Paciente sem nome"}
                              <ExternalLink className="h-3 w-3" aria-hidden />
                            </Link>
                            {similarityBadge(hit.similarity)}
                          </div>
                          <p className="text-xs uppercase text-muted-foreground">
                            {hit.sourceKind}
                          </p>
                          {hit.snippet && (
                            <p className="line-clamp-3 text-sm text-muted-foreground">
                              {hit.snippet}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </PageContainer>
      </PageLayout>
    </MainLayout>
  );
}

export default PatientSearchPage;