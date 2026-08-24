import React from "react";
import {
  CalendarPlus,
  Eye,
  EyeOff,
  FileEdit,
  Plus,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DashboardViewMode } from "@/hooks/useSmartDashboard";

interface DashboardHeaderActionsProps {
  viewMode: DashboardViewMode;
  onViewModeChange: (mode: DashboardViewMode) => void;
  hideFinancials: boolean;
  onToggleHideFinancials: () => void;
}

export function DashboardHeaderActions({
  viewMode,
  onViewModeChange,
  hideFinancials,
  onToggleHideFinancials,
}: DashboardHeaderActionsProps) {
  const navigate = useNavigate();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
      {/* Seletor de Período */}
      <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1 border border-border/80">
        {(["today", "week", "month"] as DashboardViewMode[]).map((mode) => (
          <Button
            key={mode}
            variant={viewMode === mode ? "default" : "ghost"}
            size="sm"
            onClick={() => onViewModeChange(mode)}
            className={cn(
              "h-7 rounded-lg px-3 text-xs font-bold transition-all",
              viewMode === mode
                ? "bg-background text-foreground shadow-sm font-black border border-border/50"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {mode === "today" ? "Hoje" : mode === "week" ? "Esta Semana" : "Este Mês"}
          </Button>
        ))}
      </div>

      {/* Ações Rápidas do Dashboard */}
      <div className="flex flex-wrap items-center gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleHideFinancials}
                className={cn(
                  "h-8 rounded-xl font-bold text-xs px-2.5 transition-colors border-border/80",
                  hideFinancials && "bg-amber-500/10 text-amber-600 border-amber-500/30"
                )}
              >
                {hideFinancials ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5 mr-1.5 text-amber-500" />
                    Valores Ocultos
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                    Modo Privacidade
                  </>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">
                {hideFinancials
                  ? "Clique para exibir os valores financeiros"
                  : "Ocultar valores ao atender pacientes"}
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/agenda")}
          className="h-8 rounded-xl font-bold text-xs border-border/80 hover:bg-muted"
        >
          <CalendarPlus className="h-3.5 w-3.5 mr-1.5 text-primary" />
          Novo Agendamento
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/evolucao-clinica")}
          className="h-8 rounded-xl font-bold text-xs border-border/80 hover:bg-muted"
        >
          <FileEdit className="h-3.5 w-3.5 mr-1.5 text-emerald-600 dark:text-emerald-400" />
          Nova Evolução
        </Button>

        <Button
          size="sm"
          onClick={() => navigate("/patients?modal=create")}
          className="h-8 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-xs uppercase tracking-wider shadow-sm"
        >
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Novo Paciente
        </Button>
      </div>
    </div>
  );
}

