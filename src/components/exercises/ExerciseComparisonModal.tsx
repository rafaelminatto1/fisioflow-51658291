import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { OptimizedImage } from "@/components/ui/OptimizedImage";
import { getBestImageUrl } from "@/lib/imageUtils";
import type { Exercise } from "@/hooks/useExercises";
import {
  Scale,
  Dumbbell,
  Home,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  X,
} from "lucide-react";

interface ExerciseComparisonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercises: Exercise[];
  onRemoveExercise: (id: string) => void;
  onPrescribeExercise?: (exercise: Exercise) => void;
}

export const ExerciseComparisonModal: React.FC<ExerciseComparisonModalProps> = ({
  open,
  onOpenChange,
  exercises,
  onRemoveExercise,
  onPrescribeExercise,
}) => {
  if (exercises.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-card border-border/80 text-foreground p-6 rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-brand-blue/10 flex items-center justify-center text-brand-blue">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Comparador Clínico de Exercícios
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Análise comparativa de demanda articular, músculos-alvo e acessibilidade terapêutica.
                </DialogDescription>
              </div>
            </div>
            <Badge variant="outline" className="text-xs font-bold border-border/70">
              {exercises.length} de 3 selecionados
            </Badge>
          </div>
        </DialogHeader>

        {/* Grade de Comparação Lado a Lado */}
        <div className={`grid grid-cols-1 md:grid-cols-${Math.min(exercises.length, 3)} gap-4 mt-3`}>
          {exercises.map((ex) => {
            const imageUrl = getBestImageUrl(ex.imageUrl, ex.image_url, ex.thumbnail_url);
            const isHomeFriendly =
              !ex.equipment ||
              ex.equipment === "Sem Equipamento" ||
              ex.equipment.toLowerCase().includes("elástico") ||
              ex.equipment.toLowerCase().includes("colchonete") ||
              ex.equipment.toLowerCase().includes("livre");

            return (
              <Card
                key={ex.id}
                className="bg-card border-border/80 rounded-xl overflow-hidden shadow-xs flex flex-col justify-between relative"
              >
                {/* Botão de Remover da Comparação */}
                <button
                  type="button"
                  onClick={() => onRemoveExercise(ex.id)}
                  className="absolute top-2 right-2 z-10 h-6 w-6 rounded-full bg-background/80 hover:bg-destructive hover:text-white flex items-center justify-center text-muted-foreground transition-colors"
                  title="Remover da comparação"
                >
                  <X className="h-3.5 w-3.5" />
                </button>

                <div>
                  {/* Thumbnail */}
                  <div className="w-full h-36 bg-muted/40 relative overflow-hidden flex items-center justify-center">
                    {imageUrl ? (
                      <OptimizedImage
                        src={imageUrl}
                        alt={ex.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Dumbbell className="h-10 w-10 text-muted-foreground/40" />
                    )}
                    <Badge
                      variant="secondary"
                      className="absolute bottom-2 left-2 text-[10px] font-bold bg-background/90"
                    >
                      {ex.category || "Geral"}
                    </Badge>
                  </div>

                  {/* Informações */}
                  <div className="p-4 space-y-3">
                    <h4 className="text-sm font-bold text-foreground line-clamp-2 leading-tight">
                      {ex.name}
                    </h4>

                    {/* Músculo e Articulação */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        Região / Foco
                      </span>
                      <p className="text-xs font-semibold text-brand-blue truncate">
                        {ex.body_part || ex.bodyPart || ex.target_muscle || "Geral"}
                      </p>
                    </div>

                    {/* Equipamento */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        Equipamento
                      </span>
                      <div className="flex items-center gap-1.5 text-xs text-foreground/90">
                        {isHomeFriendly ? (
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30 font-semibold gap-1">
                            <Home className="h-3 w-3" /> Domiciliar
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-600 border-blue-500/30 font-semibold gap-1">
                            <Dumbbell className="h-3 w-3" /> {ex.equipment || "Clínica"}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Nível de Dificuldade & Parâmetros Padrão */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                      <div>
                        <span className="text-[10px] text-muted-foreground">Séries / Reps:</span>
                        <div className="font-bold text-foreground">
                          {ex.default_sets || 3} × {ex.default_reps || 10}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground">Descanso:</span>
                        <div className="font-bold text-foreground">
                          {ex.default_rest_seconds || 45}s
                        </div>
                      </div>
                    </div>

                    {/* Descrição resumida */}
                    {ex.description && (
                      <div className="pt-2 border-t border-border/60">
                        <span className="text-[10px] text-muted-foreground block mb-0.5">Instruções:</span>
                        <p className="text-[11px] text-muted-foreground line-clamp-3 leading-snug">
                          {ex.description}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ação Prescrever */}
                <div className="p-4 pt-0">
                  {onPrescribeExercise && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onPrescribeExercise(ex);
                        onOpenChange(false);
                      }}
                      className="w-full text-xs font-bold gap-1.5 bg-brand-blue hover:bg-brand-blue/90 text-white rounded-lg shadow-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Prescrever Este
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};
