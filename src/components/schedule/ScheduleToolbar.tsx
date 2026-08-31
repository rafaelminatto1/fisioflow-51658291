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
  Search,
  Sparkles,
  X,
} from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SmartDatePicker } from "@/components/ui/smart-date-picker";
import { useIsMobile } from "@/hooks/use-mobile";
import { getAdjustedToday } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { AdvancedFilters } from "./AdvancedFilters";
import type { TherapistSummary } from "@/types/workers";
import { ScheduleConfigIconButton } from "./ScheduleConfigButton";
import { RecurringManager } from "./RecurringManager";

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
  };
  onFiltersChange: (filters: { status: string[]; types: string[]; therapists: string[] }) => void;
  onClearFilters: () => void;
  patientFilter: string;
  onPatientFilterChange: (value: string) => void;
  therapists?: TherapistSummary[];
  onCancelAllToday?: () => void;
  showTasks: boolean;
  onToggleTasks: () => void;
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
}) => {
  const isMobile = useIsMobile();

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
        return format(currentDate, "d 'de' MMMM yyyy", { locale: ptBR });
      case "week": {
        const weekStart = startOfWeek(currentDate, { locale: ptBR, weekStartsOn: 1 });
        const weekEnd = endOfWeek(currentDate, { locale: ptBR, weekStartsOn: 1 });
        if (weekStart.getMonth() === weekEnd.getMonth()) {
          return `${format(weekStart, "d", { locale: ptBR })} - ${format(weekEnd, "d 'de' MMM yyyy", { locale: ptBR })}`;
        }
        return `${format(weekStart, "d MMM", { locale: ptBR })} - ${format(weekEnd, "d MMM yyyy", { locale: ptBR })}`;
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
    <div className="flex items-center justify-between gap-2 px-3 py-1 border-b border-border bg-background/95 sticky top-0 z-40 overflow-x-auto no-scrollbar">
      {/* Esquerda: navegação de data */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDateChange(getAdjustedToday())}
          className="h-7 px-2 rounded-lg font-bold text-[9px] uppercase tracking-widest shadow-xs"
        >
          Hoje
        </Button>

        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("prev")}
            className="h-7 w-7 p-0 rounded-md hover:bg-muted/80 transition-colors"
            aria-label="Período anterior"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("next")}
            className="h-7 w-7 p-0 rounded-md hover:bg-muted/80 transition-colors"
            aria-label="Próximo período"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="whitespace-nowrap min-w-fit">
          <SmartDatePicker
            date={currentDate}
            onChange={(date) => date && onDateChange(date)}
            className="h-7 px-1.5 border-none bg-transparent hover:bg-muted/50 font-bold text-xs tracking-tight capitalize transition-colors whitespace-nowrap"
            placeholder={formattedDateRange}
            enableManualInput={false}
          />
        </div>
      </div>

      {/* Centro: seletor de visão */}
      <div className="flex justify-center shrink-0">
        {renderViewSwitcher({
          activeClassName: "bg-primary text-primary-foreground shadow-xs",
          idleClassName: "text-muted-foreground hover:text-foreground hover:bg-background/50",
          containerClassName:
            "flex items-center gap-0.5 bg-muted/50 p-0.5 rounded-lg border border-border/50",
          buttonClassName:
            "h-6 px-2.5 rounded-md font-bold text-[9px] uppercase tracking-widest transition-all",
        })}
      </div>

      {/* Direita: busca + ações */}
      <div className="flex items-center gap-1 shrink-0">
        <div className="relative w-[140px] lg:w-[180px] hidden md:block">
          <Input
            id="agenda-patient-search"
            name="agendaPatientSearch"
            value={patientFilter}
            onChange={(event) => onPatientFilterChange(event.target.value)}
            placeholder="Buscar paciente"
            aria-label="Buscar paciente"
            className="h-7 text-xs pr-7 bg-muted/30 focus-visible:bg-background transition-colors"
          />
          {patientFilter ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onPatientFilterChange("")}
              aria-label="Limpar busca de paciente"
              className="absolute right-0.5 top-1/2 h-6 w-6 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          ) : (
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          )}
        </div>

        <Button
          variant="outline"
          onClick={onToggleTasks}
          title={showTasks ? "Ocultar tarefas na agenda" : "Mostrar tarefas na agenda"}
          className={cn(
            "h-7 px-2 rounded-lg font-bold text-[9px] uppercase tracking-widest shadow-xs transition-colors hidden sm:flex",
            showTasks
              ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
              : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
          )}
        >
          Tarefas {showTasks ? "on" : "off"}
        </Button>

        <AdvancedFilters
          filters={filters}
          onChange={onFiltersChange}
          onClear={onClearFilters}
          therapists={therapists}
        />

        <ScheduleConfigIconButton className="h-7 w-7 rounded-lg border border-border/50 bg-background/50 text-muted-foreground hover:bg-muted hover:text-primary transition-colors shadow-xs" />

        <RecurringManager />

        <Button
          onClick={onCreateAppointment}
          className="h-7 px-2.5 gap-1 bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground rounded-lg font-bold text-[10px] uppercase tracking-widest ml-0.5 shadow-xs hover:shadow-sm transition-all"
        >
          <Plus className="w-3 h-3" />
          <span className="hidden sm:inline">Agendar</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-lg"
              aria-label="Mais opções"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 p-2 rounded-2xl shadow-xl border border-border"
          >
            <DropdownMenuItem className="rounded-xl gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Otimizar Agenda (AI)
            </DropdownMenuItem>
            <DropdownMenuItem className="rounded-xl gap-2 font-medium" onClick={onToggleSelection}>
              <CheckSquare className="w-4 h-4 text-primary" />
              {isSelectionMode ? "Sair do modo seleção" : "Seleção em massa"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  // Mobile — versão compacta
  const MobileToolbar = () => (
    <div className="flex flex-col gap-4 px-4 py-4 bg-background border-b border-border">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDateChange(getAdjustedToday())}
            className="h-8 px-3 rounded-lg font-bold text-[10px] uppercase tracking-widest"
          >
            Hoje
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("prev")}
            aria-label="Período anterior"
            className="h-9 w-9 rounded-xl border border-border"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <SmartDatePicker
            date={currentDate}
            onChange={(date) => date && onDateChange(date)}
            className="h-9 min-w-[120px] border-none bg-transparent font-black text-sm px-1 capitalize"
            placeholder={format(currentDate, "MMM yyyy", { locale: ptBR })}
            enableManualInput={false}
          />

          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleNavigate("next")}
            className="h-9 w-9 rounded-xl border border-border"
            aria-label="Próximo período (Mobile)"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <ScheduleConfigIconButton className="h-9 w-9 rounded-xl border border-border" />
          <Button
            onClick={onCreateAppointment}
            size="icon"
            className="h-10 w-10 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-md"
          >
            <Plus className="w-6 h-6" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {renderViewSwitcher({
          activeClassName: "bg-primary text-primary-foreground shadow-sm",
          idleClassName:
            "bg-background text-muted-foreground border border-border hover:text-foreground",
          containerClassName: "flex items-center gap-1.5 whitespace-nowrap",
          buttonClassName: "h-8 px-3 rounded-lg font-bold text-[10px] uppercase tracking-widest",
        })}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            onClick={onToggleTasks}
            title={showTasks ? "Ocultar tarefas na agenda" : "Mostrar tarefas na agenda"}
            className={cn(
              "h-8 px-3 rounded-lg font-bold text-[10px] uppercase tracking-widest transition-colors",
              showTasks
                ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"
            )}
          >
            Tarefas {showTasks ? "on" : "off"}
          </Button>
          <AdvancedFilters filters={filters} onChange={onFiltersChange} onClear={onClearFilters} />
        </div>
      </div>
    </div>
  );

  return isMobile ? <MobileToolbar /> : <DesktopToolbar />;
};
