import React from "react";
import {
  Heart,
  Video,
  VideoOff,
  Dumbbell,
  Play,
  Repeat,
  Clock,
  CheckCircle2,
  Plus,
  Eye,
  MoreVertical,
  Edit,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OptimizedImage } from "@/components/ui/OptimizedImage";
import { ExerciseDifficultyBadge } from "./ExerciseDifficultyBadge";
import { getBestImageUrl, getImageUrlCandidates } from "@/lib/imageUtils";
import { cn } from "@/lib/utils";
import type { Exercise } from "@/hooks/useExercises";

export const categoryColors: Record<string, string> = {
  Fortalecimento: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  Alongamento: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  Mobilidade: "bg-cyan-500/10 text-cyan-600 border-cyan-500/30",
  Equilíbrio: "bg-sky-500/10 text-sky-600 border-sky-500/30",
  Cardio: "bg-rose-500/10 text-rose-600 border-rose-500/30",
  Respiratório: "bg-sky-500/10 text-sky-600 border-sky-500/30",
  Propriocepção: "bg-indigo-500/10 text-indigo-600 border-indigo-500/30",
};

export interface ExerciseCardProps {
  exercise: Exercise;
  variant?: "default" | "compact";
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  selectionMode?: boolean;
  isAdded?: boolean;
  onAdd?: () => void;
  /** Prioridade de carregamento (above-the-fold): eager + fetchPriority high */
  imagePriority?: boolean;
  className?: string;
}

export const ExerciseCard = React.memo(function ExerciseCard({
  exercise,
  variant = "default",
  isFavorite = false,
  onToggleFavorite,
  onView,
  onEdit,
  onDelete,
  selectionMode = false,
  isAdded = false,
  onAdd,
  imagePriority = false,
  className,
}: ExerciseCardProps) {
  const catColor = exercise.category
    ? categoryColors[exercise.category] || "bg-muted text-muted-foreground"
    : "";
  const thumbSrc = getBestImageUrl(exercise);
  const fallbackCandidates = getImageUrlCandidates(exercise);

  // ───────────────────────────────────────────────────────────────────────────
  // VARIANTE COMPACTA (Sidebar de Leitura / Player de Mídias)
  // ───────────────────────────────────────────────────────────────────────────
  if (variant === "compact") {
    return (
      <Card
        className={cn(
          "group overflow-hidden rounded-xl border border-border/80 bg-card hover:border-primary/50 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        onClick={onView}
        role="button"
        tabIndex={0}
        aria-label={exercise.name ?? "Exercício"}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onView();
          }
        }}
      >
        {/* Thumbnail 16:9 */}
        <div className="relative aspect-video w-full bg-slate-100 dark:bg-slate-950 overflow-hidden flex-shrink-0">
          {thumbSrc ? (
            <OptimizedImage
              src={thumbSrc}
              alt={exercise.name ?? "Exercício"}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              aspectRatio="16:9"
              fallback="/placeholder.svg"
              priority={imagePriority}
              style={{ objectFit: "contain" }}
              fallbackSrcs={fallbackCandidates}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-muted/40">
              <div className="p-2.5 rounded-full bg-primary/10">
                <Dumbbell className="h-6 w-6 text-primary/60" />
              </div>
            </div>
          )}

          {/* Hover Overlay "Visualizar" */}
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10">
            <Button
              size="sm"
              className="shadow-lg gap-1.5 bg-white text-slate-900 hover:bg-slate-100 font-semibold h-8 text-xs pointer-events-none"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Visualizar
            </Button>
          </div>

          {/* Badges de Topo */}
          <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none z-20">
            {onToggleFavorite ? (
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-7 w-7 bg-card/95 hover:bg-card shadow-sm touch-manipulation pointer-events-auto rounded-md",
                  isFavorite && "text-rose-500 hover:text-rose-600",
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
              >
                <Heart
                  className={cn("h-3.5 w-3.5 transition-all", isFavorite && "fill-current scale-110")}
                />
              </Button>
            ) : (
              <span />
            )}

            {exercise.video_url ? (
              <Badge className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-[10px] px-1.5 py-0.5 gap-1 font-medium">
                <Video className="h-2.5 w-2.5" />
                Vídeo
              </Badge>
            ) : (
              <Badge variant="secondary" className="bg-card/95 text-muted-foreground shadow-sm text-[10px] px-1.5 py-0.5 gap-1 font-medium">
                <VideoOff className="h-2.5 w-2.5" />
                Sem vídeo
              </Badge>
            )}
          </div>
        </div>

        {/* Informações Enxutas */}
        <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
          <div>
            <h4 className="font-semibold text-sm line-clamp-1 text-foreground group-hover:text-primary transition-colors">
              {exercise.name ?? "Sem nome"}
            </h4>
            {exercise.description && (
              <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 leading-relaxed">
                {exercise.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {exercise.category && (
              <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 font-medium", catColor)}>
                {exercise.category}
              </Badge>
            )}
            <ExerciseDifficultyBadge difficulty={exercise.difficulty} size="sm" />
          </div>

          {(exercise.sets || exercise.repetitions || exercise.duration) && (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/40">
              {exercise.sets && (
                <span className="flex items-center gap-1 bg-muted/60 px-1.5 py-0.5 rounded text-[10px] font-medium">
                  <Repeat className="h-2.5 w-2.5" />
                  {exercise.sets}x
                </span>
              )}
              {exercise.repetitions && (
                <span className="bg-muted/60 px-1.5 py-0.5 rounded text-[10px] font-medium">
                  {exercise.repetitions} reps
                </span>
              )}
              {exercise.duration && (
                <span className="flex items-center gap-1 bg-muted/60 px-1.5 py-0.5 rounded text-[10px] font-medium">
                  <Clock className="h-2.5 w-2.5" />
                  {exercise.duration}s
                </span>
              )}
            </div>
          )}
        </div>
      </Card>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // VARIANTE PADRÃO (Biblioteca de Exercícios Principal — Idêntica ao original)
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <Card
      className={cn(
        "group overflow-hidden hover:shadow-xl transition-all duration-300 hover:border-primary/40 hover:-translate-y-1 will-change-transform touch-manipulation h-full flex flex-col cursor-pointer",
        className,
      )}
      onClick={() => {
        if (selectionMode) {
          if (!isAdded && onAdd) onAdd();
        } else {
          onView();
        }
      }}
    >
      {/* Image Section */}
      <div className="relative aspect-video w-full bg-white dark:bg-slate-950 overflow-hidden flex-shrink-0">
        {thumbSrc ? (
          <OptimizedImage
            src={thumbSrc}
            alt={exercise.name ?? "Exercício"}
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
            aspectRatio="16:9"
            fallback="/placeholder.svg"
            priority={imagePriority}
            style={{ objectFit: "contain" }}
            fallbackSrcs={fallbackCandidates}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/5 to-primary/10">
            <div className="p-4 rounded-full bg-primary/10">
              <Dumbbell className="h-10 w-10 text-primary/40" />
            </div>
          </div>
        )}

        {/* Overlay Gradient - pointer-events-none to prevent blocking touch */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

        {/* Quick View on Hover - pointer-events-none on mobile to prevent blocking */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all pointer-events-none md:pointer-events-auto z-10">
          <Button
            onClick={(e) => {
              e.stopPropagation();
              onView();
            }}
            size="lg"
            className="shadow-2xl gap-2 bg-card text-foreground hover:bg-white touch-manipulation pointer-events-auto"
          >
            <Play className="h-5 w-5" />
            Visualizar
          </Button>
        </div>

        {/* Top Badges - Rendered after overlay to ensure clickability */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between z-20">
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-9 w-9 bg-card hover:bg-background shadow-lg touch-manipulation",
              isFavorite && "text-rose-500 hover:text-rose-600",
            )}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite?.();
            }}
          >
            <Heart
              className={cn("h-4 w-4 transition-all", isFavorite && "fill-current scale-110")}
            />
          </Button>

          <div className="flex gap-2">
            {exercise.video_url ? (
              <Badge className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg gap-1">
                <Video className="h-3 w-3" />
                Vídeo
              </Badge>
            ) : (
              <Badge variant="secondary" className="bg-card shadow-lg gap-1">
                <VideoOff className="h-3 w-3" />
                Sem vídeo
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="p-4 space-y-3 flex-1 flex flex-col">
        <div className="space-y-1">
          <h3 className="font-semibold text-base md:text-lg line-clamp-1 group-hover:text-primary transition-colors">
            {exercise.name ?? "Sem nome"}
          </h3>
          {exercise.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {exercise.description}
            </p>
          )}
        </div>

        {/* Badges */}
        <div className="flex gap-2 flex-wrap">
          {exercise.category && (
            <Badge variant="outline" className={cn("text-xs font-medium", catColor)}>
              {exercise.category}
            </Badge>
          )}
          <ExerciseDifficultyBadge difficulty={exercise.difficulty} />
        </div>

        {/* Parameters */}
        {exercise.sets || exercise.repetitions || exercise.duration ? (
          <div className="flex items-center gap-3 text-xs text-muted-foreground pt-1 border-t border-border/50 min-h-[28px]">
            {exercise.sets && (
              <span className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-md">
                <Repeat className="h-3 w-3" />
                {exercise.sets}x
              </span>
            )}
            {exercise.repetitions && (
              <span className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-md">
                {exercise.repetitions} reps
              </span>
            )}
            {exercise.duration && (
              <span className="flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-md">
                <Clock className="h-3 w-3" />
                {exercise.duration}s
              </span>
            )}
          </div>
        ) : (
          <div className="min-h-[28px]" />
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2 mt-auto">
          {selectionMode ? (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                if (!isAdded && onAdd) onAdd();
              }}
              className={cn(
                "flex-1 gap-2 transition-all touch-manipulation",
                isAdded
                  ? "bg-emerald-500 hover:bg-emerald-600 text-white"
                  : "bg-primary hover:bg-primary/90",
              )}
              size="sm"
              disabled={isAdded}
            >
              {isAdded ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Adicionado
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Adicionar
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                onView();
              }}
              className="flex-1 gap-2 touch-manipulation"
              size="sm"
            >
              <Eye className="h-4 w-4" />
              Ver Detalhes
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 touch-manipulation"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onEdit && (
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit();
                  }}
                  className="touch-manipulation"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
              )}
              {onToggleFavorite && (
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite();
                  }}
                  className="touch-manipulation"
                >
                  <Heart
                    className={cn("h-4 w-4 mr-2", isFavorite && "fill-rose-500 text-rose-500")}
                  />
                  {isFavorite ? "Remover favorito" : "Adicionar favorito"}
                </DropdownMenuItem>
              )}
              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete();
                    }}
                    className="text-destructive focus:text-destructive touch-manipulation"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </Card>
  );
});
