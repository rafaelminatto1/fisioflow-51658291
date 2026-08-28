import React, { useState } from "react";
import { useProcedures, type ProcedureItem } from "@/hooks/useProcedures";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Stethoscope, Library } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ProcedureAutocomplete } from "./ProcedureAutocomplete";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface SessionProcedure {
  id: string;
  code: string;
  name: string;
  category: string;
  side: "D" | "E" | "B" | "U" | null;
  body_parts: string[];
  equipment: string[];
  prescription: string | null;
  notes: string | null;
  duration_minutes: number | null;
  completed: boolean;
}

interface SessionProceduresPanelProps {
  procedures: SessionProcedure[];
  onChange: (procedures: SessionProcedure[]) => void;
}

export const SessionProceduresPanel: React.FC<SessionProceduresPanelProps> = ({
  procedures,
  onChange,
}) => {
  const { refetch } = useProcedures();
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const generateSessionId = () => {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "proc_" + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
  };

  const handleAddProcedure = (procedure: ProcedureItem) => {
    const newProcedure: SessionProcedure = {
      id: generateSessionId(),
      code: procedure.code,
      name: procedure.name,
      category: procedure.category,
      side: null,
      body_parts: [],
      equipment: procedure.equipment || [],
      prescription: procedure.default_duration_minutes
        ? `${procedure.default_duration_minutes}min`
        : null,
      notes: "",
      duration_minutes: procedure.default_duration_minutes || null,
      completed: false,
    };

    onChange([...procedures, newProcedure]);
  };

  const handleUpdateProcedure = (
    id: string,
    field: keyof SessionProcedure,
    value: string | number | boolean | string[] | null,
  ) => {
    onChange(
      procedures.map((p) =>
        p.id === id ? { ...p, [field]: value } : p,
      ),
    );
  };

  const handleRemoveProcedure = (id: string) => {
    onChange(procedures.filter((p) => p.id !== id));
  };

  const toggleCompleted = (id: string) => {
    const procedure = procedures.find((p) => p.id === id);
    if (procedure) {
      handleUpdateProcedure(id, "completed", !procedure.completed);
    }
  };

  const handleSideChange = (id: string, side: "D" | "E" | "B" | "U" | null) => {
    handleUpdateProcedure(id, "side", side);
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      MANUAL: "bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400",
      ELETRO: "bg-purple-100 dark:bg-purple-900/20 text-purple-800 dark:text-purple-400",
      TERMO_FOTO: "bg-orange-100 dark:bg-orange-900/20 text-orange-800 dark:text-orange-400",
      EENM: "bg-emerald-100 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-400",
      OUTROS: "bg-gray-100 dark:bg-gray-900/20 text-gray-800 dark:text-gray-400",
    };
    return colors[category] || colors.OUTROS;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center justify-between bg-muted/30 p-3 rounded-xl border border-border/50">
        <div className="flex-1 w-full max-w-md">
          <Label className="text-xs font-medium mb-1.5 block text-muted-foreground ml-1">
            Adicionar Procedure
          </Label>
          <ProcedureAutocomplete
            onSelect={handleAddProcedure}
            onCreateNew={(searchTerm) => {
              // Trigger external procedure creation modal or callback
              console.log("Create new procedure:", searchTerm);
            }}
          />
        </div>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                className="gap-2 h-10 px-4 border-dashed border-primary/30 hover:border-primary/60 hover:bg-primary/5 transition-all"
                onClick={() => setIsLibraryOpen(true)}
              >
                <Library className="h-4 w-4 text-primary" />
                <span className="font-medium">Biblioteca Completa</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Visualizar biblioteca completa de procedures</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <ScrollArea className="flex-1">
        <div
          className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4"
          role="list"
        >
          {procedures.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed rounded-2xl bg-muted/10 text-muted-foreground gap-3">
              <div className="p-4 rounded-full bg-muted/20">
                <Stethoscope className="h-8 w-8 opacity-20" />
              </div>
              <div className="text-center">
                <p className="font-medium text-sm">Nenhuma procedure adicionada</p>
                <p className="text-xs opacity-60">
                  Use a busca acima para adicionar condutas
                </p>
              </div>
            </div>
          ) : (
            procedures.map((procedure, index) => (
              <Card
                key={procedure.id}
                role="listitem"
                className={cn(
                  "group relative overflow-hidden transition-all duration-200 hover:shadow-md border-l-4",
                  procedure.completed
                    ? "border-l-emerald-500 bg-emerald-50/10"
                    : "border-l-primary/20 hover:border-l-primary",
                )}
              >
                <CardContent className="p-4 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <h3
                          className={cn(
                            "font-bold text-lg leading-tight transition-colors",
                            procedure.completed
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-foreground",
                          )}
                        >
                          {procedure.name}
                        </h3>
                        <Badge
                          variant="secondary"
                          className={cn("text-xs", getCategoryColor(procedure.category))}
                        >
                          {procedure.category}
                        </Badge>
                      </div>
                      {procedure.completed && (
                        <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-600 flex items-center gap-1">
                          Aplicado
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "h-10 w-10 rounded-full transition-all",
                          procedure.completed
                            ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-emerald-200 shadow-lg"
                            : "bg-muted hover:bg-muted-foreground/10 text-muted-foreground",
                        )}
                        onClick={() => toggleCompleted(procedure.id)}
                        aria-label={
                          procedure.completed
                            ? "Marcar como não aplicado"
                            : "Marcar como aplicado"
                        }
                      >
                        {procedure.completed ? (
                          <Stethoscope className="h-5 w-5" />
                        ) : (
                          <Stethoscope className="h-5 w-5" />
                        )}
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleRemoveProcedure(procedure.id)}
                        aria-label={`Remover procedure ${procedure.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* Side selection */}
                    <div className="flex gap-2">
                      {(["D", "E", "B", "U"] as const).map((side) => (
                        <Button
                          key={side}
                          variant={procedure.side === side ? "default" : "outline"}
                          size="sm"
                          className="h-8 px-3 text-xs"
                          onClick={() => handleSideChange(procedure.id, side)}
                        >
                          {side === "D" && "Direito"}
                          {side === "E" && "Esquerdo"}
                          {side === "B" && "Bilateral"}
                          {side === "U" && "Unilateral"}
                        </Button>
                      ))}
                      {procedure.side === null && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-3 text-xs"
                          onClick={() => handleSideChange(procedure.id, null)}
                        >
                          × Limpar
                        </Button>
                      )}
                    </div>

                    {/* Prescription / Notes */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">
                          Prescrição
                        </Label>
                        <Input
                          value={procedure.prescription || ""}
                          onChange={(e) =>
                            handleUpdateProcedure(
                              procedure.id,
                              "prescription",
                              e.target.value || null,
                            )
                          }
                          placeholder="Ex: 3x10rep"
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">
                          Duração (min)
                        </Label>
                        <Input
                          type="number"
                          value={procedure.duration_minutes || ""}
                          onChange={(e) =>
                            handleUpdateProcedure(
                              procedure.id,
                              "duration_minutes",
                              parseInt(e.target.value, 10) || null,
                            )
                          }
                          placeholder="15"
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px] uppercase font-bold text-muted-foreground">
                        Observações
                      </Label>
                      <Input
                        value={procedure.notes || ""}
                        onChange={(e) =>
                          handleUpdateProcedure(
                            procedure.id,
                            "notes",
                            e.target.value || null,
                          )
                        }
                        placeholder="Observações sobre a aplicação..."
                        className="h-8 text-xs bg-muted/30 border-dashed focus:border-solid hover:bg-muted/50 transition-all rounded-lg"
                      />
                    </div>

                    {/* Equipment tags */}
                    {procedure.equipment && procedure.equipment.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {procedure.equipment.map((eq) => (
                          <Badge key={eq} variant="outline" className="text-xs">
                            {eq}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>

      {/*
      <ProcedureLibraryModal
        open={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        onSelectProcedure={handleAddProcedure}
      />
      */}
    </div>
  );
};
