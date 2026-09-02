import React from "react";
import { Play, Star, Plus, Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Exercise } from "@/hooks/useExercises";

interface ExerciseCardGridProps {
  exercises: Exercise[];
  onSelect?: (exercise: Exercise) => void;
  onPreview?: (exercise: Exercise) => void;
  onToggleFavorite?: (exerciseId: string) => void;
  favoriteIds?: Set<string>;
}

export function ExerciseCardGrid({
  exercises,
  onSelect,
  onPreview,
  onToggleFavorite,
  favoriteIds = new Set(),
}: ExerciseCardGridProps) {
  if (exercises.length === 0) {
    return (
      <div className="text-center py-12 border rounded-xl bg-muted/20">
        <p className="text-muted-foreground text-sm">Nenhum exercício encontrado com estes filtros.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {exercises.map((exercise) => {
        const isFavorite = favoriteIds.has(exercise.id);
        const hasMedia = exercise.video_url || exercise.thumbnail_url;

        return (
          <Card
            key={exercise.id}
            className="group overflow-hidden flex flex-col justify-between hover:shadow-md transition-all duration-200 border-border/60 hover:border-primary/40"
          >
            {/* Thumbnail / Video Preview */}
            <div className="relative aspect-video bg-muted flex items-center justify-center overflow-hidden">
              {exercise.thumbnail_url ? (
                <img
                  src={exercise.thumbnail_url}
                  alt={exercise.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : exercise.video_url ? (
                <div className="flex flex-col items-center justify-center text-muted-foreground gap-1">
                  <Play className="w-8 h-8 opacity-60 group-hover:opacity-100 group-hover:text-primary transition-colors" />
                  <span className="text-xs">Vídeo disponível</span>
                </div>
              ) : (
                <div className="text-xs text-muted-foreground">Sem mídia</div>
              )}

              {/* Botão Favorito */}
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(exercise.id);
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-background border border-border/60 hover:bg-muted text-muted-foreground hover:text-amber-500 transition-colors shadow-sm"
                  aria-label="Favoritar exercício"
                >
                  <Star className={`w-4 h-4 ${isFavorite ? "fill-amber-500 text-amber-500" : ""}`} />
                </button>
              )}

              {/* Tag de Categoria */}
              {exercise.category && (
                <div className="absolute bottom-2 left-2">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 bg-card border border-border/80 text-foreground font-semibold">
                    {exercise.category}
                  </Badge>
                </div>
              )}
            </div>

            {/* Conteúdo do Card */}
            <CardContent className="p-3 flex-1 flex flex-col justify-between">
              <div>
                <h4 className="font-medium text-sm line-clamp-1 group-hover:text-primary transition-colors">
                  {exercise.name}
                </h4>
                {exercise.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                    {exercise.description}
                  </p>
                )}
              </div>

              {/* Tags / Ações */}
              <div className="mt-3 pt-2 border-t flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {exercise.difficulty && (
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {exercise.difficulty.toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {onPreview && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => onPreview(exercise)}
                      title="Visualizar"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  {onSelect && (
                    <Button
                      size="sm"
                      variant="default"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => onSelect(exercise)}
                    >
                      <Plus className="w-3 h-3" />
                      Prescrever
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
