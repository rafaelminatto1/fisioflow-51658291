/**
 * useArticleCitedExercises.ts
 *
 * Hook que resolve exercícios citados no artigo/protocolo da Wiki via busca semântica concorrente.
 * Utiliza o utilitário determinístico `extractClinicalTerms` e executa consultas em paralelo
 * com o endpoint de busca semântica em produção (`GET /api/exercises/search/semantic`).
 */

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { exercisesApi } from "@/api/v2";
import { extractClinicalTerms } from "@/lib/wiki/clinicalTermExtractor";
import type { WikiPage } from "@/types/wiki";
import type { Exercise } from "@/hooks/useExercises";

export interface ArticleCitedExercisesResult {
  exercises: Exercise[];
  terms: string[];
  isLoading: boolean;
  hasMatches: boolean;
}

export function useArticleCitedExercises(
  page: Pick<WikiPage, "title" | "tags" | "category" | "content" | "html_content"> | null | undefined,
  similarityThreshold: number = 0.25,
): ArticleCitedExercisesResult {
  // 1. Derivar termos clínicos de busca
  const terms = useMemo(() => {
    if (!page) return [];
    return extractClinicalTerms(page);
  }, [page?.title, page?.category, page?.tags, page?.content, page?.html_content]);

  // 2. Executar buscas semânticas concorrentes via React Query
  const queryResults = useQueries({
    queries: terms.map((term) => ({
      queryKey: ["workers", "exercises", "semantic", term, 2],
      queryFn: () => exercisesApi.searchSemantic(term, 2),
      staleTime: 5 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
      enabled: terms.length > 0 && !!term && term.length > 2,
    })),
  });

  const isLoading = queryResults.some((q) => q.isLoading && q.fetchStatus !== "idle");

  // 3. Agregar, filtrar e deduplicar os exercícios encontrados
  const exercises = useMemo(() => {
    const seenIds = new Set<string>();
    const matched: Exercise[] = [];

    for (const result of queryResults) {
      const items = result.data?.data || [];
      for (const item of items) {
        // Sinal honesto: checar se similarity existe e está acima do limiar
        const similarity = (item as unknown as { similarity?: number }).similarity;
        if (typeof similarity === "number" && similarity < similarityThreshold) {
          continue;
        }

        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          matched.push(item as Exercise);
        }
      }
    }

    return matched;
  }, [queryResults, similarityThreshold]);

  return {
    exercises,
    terms,
    isLoading,
    hasMatches: exercises.length > 0,
  };
}
