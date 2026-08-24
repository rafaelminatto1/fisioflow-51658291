import React, { useMemo } from "react";
import {
  Calendar,
  CalendarPlus,
  DollarSign,
  Eye,
  EyeOff,
  FileEdit,
  LayoutDashboard,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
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
  const { user } = useAuth();

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  }, []);

  const userName = user?.name ? user.name.split(" ")[0] : "Doutor(a)";
  const todayFormatted = useMemo(() => {
    const date = new Date();
    const formatted = format(date, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, []);

  return (
    <div className="flex flex-col gap-5 border-b border-border/50 pb-6 mb-8">
      {/* Top row: Greeting & Date + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm border border-primary/20">
              <LayoutDashboard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {greeting}, <span className="text-primary">{userName}</span>
              </h1>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                <span>{todayFormatted}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  Clínica Operacional
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Quick action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onToggleHideFinancials}
                  className={cn(
                    "h-10 rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs px-3 transition-colors",
                    hideFinancials && "bg-amber-500/10 text-amber-600 border-amber-500/30"
                  )}
                >
                  {hideFinancials ? (
                    <>
                      <EyeOff className="h-4 w-4 mr-1.5 text-amber-500" />
                      Valores Ocultos
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4 mr-1.5 text-slate-500" />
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
            className="h-10 rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <CalendarPlus className="h-4 w-4 mr-1.5 text-primary" />
            Novo Agendamento
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/evolucao-clinica")}
            className="h-10 rounded-xl border-slate-200 dark:border-slate-800 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileEdit className="h-4 w-4 mr-1.5 text-emerald-500" />
            Nova Evolução
          </Button>

          <Button
            size="sm"
            onClick={() => navigate("/patients?modal=create")}
            className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-xs uppercase tracking-wider shadow-sm"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Novo Paciente
          </Button>
        </div>
      </div>

      {/* Bottom row: Period Filter & Cockpit Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900/90 p-1 border border-slate-200/80 dark:border-slate-800">
          {(["today", "week", "month"] as DashboardViewMode[]).map((mode) => (
            <Button
              key={mode}
              variant={viewMode === mode ? "default" : "ghost"}
              size="sm"
              onClick={() => onViewModeChange(mode)}
              className={cn(
                "h-8 rounded-xl px-4 text-xs font-black uppercase tracking-wider transition-all duration-200",
                viewMode === mode
                  ? "bg-white dark:bg-slate-800 text-primary dark:text-white shadow-sm border border-slate-200/50 dark:border-slate-700 font-black"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              )}
            >
              {mode === "today" ? "Hoje" : mode === "week" ? "Esta Semana" : "Este Mês"}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="h-7 rounded-xl border-primary/20 bg-primary/5 text-primary text-[11px] font-bold px-3 flex items-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            FisioFlow 360°
          </Badge>
        </div>
      </div>
    </div>
  );
}
