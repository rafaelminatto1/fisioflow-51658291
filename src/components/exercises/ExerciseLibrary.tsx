/**
 * DOCUMENTAÇÃO DESTA PÁGINA:
 * Consulte o arquivo de documentação em 'docs/exercises-page.md' na raiz do projeto
 * antes de fazer qualquer modificação neste arquivo ou em componentes relacionados à biblioteca de exercícios.
 */
import React, { Suspense, useEffect, useState, useMemo, useRef, lazy } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play,
  Search,
  Edit,
  Trash2,
  Heart,
  Dumbbell,
  Video,
  Clock,
  Repeat,
  LayoutGrid,
  List,
  VideoOff,
  Eye,
  MoreVertical,
  Merge,
  Plus,
  CheckCircle2,
  Download,
  SlidersHorizontal,
  Calculator,
  Scale,
} from "lucide-react";
import {
  EQUIPMENT,
  HOME_EQUIPMENT_GROUP,
  NO_EQUIPMENT_GROUP_ID,
} from "@/lib/constants/exerciseConstants";
import { useExercises, type Exercise } from "@/hooks/useExercises";
import { useExerciseFavorites } from "@/hooks/useExerciseFavorites";
import { cn } from "@/lib/utils";
import { ExerciseDifficultyBadge } from "./ExerciseDifficultyBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { ExerciseFiltersPanel, type ExerciseFiltersState } from "./ExerciseFiltersPanel";
import { BodyRegionQuickSelector, QUICK_BODY_REGIONS, type BodyRegionOption } from "./BodyRegionQuickSelector";
import { ClinicalLoadCalculatorModal } from "./ClinicalLoadCalculatorModal";
import { ExerciseComparisonModal } from "./ExerciseComparisonModal";
import { Checkbox } from "@/components/ui/checkbox";
import { OptimizedImage } from "@/components/ui/OptimizedImage";
import { getBestImageUrl, getImageUrlCandidates } from "@/lib/imageUtils";

import { useDebounce } from "@/hooks/performance/useDebounce";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { bilingualFilter } from "@/lib/utils/bilingualSearch";

const ExerciseViewModal = lazy(() =>
  import("./ExerciseViewModal").then((m) => ({ default: m.ExerciseViewModal })),
);
const MergeExercisesModal = lazy(() =>
  import("./MergeExercisesModal").then((m) => ({ default: m.MergeExercisesModal })),
);
const CreateTemplateFromSelectionModal = lazy(() =>
  import("./CreateTemplateFromSelectionModal").then((m) => ({
    default: m.CreateTemplateFromSelectionModal,
  })),
);

interface ExerciseLibraryProps {
  onSelectExercise?: (exercise: Exercise) => void;
  onEditExercise: (exercise: Exercise) => void;
  /** When true, shows 'Adicionar' button instead of 'Ver Detalhes' */
  selectionMode?: boolean;
  /** List of exercise IDs already added to the session */
  addedExerciseIds?: string[];
}

const categoryColors: Record<string, string> = {
  Fortalecimento: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  Alongamento: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  Mobilidade: "bg-cyan-500/10 text-cyan-600 border-cyan-500/30",
  Equilíbrio: "bg-sky-500/10 text-sky-600 border-sky-500/30",
  Cardio: "bg-rose-500/10 text-rose-600 border-rose-500/30",
  Respiratório: "bg-sky-500/10 text-sky-600 border-sky-500/30",
  Propriocepção: "bg-indigo-500/10 text-indigo-600 border-indigo-500/30",
};

const ExerciseCard = React.memo(function ExerciseCard({
  exercise,
  isFavorite,
  onToggleFavorite,
  onView,
  onEdit,
  onDelete,
  selectionMode,
  isAdded,
  onAdd,
  imagePriority = false,
}: {
  exercise: Exercise;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  selectionMode?: boolean;
  isAdded?: boolean;
  onAdd?: () => void;
  /** Prioridade de carregamento (above-the-fold): eager + fetchPriority high */
  imagePriority?: boolean;
}) {
  const catColor = exercise.category
    ? categoryColors[exercise.category] || "bg-muted text-muted-foreground"
    : "";
  // Usar o melhor URL de imagem disponível (thumbnail > image > youtube thumbnail)
  const thumbSrc = getBestImageUrl(exercise);
  const fallbackCandidates = getImageUrlCandidates(exercise);

  return (
    <Card
      className="group overflow-hidden hover:shadow-xl transition-all duration-300 hover:border-primary/40 hover:-translate-y-1 will-change-transform touch-manipulation h-full flex flex-col cursor-pointer"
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
              onToggleFavorite();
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
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </Card>
  );
});

const ExerciseListItem = React.memo(function ExerciseListItem({
  exercise,
  isFavorite,
  onToggleFavorite,
  onView,
  onEdit,
  onDelete,
  onSelect,
  isSelected = false,
  isSelectionMode = false,
  selectionMode = false,
  isAdded = false,
  onAdd,
}: ExerciseCardProps) {
  const thumbSrc = getBestImageUrl(exercise);
  const fallbackCandidates = getImageUrlCandidates(exercise);
  const catColor = (exercise.category && categoryColors[exercise.category]) || "bg-muted text-muted-foreground";

  return (
    <Card
      className={cn(
        "group overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-card shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-300 flex items-center p-3 gap-4 cursor-pointer select-none",
        isSelectionMode && "relative",
        isSelected && "ring-2 ring-primary border-primary",
      )}
      onClick={() => {
        if (isSelectionMode) {
          onSelect?.();
        } else if (selectionMode) {
          if (!isAdded && onAdd) onAdd();
        } else {
          onView();
        }
      }}
    >
      {/* Selection Checkbox */}
      {isSelectionMode && (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onSelect?.()}
            className="h-5 w-5 border-2 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
          />
        </div>
      )}

      {/* Thumbnail */}
      <div className="relative w-20 h-14 rounded-lg overflow-hidden bg-gradient-to-br from-muted to-muted/50 flex-shrink-0">
        {thumbSrc ? (
          <OptimizedImage
            src={thumbSrc}
            alt={exercise.name ?? "Exercício"}
            className="w-full h-full object-cover"
            aspectRatio="16:9"
            fallback="/placeholder.svg"
            fallbackSrcs={fallbackCandidates}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/5 to-primary/10">
            <Dumbbell className="h-6 w-6 text-primary/40" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold truncate group-hover:text-primary transition-colors">
            {exercise.name ?? "Sem nome"}
          </h3>
          {exercise.video_url && (
            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/30 text-xs">
              <Video className="h-3 w-3 mr-1" />
              Vídeo
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {exercise.category && (
            <Badge variant="outline" className={cn("text-xs", catColor)}>
              {exercise.category}
            </Badge>
          )}
          <ExerciseDifficultyBadge difficulty={exercise.difficulty} size="sm" />
        </div>
      </div>

      {/* Parameters */}
      <div className="hidden md:flex items-center gap-3 text-sm text-muted-foreground">
        {exercise.sets && (
          <span className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded">
            <Repeat className="h-3 w-3" />
            {exercise.sets}x
          </span>
        )}
        {exercise.repetitions && (
          <span className="bg-muted/50 px-2 py-1 rounded">{exercise.repetitions} reps</span>
        )}
        {exercise.duration && (
          <span className="flex items-center gap-1 bg-muted/50 px-2 py-1 rounded">
            <Clock className="h-3 w-3" />
            {exercise.duration}s
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className={cn("h-9 w-9 touch-manipulation", isFavorite && "text-rose-500")}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
        >
          <Heart className={cn("h-4 w-4", isFavorite && "fill-current")} />
        </Button>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            onView();
          }}
          size="sm"
          className="gap-2 touch-manipulation"
        >
          <Play className="h-4 w-4" />
          Ver
        </Button>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          variant="outline"
          size="icon"
          className="h-8 w-8 touch-manipulation"
        >
          <Edit className="h-4 w-4" />
        </Button>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          variant="outline"
          size="icon"
          className="h-8 w-8 text-destructive hover:text-destructive touch-manipulation"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
});

const ExerciseCompactCard = React.memo(function ExerciseCompactCard({
  exercise,
  onView,
  selectionMode,
  isAdded,
  onAdd,
  isSelected,
  onSelect,
  isSelectionMode,
}: {
  exercise: Exercise;
  onView: () => void;
  selectionMode?: boolean;
  isAdded?: boolean;
  onAdd?: () => void;
  isSelected: boolean;
  onSelect: () => void;
  isSelectionMode: boolean;
}) {
  const thumbSrc = getBestImageUrl(exercise);
  const fallbackCandidates = getImageUrlCandidates(exercise);

  return (
    <Card
      className={cn(
        "flex items-center gap-3 p-2 w-[280px] flex-shrink-0 cursor-pointer transition-all border border-slate-200/60 dark:border-slate-800/80 rounded-2xl shadow-sm hover:shadow-md hover:border-primary/40 select-none",
        isSelected &&
          "bg-slate-100 dark:bg-slate-900 border-blue-500/50 dark:border-blue-500 shadow-md scale-[0.98]",
      )}
      onClick={() => {
        if (isSelectionMode) {
          onSelect();
        } else if (selectionMode) {
          if (!isAdded && onAdd) onAdd();
        } else {
          onView();
        }
      }}
    >
      {/* Thumbnail miniatura */}
      <div className="h-12 w-12 rounded-xl overflow-hidden bg-gradient-to-br from-muted to-muted/50 flex-shrink-0 relative">
        {thumbSrc ? (
          <OptimizedImage
            src={thumbSrc}
            alt={exercise.name ?? "Exercício"}
            className="w-full h-full object-cover"
            aspectRatio="1:1"
            fallback="/placeholder.svg"
            fallbackSrcs={fallbackCandidates}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/5 to-primary/10">
            <Dumbbell className="h-5 w-5 text-primary/40" />
          </div>
        )}
      </div>

      {/* Info condensada */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <h4 className="font-semibold text-xs text-slate-800 dark:text-slate-200 truncate pr-2">
            {exercise.name ?? "Sem nome"}
          </h4>
          <ExerciseDifficultyBadge difficulty={exercise.difficulty} size="sm" />
        </div>
        <div className="flex items-center gap-1.5 mt-1 text-[9px] text-slate-500 font-mono">
          {exercise.sets && <span>{exercise.sets}x</span>}
          {exercise.repetitions && <span>{exercise.repetitions} reps</span>}
          {exercise.duration && <span>{exercise.duration}s</span>}
        </div>
      </div>

      {/* Ação rápida */}
      <div className="flex-shrink-0 mr-1">
        {isSelectionMode ? (
          <Checkbox
            checked={isSelected}
            onCheckedChange={onSelect}
            className="h-5 w-5 border-2 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 rounded-md"
            onClick={(e) => e.stopPropagation()}
          />
        ) : selectionMode ? (
          <Button
            size="icon"
            variant={isAdded ? "default" : "outline"}
            className={cn(
              "h-8 w-8 rounded-xl",
              isAdded
                ? "bg-blue-600 hover:bg-blue-700 text-white border-none"
                : "border-slate-200 dark:border-slate-800",
            )}
            onClick={(e) => {
              e.stopPropagation();
              if (!isAdded && onAdd) onAdd();
            }}
            disabled={isAdded}
          >
            {isAdded ? <CheckCircle2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </Button>
        ) : (
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 text-slate-400 hover:text-slate-600 rounded-xl"
            onClick={(e) => {
              e.stopPropagation();
              onView();
            }}
          >
            <Play className="h-4 w-4" />
          </Button>
        )}
      </div>
    </Card>
  );
});

export function ExerciseLibrary({
  onSelectExercise,
  onEditExercise,
  selectionMode = false,
  addedExerciseIds = [],
}: ExerciseLibraryProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [visibleCount, setVisibleCount] = useState(12);

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => prev + 12);
        }
      },
      { threshold: 0.1 },
    );

    if (sentinelRef.current) {
      observer.observe(sentinelRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // Filter panel state
  const [advancedFilters, setAdvancedFilters] = useState<ExerciseFiltersState>({
    bodyParts: [],
    difficulty: [],
    categories: [],
    equipment: [],
    homeOnly: false,
  });
  const [activeFilter, setActiveFilter] = useState<"all" | "favorites" | "no-video">("all");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [viewExercise, setViewExercise] = useState<Exercise | null>(null);

  // Selection State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedExercises, setSelectedExercises] = useState<string[]>([]);
  const [showCreateTemplateModal, setShowCreateTemplateModal] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Quick Anatomical Region & Clinical Tools
  const [selectedQuickRegion, setSelectedQuickRegion] = useState<string>("all");
  const [showCalculatorModal, setShowCalculatorModal] = useState<boolean>(false);
  const [showComparisonModal, setShowComparisonModal] = useState<boolean>(false);

  const { exercises, loading, deleteExercise, mergeExercises, isDeleting } = useExercises();
  const { isFavorite, toggleFavorite } = useExerciseFavorites();

  // Contagem dinâmica por região anatômica
  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { all: exercises.length };
    QUICK_BODY_REGIONS.forEach((r) => {
      if (r.id === "all") return;
      counts[r.id] = exercises.filter((ex) => {
        const parts = (ex.body_parts || []).map((p) => p.toLowerCase());
        const name = (ex.name || "").toLowerCase();
        return r.matches.some(
          (m) => parts.some((p) => p.includes(m.toLowerCase())) || name.includes(m.toLowerCase()),
        );
      }).length;
    });
    return counts;
  }, [exercises]);

  const [viewMode, setViewMode] = useState<"grid" | "list" | "compact">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("fisioflow_exercise_view_mode") as "grid" | "list" | "compact") || "grid";
    }
    return "grid";
  });

  const handleViewModeChange = (mode: "grid" | "list" | "compact") => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      localStorage.setItem("fisioflow_exercise_view_mode", mode);
    }
  };

  const filteredExercises = useMemo(() => {
    const validExercises = exercises.filter(
      (ex): ex is Exercise => ex != null && typeof ex === "object",
    );

    // Aplica a busca bilíngue (inclui patologias indicadas para busca por diagnóstico)
    const searchFiltered = bilingualFilter(validExercises, debouncedSearchTerm, [
      "name",
      "description",
      "category",
      "body_parts",
      "aliases_pt",
      "aliases_en",
      "indicated_pathologies",
      "contraindicated_pathologies",
    ]);

    return searchFiltered.filter((exercise) => {
      // Quick filters
      if (activeFilter === "favorites") return isFavorite(exercise.id);
      if (activeFilter === "no-video") return !exercise.video_url;

      // Quick Anatomical Region Filter
      if (selectedQuickRegion !== "all") {
        const regionDef = QUICK_BODY_REGIONS.find((r) => r.id === selectedQuickRegion);
        if (regionDef && regionDef.matches.length > 0) {
          const parts = (exercise.body_parts || []).map((p) => p.toLowerCase());
          const name = (exercise.name || "").toLowerCase();
          const matchesRegion = regionDef.matches.some(
            (m) => parts.some((p) => p.includes(m.toLowerCase())) || name.includes(m.toLowerCase()),
          );
          if (!matchesRegion) return false;
        }
      }

      // Advanced filters - Body Parts
      if (advancedFilters.bodyParts.length > 0) {
        const exerciseBodyParts = exercise.body_parts || [];
        const hasMatchingBodyPart = advancedFilters.bodyParts.some((bp) =>
          exerciseBodyParts.some((ebp) => ebp.toLowerCase().includes(bp.toLowerCase())),
        );
        if (!hasMatchingBodyPart) return false;
      }

      // Advanced filters - Difficulty
      if (advancedFilters.difficulty.length > 0) {
        if (!exercise.difficulty || !advancedFilters.difficulty.includes(exercise.difficulty)) {
          return false;
        }
      }

      // Advanced filters - Categories
      if (advancedFilters.categories.length > 0) {
        if (!exercise.category || !advancedFilters.categories.includes(exercise.category)) {
          return false;
        }
      }

      // Advanced filters - Equipment
      if (advancedFilters.equipment.length > 0) {
        const exerciseEquipment = exercise.equipment || [];

        const hasMatchingEquipment = advancedFilters.equipment.some((eq) => {
          // Handle the special "No Equipment / Adaptive" group
          if (eq === NO_EQUIPMENT_GROUP_ID) {
            const homeGroupLabels = EQUIPMENT.filter((e) =>
              HOME_EQUIPMENT_GROUP.includes(e.value),
            ).map((e) => e.label);
            return exerciseEquipment.some((eeq) =>
              homeGroupLabels.some((hgl) => eeq.toLowerCase() === hgl.toLowerCase()),
            );
          }

          return exerciseEquipment.some((eeq) => eeq.toLowerCase().includes(eq.toLowerCase()));
        });

        if (!hasMatchingEquipment) return false;
      }

      // Home-only filter
      if (advancedFilters.homeOnly) {
        const homeEquipmentLabels = EQUIPMENT.filter(
          (e) => e.homeFrequency === "always" || e.homeFrequency === "common",
        ).map((e) => e.label);

        const exerciseEquipment = exercise.equipment || [];
        const isHomeExercise = exerciseEquipment.every((eq) =>
          homeEquipmentLabels.some((he) => eq.toLowerCase().includes(he.toLowerCase())),
        );
        if (!isHomeExercise) return false;
      }

      return true;
    });
  }, [exercises, debouncedSearchTerm, activeFilter, isFavorite, selectedQuickRegion, advancedFilters]);

  // Agrupamento de exercícios por categoria para o modo compacto
  const groupedByCategory = useMemo(() => {
    const groups: Record<string, Exercise[]> = {};
    filteredExercises.forEach((ex) => {
      const cat = ex.category || "Outros";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(ex);
    });
    return groups;
  }, [filteredExercises]);

  const isSearchActive = !!debouncedSearchTerm;

  useEffect(() => {
    setVisibleCount(12);
  }, [debouncedSearchTerm, activeFilter, advancedFilters]);

  useEffect(() => {
    if (loading) return;

    if (exercises.length === 0) {
      logger.warn(
        "Nenhum exercício disponível para renderizar na biblioteca",
        {
          searchTerm: debouncedSearchTerm,
          activeFilter,
          advancedFilters,
        },
        "ExerciseLibrary",
      );
      return;
    }

    if (filteredExercises.length === 0) {
      logger.warn(
        "Filtros ativos ocultaram todos os exercícios da biblioteca",
        {
          totalExercises: exercises.length,
          searchTerm: debouncedSearchTerm,
          activeFilter,
          advancedFilters,
        },
        "ExerciseLibrary",
      );
    }
  }, [
    activeFilter,
    advancedFilters,
    debouncedSearchTerm,
    exercises.length,
    filteredExercises.length,
    loading,
  ]);

  const handleDelete = async () => {
    if (deleteId) {
      await deleteExercise(deleteId);
      setDeleteId(null);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedExercises((prev) =>
      prev.includes(id) ? prev.filter((exId) => exId !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    if (selectedExercises.length === filteredExercises.length) {
      setSelectedExercises([]);
    } else {
      setSelectedExercises(filteredExercises.map((ex) => ex.id));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 pb-20">
        {/* Search/filters skeleton */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 flex-1 rounded-lg" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Skeleton className="h-8 w-16 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-md" />
          </div>
        </div>
        {/* Card grid skeleton - mimics real cards (image + content) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {Array.from({ length: 9 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <div className="relative aspect-video w-full bg-muted">
                <Skeleton className="h-full w-full rounded-none" />
              </div>
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4 rounded-md" />
                <Skeleton className="h-4 w-full rounded-md" />
                <Skeleton className="h-4 w-5/6 rounded-md" />
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-9 flex-1 rounded-md" />
                  <Skeleton className="h-9 w-24 rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full relative px-4 sm:px-6 pb-6">
      {/* Search and Filters - Unified 2-Line Toolbar */}
      <div className="sticky top-0 z-20 bg-background/95 border-b border-border/80 pb-3.5 mb-4 transition-all duration-200">
        <div className="flex flex-col gap-3">
          {/* Row 1: Search Bar + Quick Status Pills + View Toggles & Actions */}
          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="search-exercises-input"
                name="search-exercises-input"
                placeholder="Buscar por nome, região, patologia ou objetivo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-9 h-10 bg-card border-border/80 text-sm rounded-xl focus-visible:ring-brand-blue"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Quick Status Segmented Tabs */}
            <div className="flex items-center bg-muted/40 p-1 rounded-xl border border-border/60 gap-1 flex-shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFilter("all")}
                className={cn(
                  "h-8 px-3 text-xs font-semibold rounded-lg transition-all",
                  activeFilter === "all"
                    ? "bg-card text-brand-blue shadow-xs font-bold border border-border/80"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Todos
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFilter("favorites")}
                className={cn(
                  "h-8 px-3 text-xs font-semibold rounded-lg transition-all gap-1.5",
                  activeFilter === "favorites"
                    ? "bg-card text-rose-600 shadow-xs font-bold border border-border/80"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Heart className={cn("h-3.5 w-3.5", activeFilter === "favorites" ? "fill-current text-rose-500" : "text-muted-foreground")} />
                <span>Favoritos</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFilter("no-video")}
                className={cn(
                  "h-8 px-3 text-xs font-semibold rounded-lg transition-all gap-1.5",
                  activeFilter === "no-video"
                    ? "bg-card text-sky-600 shadow-xs font-bold border border-border/80"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <VideoOff className="h-3.5 w-3.5" />
                <span>Sem Vídeo</span>
              </Button>
            </div>

            {/* View Mode & Extra Actions */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {/* Batch Select Toggle */}
              <Button
                variant={isSelectionMode ? "secondary" : "outline"}
                size="sm"
                onClick={() => {
                  setIsSelectionMode(!isSelectionMode);
                  if (isSelectionMode) setSelectedExercises([]);
                }}
                className={cn(
                  "h-9 px-3 text-xs font-semibold rounded-xl gap-1.5 border-border/80",
                  isSelectionMode && "border-brand-blue bg-brand-blue/10 text-brand-blue font-bold",
                )}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span className="hidden md:inline">{isSelectionMode ? "Cancelar Seleção" : "Selecionar"}</span>
              </Button>

              {/* View Mode Switcher */}
              <div className="flex items-center border border-border/80 rounded-xl p-0.5 bg-card hidden sm:flex">
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  className={cn("h-8 w-8 rounded-lg", viewMode === "grid" && "bg-muted font-bold text-brand-blue")}
                  onClick={() => handleViewModeChange("grid")}
                  title="Visualização em Grade"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  className={cn("h-8 w-8 rounded-lg", viewMode === "list" && "bg-muted font-bold text-brand-blue")}
                  onClick={() => handleViewModeChange("list")}
                  title="Visualização em Lista"
                >
                  <List className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "compact" ? "secondary" : "ghost"}
                  size="icon"
                  className={cn("h-8 w-8 rounded-lg", viewMode === "compact" && "bg-muted font-bold text-brand-blue")}
                  onClick={() => handleViewModeChange("compact")}
                  title="Visualização Compacta"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </div>

              {/* Calculadora 1RM / Ferramentas */}
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-2.5 rounded-xl border-border/80 text-muted-foreground hover:text-brand-blue gap-1.5 text-xs font-medium"
                onClick={() => setShowCalculatorModal(true)}
                title="Calculadora Clínica de Carga e 1RM"
              >
                <Calculator className="h-3.5 w-3.5 text-brand-blue" />
                <span className="hidden lg:inline font-semibold">Calculadora 1RM</span>
              </Button>

              {/* Wger / Tool Menu */}
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-2.5 rounded-xl border-border/80 text-muted-foreground hover:text-brand-blue gap-1.5 text-xs"
                onClick={() => window.dispatchEvent(new CustomEvent("open-wger-import"))}
                title="Importar catálogo wger"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Importar wger</span>
              </Button>
            </div>
          </div>

          {/* Row 2: Seletor Anatômico Rápido por Articulação */}
          <BodyRegionQuickSelector
            selectedRegionId={selectedQuickRegion}
            onSelectRegion={(reg) => setSelectedQuickRegion(reg.id)}
            regionCounts={regionCounts}
          />

          {/* Row 3: Advanced Category Dropdowns & Active Tags */}
          <ExerciseFiltersPanel
            filters={advancedFilters}
            onFiltersChange={setAdvancedFilters}
            totalCount={exercises.length}
            filteredCount={filteredExercises.length}
          />
        </div>
      </div>

      {/* Library Grid */}
      <div className="rounded-xl border bg-card relative min-h-[400px]">
        {filteredExercises.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center min-h-[400px]">
            <Dumbbell className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-lg font-semibold mb-2">
              {debouncedSearchTerm
                ? `Exercício "${debouncedSearchTerm}" não encontrado`
                : "Nenhum exercício encontrado"}
            </h3>
            <p className="text-muted-foreground max-w-sm mb-6">
              {debouncedSearchTerm
                ? "Deseja cadastrar este exercício na sua biblioteca ou receber sugestões de substituição da IA?"
                : "Tente ajustar seus filtros ou cadastre um novo exercício."}
            </p>
            <div className="flex gap-3 flex-wrap justify-center">
              <Button
                onClick={() => onEditExercise({ id: "", name: debouncedSearchTerm } as any)}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Cadastrar Novo
              </Button>
              {debouncedSearchTerm && (
                <Button
                  variant="outline"
                  className="gap-2 text-primary border-primary/20 hover:bg-primary/5"
                >
                  <Search className="h-4 w-4" />
                  Sugestões da IA
                </Button>
              )}
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 p-2">
            {filteredExercises.slice(0, visibleCount).map((exercise, index) => (
              <div
                key={exercise.id}
                className="cv-card relative group animate-in fade-in slide-in-from-bottom-4"
                style={{ animationDelay: `${(index % 12) * 50}ms` }}
              >
                <ExerciseCard
                  exercise={exercise}
                  isFavorite={isFavorite(exercise.id)}
                  onToggleFavorite={() => toggleFavorite(exercise.id)}
                  onView={() => setViewExercise(exercise)}
                  onEdit={() => onEditExercise(exercise)}
                  onDelete={() => setDeleteId(exercise.id)}
                  selectionMode={selectionMode}
                  isAdded={addedExerciseIds.includes(exercise.id)}
                  onAdd={() => onSelectExercise && onSelectExercise(exercise)}
                  imagePriority={index < 6}
                />
                {isSelectionMode && (
                  <div className="absolute top-2 right-2 z-20">
                    <Checkbox
                      checked={selectedExercises.includes(exercise.id)}
                      onCheckedChange={() => toggleSelection(exercise.id)}
                      className="h-6 w-6 border-2 bg-background data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : viewMode === "list" ? (
          <div className="space-y-2 p-2">
            {filteredExercises.slice(0, visibleCount).map((exercise, index) => (
              <div
                key={exercise.id}
                className="cv-row relative flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2"
                style={{ animationDelay: `${(index % 12) * 50}ms` }}
              >
                {isSelectionMode && (
                  <Checkbox
                    checked={selectedExercises.includes(exercise.id)}
                    onCheckedChange={() => toggleSelection(exercise.id)}
                  />
                )}
                <div className="flex-1">
                  <ExerciseListItem
                    exercise={exercise}
                    isFavorite={isFavorite(exercise.id)}
                    onToggleFavorite={() => toggleFavorite(exercise.id)}
                    onView={() => setViewExercise(exercise)}
                    onEdit={() => onEditExercise(exercise)}
                    onDelete={() => setDeleteId(exercise.id)}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          // MOTO COMPACTO HORIZONTAL
          <div className="space-y-6 p-4">
            {isSearchActive ? (
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Resultados da Busca
                </h4>
                <div className="flex gap-4 overflow-x-auto pb-4 pt-1 snap-x scroll-smooth scrollbar-thin scrollbar-thumb-slate-200">
                  {filteredExercises.slice(0, visibleCount).map((exercise) => (
                    <div key={exercise.id} className="snap-start flex-shrink-0">
                      <ExerciseCompactCard
                        exercise={exercise}
                        isFavorite={isFavorite(exercise.id)}
                        onToggleFavorite={() => toggleFavorite(exercise.id)}
                        onView={() => setViewExercise(exercise)}
                        selectionMode={selectionMode}
                        isAdded={addedExerciseIds.includes(exercise.id)}
                        onAdd={() => onSelectExercise && onSelectExercise(exercise)}
                        isSelected={selectedExercises.includes(exercise.id)}
                        onSelect={() => toggleSelection(exercise.id)}
                        isSelectionMode={isSelectionMode}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              Object.entries(groupedByCategory).map(([category, items]) => (
                <div
                  key={category}
                  className="space-y-3 border-b border-slate-100 dark:border-slate-800/40 pb-4 last:border-none last:pb-0"
                >
                  <div className="flex justify-between items-center px-1">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">
                      {category}
                    </h4>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {items.length} {items.length !== 1 ? "Exercícios" : "Exercício"}
                    </span>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-3 pt-1 snap-x scroll-smooth scrollbar-thin scrollbar-thumb-slate-200">
                    {items.slice(0, visibleCount).map((exercise) => (
                      <div key={exercise.id} className="snap-start flex-shrink-0">
                        <ExerciseCompactCard
                          exercise={exercise}
                          isFavorite={isFavorite(exercise.id)}
                          onToggleFavorite={() => toggleFavorite(exercise.id)}
                          onView={() => setViewExercise(exercise)}
                          selectionMode={selectionMode}
                          isAdded={addedExerciseIds.includes(exercise.id)}
                          onAdd={() => onSelectExercise && onSelectExercise(exercise)}
                          isSelected={selectedExercises.includes(exercise.id)}
                          onSelect={() => toggleSelection(exercise.id)}
                          isSelectionMode={isSelectionMode}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {filteredExercises.length > visibleCount && (
        <div ref={sentinelRef} className="h-10 flex items-center justify-center mt-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
        </div>
      )}

      {/* Floating Action Bar */}
      {isSelectionMode && selectedExercises.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-foreground text-background px-6 py-3 rounded-full shadow-2xl z-50 flex items-center gap-4 animate-in slide-in-from-bottom-10 fade-in duration-300">
          <span className="font-medium">{selectedExercises.length} selecionados</span>
          <div className="h-4 w-px bg-card" />
          <Button size="sm" variant="secondary" onClick={() => setShowCreateTemplateModal(true)}>
            Criar Template
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              selectedExercises.forEach((id) => {
                if (!isFavorite(id)) toggleFavorite(id);
              });
              setIsSelectionMode(false);
              setSelectedExercises([]);
            }}
          >
            Favoritar Todos
          </Button>
          {selectedExercises.length >= 2 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowMergeModal(true)}
              className="gap-1"
            >
              <Merge className="h-3 w-3" />
              Unir Exercícios
            </Button>
          )}
        </div>
      )}

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tem certeza?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Isso excluirá permanentemente o exercício da sua
              biblioteca.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Modal */}
      {viewExercise && (
        <Suspense fallback={null}>
          <ExerciseViewModal
            exercise={viewExercise}
            open={!!viewExercise}
            onOpenChange={(open) => !open && setViewExercise(null)}
            onEdit={() => {
              setViewExercise(null);
              onEditExercise(viewExercise);
            }}
          />
        </Suspense>
      )}

      {/* Create Template Modal */}
      <Suspense fallback={null}>
        <CreateTemplateFromSelectionModal
          open={showCreateTemplateModal}
          onOpenChange={setShowCreateTemplateModal}
          selectedExerciseIds={selectedExercises}
          onSuccess={() => {
            setShowCreateTemplateModal(false);
            setIsSelectionMode(false);
            setSelectedExercises([]);
          }}
        />
      </Suspense>

      {/* Merge Exercises Modal */}
      <Suspense fallback={null}>
        <MergeExercisesModal
          open={showMergeModal}
          onOpenChange={setShowMergeModal}
          exercises={exercises.filter((e) => selectedExercises.includes(e.id))}
          onMerge={async (keepId, mergeIds) => {
            await mergeExercises(keepId, mergeIds);
            setShowMergeModal(false);
            setIsSelectionMode(false);
            setSelectedExercises([]);
          }}
        />
      </Suspense>

      {/* Floating Action Bar for Batch Selection */}
      {selectedExercises.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className="bg-card border-2 border-brand-blue/40 shadow-2xl rounded-2xl px-4 py-2.5 flex items-center gap-3 text-foreground">
            <div className="flex items-center gap-2 pr-3 border-r border-border">
              <div className="w-6 h-6 rounded-lg bg-brand-blue text-white flex items-center justify-center font-bold text-xs">
                {selectedExercises.length}
              </div>
              <span className="text-xs font-semibold whitespace-nowrap">
                {selectedExercises.length} selecionado{selectedExercises.length > 1 ? "s" : ""}
              </span>
            </div>

            <Button
              size="sm"
              className="h-8 px-3 rounded-xl bg-brand-blue hover:bg-brand-blue/90 text-white font-semibold text-xs gap-1.5 shadow-xs"
              onClick={() => setShowCreateTemplateModal(true)}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Criar Template</span>
            </Button>

            {selectedExercises.length >= 2 && selectedExercises.length <= 3 && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3 rounded-xl border-brand-blue/60 text-brand-blue bg-brand-blue/5 text-xs font-bold gap-1.5 hover:bg-brand-blue/10"
                onClick={() => setShowComparisonModal(true)}
              >
                <Scale className="h-3.5 w-3.5" />
                <span>Comparar ({selectedExercises.length})</span>
              </Button>
            )}

            {selectedExercises.length >= 2 && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3 rounded-xl border-border/80 text-xs font-semibold gap-1.5"
                onClick={() => setShowMergeModal(true)}
              >
                <span>Mesclar</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                setSelectedExercises([]);
                setIsSelectionMode(false);
              }}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Clinical Load Calculator Modal */}
      <ClinicalLoadCalculatorModal
        open={showCalculatorModal}
        onOpenChange={setShowCalculatorModal}
      />

      {/* Exercise Comparison Modal */}
      <ExerciseComparisonModal
        open={showComparisonModal}
        onOpenChange={setShowComparisonModal}
        exercises={exercises.filter((e) => selectedExercises.includes(e.id))}
        onRemoveExercise={(id) => toggleSelection(id)}
        onPrescribeExercise={(ex) => onSelectExercise && onSelectExercise(ex)}
      />
    </div>
  );
}
