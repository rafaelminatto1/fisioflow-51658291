/**
 * ScheduleToolbar - Single-row compact toolbar for Schedule page
 * Following Material Design 3 App Bar specs and industry best practices
 * (Google Calendar, Cron, Akiflow, Notion Calendar)
 */

import { endOfWeek, format, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Plus,
  Receipt,
  Repeat,
  Search,
  Sparkles,
  Undo2,
  UserCheck,
  X,
} from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SmartDatePicker } from "@/components/ui/smart-date-picker";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/useAuth";
import { StatusIndicator } from "./StatusIndicator.tsx";
import { getAdjustedToday } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { AdvancedFilters } from "./AdvancedFilters";
import type { TherapistSummary } from "@/types/workers";
import { ScheduleConfigIconButton } from "./ScheduleConfigButton";
import { RecurringManager } from "./RecurringManager";
import { PaidSessionsModal } from "./PaidSessionsModal";

export interface ScheduleToolbarProps {
  currentDate: Date;
  viewType: "day" | "week" | "month";
  onViewChange: (view: "day" | "week" | "month") => void;
  onDateChange: (date: Date) => void;
  isSelectionMode: boolean;
  onToggleSelection: () => void;
  onCreateAppointment: () => void;
  filters: {
    status: string[];
    types: string[];
    therapists: string[];
    interns?: string[];
  };
  onFiltersChange: (filters: {
    status: string[];
    types: string[];
    therapists: string[];
    interns?: string[];
  }) => void;
  onClearFilters: () => void;
  patientFilter: string;
  onPatientFilterChange: (value: string) => void;
  therapists?: TherapistSummary[];
  onCancelAllToday?: () => void;
  showTasks: boolean;
  onToggleTasks: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
  lastUndoDescription?: string | null;
}

const VIEW_LABELS = {
  day: "Dia",
  week: "Semana",
  month: "Mês",
} as const;

const VIEW_OPTIONS = (
  Object.entries(VIEW_LABELS) as Array<
    [ScheduleToolbarProps["viewType"], (typeof VIEW_LABELS)[keyof typeof VIEW_LABELS]]
  >
).map(([value, label]) => ({ value, label }));

export const ScheduleToolbar: React.FC<ScheduleToolbarProps> = ({
  currentDate,
  viewType,
  onViewChange,
  onDateChange,
  isSelectionMode,
  onToggleSelection,
  onCreateAppointment,
  filters,
  onFiltersChange,
  onClearFilters,
  patientFilter,
  onPatientFilterChange,
  therapists,
  onCancelAllToday: _onCancelAllToday,
  showTasks,
  onToggleTasks,
  onUndo,
  canUndo = false,
  lastUndoDescription,
}) => {
  const isMobile = useIsMobile();
  const { profile } = useAuth();
  const [isPaidSessionsOpen, setIsPaidSessionsOpen] = React.useState(false);
  const [isRecurringOpen, setIsRecurringOpen] = React.useState(false);

  const myFilterCategory: "interns" | "therapists" | null =
    profile?.role === "estagiario" || profile?.roles?.includes("estagiario")
      ? "interns"
      : profile?.role === "fisioterapeuta" || profile?.roles?.includes("fisioterapeuta")
        ? "therapists"
        : null;
  const myId = profile?.id ?? "";
  const isMineActive =
    !!myFilterCategory && !!myId && (filters[myFilterCategory] ?? []).includes(myId);

  const handleToggleMine = () => {
    if (!myFilterCategory || !myId) return;
    onFiltersChange({
      ...filters,
      [myFilterCategory]: isMineActive ? [] : [myId],
    });
  };

  const handleNavigate = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      if (viewType === "day") newDate.setDate(newDate.getDate() - 1);
      else if (viewType === "week") newDate.setDate(newDate.getDate() - 7);
      else if (viewType === "month") newDate.setMonth(newDate.getMonth() - 1);
    } else {
      if (viewType === "day") newDate.setDate(newDate.getDate() + 1);
      else if (viewType === "week") newDate.setDate(newDate.getDate() + 7);
      else if (viewType === "month") newDate.setMonth(newDate.getMonth() + 1);
    }
    onDateChange(newDate);
  };

  // Format current date range based on view type
  const formattedDateRange = React.useMemo(() => {
    switch (viewType) {
      case "day":
        return format(currentDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
      case "week": {
        const weekStart = startOfWeek(currentDate, { locale: ptBR });
        const weekEnd = endOfWeek(currentDate, { locale: ptBR });
        if (weekStart.getMonth() === weekEnd.getMonth()) {
          return `${format(weekStart, "dd", { locale: ptBR })} a ${format(weekEnd, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}`;
        }
        return `${format(weekStart, "dd 'de' MMM", { locale: ptBR })} a ${format(weekEnd, "dd 'de' MMM 'de' yyyy", { locale: ptBR })}`;
      }
      case "month":
        return format(currentDate, "MMMM 'de' yyyy", { locale: ptBR });
      default:
        return "";
    }
  }, [currentDate, viewType]);

  const renderViewSwitcher = ({
    activeClassName,
    idleClassName,
    containerClassName,
    buttonClassName,
  }: {
    activeClassName: string;
    idleClassName: string;
    containerClassName: string;
    buttonClassName: string;
  }) => (
    <div className={containerClassName}>
      {VIEW_OPTIONS.map((view) => {
        const isActive = viewType === view.value;

        return (
          <Button
            key={view.value}
            variant="ghost"
            size="sm"
            onClick={() => onViewChange(view.value)}
            className={cn(buttonClassName, isActive ? activeClassName : idleClassName)}
          >
            {view.label}
          </Button>
        );
      })}
    </div>
  );

  // Desktop — 3 zonas: navegação (esq) · seletor de visão (centro) · ações (dir)
  const DesktopToolbar = () => (
    <div className="flex items-center justify-between gap-1.5 md:gap-2 xl:gap-2.5 px-2.5 sm:px-4 py-2 border-b border-border bg-background sticky top-0 z-30 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      {/* Esquerda: navegação de data */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 min-w-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDateChange(getAdjustedToday())}
          className="h-8 px-2 sm:px-2.5 rounded-lg font-semibold text-xs border-border hover:bg-muted text-foreground transition-colors shrink-0 shadow-2xs cursor-pointer"
        >
          Hoje
        </Button>

        <div className="flex items-center border border-border rounded-lg bg-background p-0.5 shadow-2xs shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("prev")}
            className="h-7 w-7 p-0 rounded-md hover:bg-muted text-foreground transition-colors shrink-0 cursor-pointer"
            aria-label="Período anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="w-[1px] h-3.5 bg-border/70" />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("next")}
            className="h-7 w-7 p-0 rounded-md hover:bg-muted text-foreground transition-colors shrink-0 cursor-pointer"
            aria-label="Próximo período"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          {/* Freshness indicator */}
          <div className="ml-1.5 mr-0.5 flex items-center">
            <StatusIndicator
              currentDate={currentDate}
              viewType={viewType}
              filters={filters}
            />
          </div>
        </div>

        <div className="shrink-0 min-w-0 max-w-[180px] sm:max-w-[220px] md:max-w-[250px] xl:max-w-[280px] 2xl:max-w-[320px]">
          <SmartDatePicker
            date={currentDate}
            onChange={(date) => date && onDateChange(date)}
            displayValue={formattedDateRange}
            className="h-8 border-none bg-transparent hover:bg-muted/50 font-bold text-xs sm:text-sm tracking-tight capitalize transition-colors"
            buttonClassName="h-8 px-2 border-border bg-background hover:bg-muted/80 font-bold text-xs sm:text-sm shadow-2xs rounded-lg cursor-pointer truncate"
            enableManualInput={false}
          />
        </div>
      </div>

      {/* Centro: seletor de visão */}
      <div className="flex shrink-0 justify-center mx-0.5">
        {renderViewSwitcher({
          activeClassName: "bg-background text-foreground shadow-xs font-bold border border-border/60",
          idleClassName: "text-muted-foreground hover:text-foreground font-medium",
          containerClassName:
            "flex items-center gap-0.5 bg-muted/60 p-0.5 sm:p-1 rounded-xl border border-border/60 shadow-2xs",
          buttonClassName:
            "h-7 px-2.5 sm:px-3 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer",
        })}
      </div>

      {/* Direita: busca + ações */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div className="relative w-[120px] lg:w-[135px] xl:w-[155px] 2xl:w-[190px] hidden lg:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="agenda-patient-search"
            name="agendaPatientSearch"
            value={patientFilter}
            onChange={(event) => onPatientFilterChange(event.target.value)}
            placeholder="Buscar paciente..."
            aria-label="Buscar paciente"
            className="h-8 pl-8 pr-7 bg-muted/30 focus-visible:bg-background border-border text-xs rounded-lg transition-colors"
          />
          {patientFilter && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onPatientFilterChange("")}
              aria-label="Limpar busca de paciente"
              className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onToggleTasks}
          title={showTasks ? "Ocultar tarefas na agenda" : "Mostrar tarefas na agenda"}
          className={cn(
            "h-8 px-2 sm:px-2.5 rounded-lg font-semibold text-xs shadow-2xs transition-colors hidden md:flex items-center gap-1.5 shrink-0 cursor-pointer",
            showTasks
              ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400 hover:bg-blue-500/15"
              : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <CheckSquare className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden 2xl:inline">Tarefas</span>
          <span
            className={cn(
              "text-[10px] px-1 py-0.2 rounded-md font-bold uppercase",
              showTasks ? "bg-blue-600 text-white" : "bg-muted text-muted-foreground"
            )}
          >
            {showTasks ? "ON" : "OFF"}
          </span>
        </Button>

        {myFilterCategory && myId && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleMine}
            title={
              isMineActive
                ? "Exibindo apenas seus atendimentos. Clique para ver todos."
                : profile?.role === "estagiario"
                  ? "Filtrar apenas seus atendimentos como estagiário"
                  : "Filtrar apenas seus atendimentos como fisioterapeuta"
            }
            className={cn(
              "h-8 px-2 sm:px-2.5 rounded-lg font-semibold text-xs shadow-2xs transition-colors hidden sm:flex items-center gap-1.5 shrink-0 cursor-pointer",
              isMineActive
                ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">Meus</span>
            <span
              className={cn(
                "text-[10px] px-1 py-0.2 rounded-md font-bold uppercase",
                isMineActive
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {isMineActive ? "ON" : "OFF"}
            </span>
          </Button>
        )}

        <AdvancedFilters
          filters={filters}
          onChange={onFiltersChange}
          onClear={onClearFilters}
          therapists={therapists}
        />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={onUndo}
                disabled={!canUndo}
                className={cn(
                  "h-8 px-2 sm:px-2.5 rounded-lg font-semibold text-xs transition-colors shrink-0 shadow-2xs gap-1.5 cursor-pointer",
                  canUndo
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20"
                    : "opacity-40 cursor-not-allowed text-muted-foreground border-border bg-background"
                )}
                aria-label="Retroceder última alteração (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Retroceder</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {canUndo ? (
                <div>
                  <p className="font-semibold text-xs">Retroceder (Ctrl+Z)</p>
                  {lastUndoDescription && (
                    <p className="text-[11px] text-muted-foreground max-w-xs">{lastUndoDescription}</p>
                  )}
                </div>
              ) : (
                <p className="text-xs">Nenhuma alteração para retroceder</p>
              )}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <ScheduleConfigIconButton className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shadow-2xs shrink-0 cursor-pointer" />

        <Button
          onClick={onCreateAppointment}
          className="h-8 px-2.5 sm:px-3 gap-1 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg font-bold text-xs tracking-wide shadow-xs transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Agendar</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0 shadow-2xs cursor-pointer"
              aria-label="Mais opções"
            >
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 p-1.5 rounded-2xl shadow-xl border border-border bg-popover text-popover-foreground"
          >
            <DropdownMenuItem
              className="rounded-xl gap-2 font-medium cursor-pointer"
              onClick={() => setIsRecurringOpen(true)}
            >
              <Repeat className="w-4 h-4 text-primary" />
              Agendamentos Recorrentes
            </DropdownMenuItem>
            <DropdownMenuItem
              className="rounded-xl gap-2 font-medium cursor-pointer"
              onClick={() => setIsPaidSessionsOpen(true)}
            >
              <Receipt className="w-4 h-4 text-emerald-600" />
              Sessões Pagas Hoje
            </DropdownMenuItem>
            <DropdownMenuItem className="rounded-xl gap-2 font-medium cursor-pointer">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Otimizar Agenda (AI)
            </DropdownMenuItem>
            <DropdownMenuItem
              className="rounded-xl gap-2 font-medium cursor-pointer"
              onClick={onToggleSelection}
            >
              <CheckSquare className="w-4 h-4 text-primary" />
              {isSelectionMode ? "Sair do modo seleção" : "Seleção em massa"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  // Mobile — versão compacta refinada
  const MobileToolbar = () => (
    <div className="flex flex-col gap-3 px-3 py-3 bg-background border-b border-border">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDateChange(getAdjustedToday())}
            className="h-8 px-2.5 rounded-lg font-semibold text-xs border-border text-foreground shadow-2xs"
          >
            Hoje
          </Button>

          <div className="flex items-center border border-border rounded-lg bg-background p-0.5 shadow-2xs">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleNavigate("prev")}
              aria-label="Período anterior"
              className="h-7 w-7 rounded-md"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div className="w-[1px] h-3 bg-border/70" />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => handleNavigate("next")}
              className="h-7 w-7 rounded-md"
              aria-label="Próximo período (Mobile)"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <div className="ml-1.5 mr-0.5 flex items-center">
              <StatusIndicator
                currentDate={currentDate}
                viewType={viewType}
                filters={filters}
              />
            </div>
          </div>

          <SmartDatePicker
            date={currentDate}
            onChange={(date) => date && onDateChange(date)}
            className="h-8 min-w-[110px] border-none bg-transparent font-bold text-xs px-1 capitalize"
            placeholder={format(currentDate, "MMM yyyy", { locale: ptBR })}
            enableManualInput={false}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            size="icon"
            onClick={onUndo}
            disabled={!canUndo}
            className={cn(
              "h-8 w-8 rounded-lg transition-colors shrink-0 shadow-2xs cursor-pointer",
              canUndo
                ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                : "opacity-40 cursor-not-allowed text-muted-foreground border-border bg-background"
            )}
            title={
              canUndo
                ? lastUndoDescription
                  ? `Retroceder: ${lastUndoDescription}`
                  : "Retroceder"
                : "Nenhuma alteração para retroceder"
            }
            aria-label="Retroceder última alteração"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </Button>
          <ScheduleConfigIconButton className="h-8 w-8 rounded-lg border border-border" />
          <Button
            onClick={onCreateAppointment}
            size="icon"
            className="h-8 w-8 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg shadow-xs"
            aria-label="Novo agendamento"
          >
            <Plus className="w-4 h-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg border-border"
                aria-label="Mais opções"
              >
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 p-1.5 rounded-2xl shadow-xl border border-border bg-popover text-popover-foreground"
            >
              <DropdownMenuItem
                className="rounded-xl gap-2 font-medium cursor-pointer"
                onClick={() => setIsRecurringOpen(true)}
              >
                <Repeat className="w-4 h-4 text-primary" />
                Agendamentos Recorrentes
              </DropdownMenuItem>
              <DropdownMenuItem
                className="rounded-xl gap-2 font-medium cursor-pointer"
                onClick={() => setIsPaidSessionsOpen(true)}
              >
                <Receipt className="w-4 h-4 text-emerald-600" />
                Sessões Pagas Hoje
              </DropdownMenuItem>
              <DropdownMenuItem className="rounded-xl gap-2 font-medium cursor-pointer">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Otimizar Agenda (AI)
              </DropdownMenuItem>
              <DropdownMenuItem
                className="rounded-xl gap-2 font-medium cursor-pointer"
                onClick={onToggleSelection}
              >
                <CheckSquare className="w-4 h-4 text-primary" />
                {isSelectionMode ? "Sair do modo seleção" : "Seleção em massa"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5 scrollbar-hide">
        {renderViewSwitcher({
          activeClassName: "bg-background text-foreground shadow-xs font-bold border border-border/60",
          idleClassName: "text-muted-foreground hover:text-foreground font-medium",
          containerClassName:
            "flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border/60 shadow-2xs whitespace-nowrap",
          buttonClassName: "h-7 px-3 rounded-lg text-xs font-semibold tracking-wide",
        })}
        <div className="ml-auto flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleTasks}
            title={showTasks ? "Ocultar tarefas na agenda" : "Mostrar tarefas na agenda"}
            className={cn(
              "h-7 px-2 rounded-lg font-semibold text-[11px] shadow-2xs transition-colors",
              showTasks
                ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400"
                : "border-border bg-background text-muted-foreground"
            )}
          >
            Tarefas {showTasks ? "ON" : "OFF"}
          </Button>
          <AdvancedFilters filters={filters} onChange={onFiltersChange} onClear={onClearFilters} />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {isMobile ? <MobileToolbar /> : <DesktopToolbar />}
      <PaidSessionsModal
        open={isPaidSessionsOpen}
        onOpenChange={setIsPaidSessionsOpen}
      />
      <RecurringManager
        open={isRecurringOpen}
        onOpenChange={setIsRecurringOpen}
        trigger={null}
      />
    </>
  );
};

