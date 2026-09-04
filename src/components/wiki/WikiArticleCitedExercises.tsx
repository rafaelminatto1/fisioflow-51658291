/**
 * WikiArticleCitedExercises.tsx
 *
 * Sidebar / Seção de Exercícios Citados no protocolo ou artigo científico da Wiki.
 * Exibe cards compactos com a mesma identidade visual da biblioteca de exercícios
 * e conecta ao modal de visualização (ExerciseViewModal) para reprodução imediata de vídeos.
 */

import React, { useState, Suspense, lazy } from "react";
import { Dumbbell, Sparkles, ExternalLink, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExerciseCard } from "@/components/exercises/ExerciseCard";
import { useArticleCitedExercises } from "@/hooks/wiki/useArticleCitedExercises";
import type { WikiPage } from "@/types/wiki";
import type { Exercise } from "@/hooks/useExercises";
import { cn } from "@/lib/utils";

// Lazy load do modal para não onerar o carregamento inicial da página de leitura
const ExerciseViewModal = lazy(() =>
  import("@/components/exercises/ExerciseViewModal").then((m) => ({
    default: m.ExerciseViewModal,
  })),
);

export interface WikiArticleCitedExercisesProps {
  page: WikiPage;
  className?: string;
}

export function WikiArticleCitedExercises({ page, className }: WikiArticleCitedExercisesProps) {
  const { exercises, terms, isLoading, hasMatches } = useArticleCitedExercises(page);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenExercise = (exercise: Exercise) => {
    setSelectedExercise(exercise);
    setIsModalOpen(true);
  };

  return (
    <aside
      aria-label="Exercícios citados no protocolo"
      className={cn(
        "rounded-2xl border border-border bg-card p-4 space-y-4 shadow-sm",
        className,
      )}
    >
      {/* Cabeçalho da Sidebar */}
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Dumbbell className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-foreground flex items-center gap-1.5">
              Exercícios citados
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Correlacionados ao protocolo
            </p>
          </div>
        </div>

        {hasMatches && (
          <Badge variant="secondary" className="text-xs font-semibold px-2 py-0.5">
            {exercises.length}
          </Badge>
        )}
      </div>

      {/* Estado de Carregamento */}
      {isLoading && (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="rounded-xl border border-border/60 p-2.5 space-y-2.5 bg-muted/20">
              <Skeleton className="w-full aspect-video rounded-lg" />
              <div className="space-y-1.5 pt-1">
                <Skeleton className="h-3.5 w-3/4 rounded" />
                <Skeleton className="h-2.5 w-1/2 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Estado Vazio Honesto (Sem invenções) */}
      {!isLoading && !hasMatches && (
        <div className="py-6 px-3 text-center space-y-2 rounded-xl bg-muted/30 border border-dashed border-border/70">
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Info className="h-4 w-4" />
          </div>
          <p className="font-medium text-xs text-foreground">
            Nenhum exercício catalogado
          </p>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Não encontramos exercícios correspondentes diretamente na biblioteca para este protocolo.
          </p>
        </div>
      )}

      {/* Lista de Exercícios Citados */}
      {!isLoading && hasMatches && (
        <div className="space-y-3">
          {exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              variant="compact"
              onView={() => handleOpenExercise(exercise)}
            />
          ))}
        </div>
      )}

      {/* Modal de Detalhes / Reprodução de Vídeo */}
      {isModalOpen && selectedExercise && (
        <Suspense fallback={null}>
          <ExerciseViewModal
            open={isModalOpen}
            onOpenChange={setIsModalOpen}
            exercise={selectedExercise}
          />
        </Suspense>
      )}
    </aside>
  );
}
