import React, { memo } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ArrowLeft,
  Zap,
  Eye,
  Save,
  Clock,
  Keyboard,
  MoreVertical,
  Loader2,
  Check,
  Sparkles,
  Mic,
  FileText,
  GraduationCap,
  UserCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type InternOption, INTERN_SELECT_NONE, INTERN_PLACEHOLDER } from "@/hooks/useInterns";
import {
  type TherapistOption,
  formatTherapistLabel,
  THERAPIST_SELECT_NONE,
  THERAPIST_PLACEHOLDER,
} from "@/hooks/useTherapists";
import { PatientHelpers } from "@/types";
import type { Patient, Appointment } from "@/types";
import { useAuth } from "@/hooks/useAuth";

interface EvolutionHeaderV3Props {
  patient: Patient;
  appointment: Appointment;
  treatmentDuration: string;
  evolutionStats: {
    totalEvolutions: number;
    completedGoals: number;
    totalGoals: number;
    avgGoalProgress: number;
    activePathologiesCount: number;
    totalMeasurements: number;
    completionRate: number;
  };
  onComplete: () => void;
  isSaving: boolean;
  isCompleting: boolean;
  autoSaveEnabled: boolean;
  toggleAutoSave: () => void;
  lastSavedAt: Date | null;
  saveError?: Error | null;
  onRetrySave?: () => void;
  offlineStatus?: {
    isOnline: boolean;
    pendingActions: number;
  };
  onShowTemplateModal: () => void;
  onShowKeyboardHelp: () => void;
  onShowAIScribe: () => void;
  sessionNumber?: number;
  onOpenHistoryDrawer?: () => void;
  onShowAISummary?: () => void;
  onCreatePreparationNote?: () => void;
  /** Fisioterapeutas da clínica; sem `onTherapistChange` o seletor não aparece. */
  therapists?: TherapistOption[];
  selectedTherapistId?: string;
  onTherapistChange?: (therapistId: string) => void;
  /** Estagiários da clínica; sem `onInternChange` o seletor não aparece. */
  interns?: InternOption[];
  selectedInternId?: string;
  onInternChange?: (internId: string) => void;
}

function getPatientInitials(patient: Patient): string {
  const name = PatientHelpers.getName(patient);
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "?";
}

export const EvolutionHeaderV3 = memo(
  ({
    patient,
    appointment,
    evolutionStats,
    onComplete,
    isSaving,
    isCompleting,
    autoSaveEnabled,
    toggleAutoSave,
    onShowTemplateModal,
    onShowKeyboardHelp,
    onShowAIScribe,
    sessionNumber = 1,
    onShowAISummary,
    onCreatePreparationNote,
    therapists = [],
    selectedTherapistId = "",
    onTherapistChange,
    interns = [],
    selectedInternId = "",
    onInternChange,
  }: EvolutionHeaderV3Props) => {
    const navigate = useNavigate();
    const { profile } = useAuth();
    const isEstagiario = profile?.role === "estagiario" || profile?.roles?.includes("estagiario");

    // Oculta fisioterapeutas inativos do dropdown, mantendo o responsavel
    // atual caso seja inativo (edicao de evolucao antiga).
    const visibleTherapists = React.useMemo(() => {
      const active = therapists.filter((t) => t.selectable !== false);
      const selected = therapists.find((t) => t.id === selectedTherapistId);
      if (selected && selected.selectable === false && !active.includes(selected)) {
        return [...active, selected];
      }
      return active;
    }, [therapists, selectedTherapistId]);

    // Data e horário do agendamento desta sessão.
    const sessionWhen = (() => {
      const a = appointment as any;
      const rawDate = a?.date ?? a?.appointment_date ?? a?.startTime ?? a?.start_time;
      const rawTime = a?.start_time ?? a?.startTime ?? a?.appointment_time ?? a?.time;
      let out = "";
      try {
        if (rawDate) {
          const ymd = String(rawDate).slice(0, 10);
          const d = /^\d{4}-\d{2}-\d{2}$/.test(ymd)
            ? new Date(`${ymd}T12:00:00`)
            : new Date(rawDate);
          if (!Number.isNaN(d.getTime())) out = format(d, "dd 'de' MMM 'de' yyyy", { locale: ptBR });
        }
        if (rawTime) out += `${out ? " · " : ""}${String(rawTime).slice(0, 5)}`;
      } catch {
        /* ignora datas inválidas */
      }
      return out;
    })();

    return (
      <div className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-2 border-b border-border bg-card shrink-0 min-h-[50px] overflow-x-auto no-scrollbar">
        {/* Voltar */}
        <button
          onClick={() => navigate("/agenda")}
          className="w-[30px] h-[30px] rounded-[10px] border border-border bg-card flex items-center justify-center cursor-pointer text-muted-foreground hover:bg-secondary transition-colors shrink-0"
          aria-label="Voltar para agenda"
        >
          <ArrowLeft className="w-[15px] h-[15px]" />
        </button>

        {/* Avatar Iniciais */}
        <div className="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] rounded-full bg-teal-50 text-teal-800 border border-teal-200/50 flex items-center justify-center font-extrabold text-[12px] sm:text-[13px] shrink-0">
          {getPatientInitials(patient)}
        </div>

        {/* Info Paciente */}
        <div className="flex flex-col gap-[1px] min-w-0 max-w-[160px] sm:max-w-[240px] md:max-w-[320px] lg:max-w-none">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <strong className="text-xs sm:text-[15px] tracking-tight whitespace-nowrap truncate text-slate-900">
              {PatientHelpers.getName(patient)}
            </strong>
            <span className="inline-flex px-[6px] sm:px-[9px] py-[1px] sm:py-[2px] rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/40 text-[8.5px] sm:text-[9.5px] font-extrabold tracking-wider shrink-0">
              #{sessionNumber}
            </span>
          </div>
          <div className="text-[10px] sm:text-[11px] text-muted-foreground font-semibold tabular-nums truncate">
            {sessionNumber}ª sessão · {evolutionStats.totalEvolutions} evoluções
            {sessionWhen && (
              <span className="ml-1 hidden md:inline-flex items-center gap-1 text-slate-600">
                <span className="text-muted-foreground/50">·</span>
                <Clock className="h-3 w-3" />
                {sessionWhen}
              </span>
            )}
          </div>
        </div>

        {/* Ações da Direita */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Fisioterapeuta responsável — visível a partir de telas médias (lg) */}
          {onTherapistChange && (
            <div className="hidden lg:flex">
              <Select
                value={selectedTherapistId || THERAPIST_SELECT_NONE}
                onValueChange={(v) => onTherapistChange(v === THERAPIST_SELECT_NONE ? "" : v)}
              >
                <SelectTrigger
                  aria-label="Selecionar fisioterapeuta responsável"
                  className="h-[30px] w-[140px] xl:w-[180px] rounded-[14px] border-border bg-card text-[11px] xl:text-[12px] font-semibold text-slate-600 shadow-none"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <UserCog className="h-3.5 w-3.5 text-brand-blue shrink-0" />
                    <SelectValue placeholder={THERAPIST_PLACEHOLDER} />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={THERAPIST_SELECT_NONE}>{THERAPIST_PLACEHOLDER}</SelectItem>
                  {visibleTherapists.map((t) => (
                    <SelectItem
                      key={t.id}
                      value={t.id}
                      disabled={t.selectable === false}
                      className="text-[12px] font-medium"
                    >
                      {formatTherapistLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Estagiário que executa o atendimento — visível em telas amplas (xl) */}
          {onInternChange && (
            <div className="hidden xl:flex">
              <Select
                value={selectedInternId || INTERN_SELECT_NONE}
                onValueChange={(v) => onInternChange(v === INTERN_SELECT_NONE ? "" : v)}
              >
                <SelectTrigger
                  aria-label="Selecionar estagiário"
                  className="h-[30px] w-[130px] 2xl:w-[160px] rounded-[14px] border-border bg-card text-[11px] xl:text-[12px] font-semibold text-slate-600 shadow-none"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <GraduationCap className="h-3.5 w-3.5 text-brand-blue shrink-0" />
                    <SelectValue placeholder={INTERN_PLACEHOLDER} />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={INTERN_SELECT_NONE}>{INTERN_PLACEHOLDER}</SelectItem>
                  {interns.map((i) => (
                    <SelectItem
                      key={i.id}
                      value={i.id}
                      disabled={i.selectable === false}
                      className="text-[12px] font-medium"
                    >
                      {i.selectable === false ? `${i.name} — inativo` : i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button
            onClick={onShowAIScribe}
            variant="outline"
            title="Ditar evolução por voz (Voice Scribe)"
            className="h-[30px] px-2 sm:px-3 rounded-[14px] border-border text-xs sm:text-[13px] font-semibold text-brand-blue hover:bg-brand-blue/10 transition-colors shrink-0"
          >
            <Mic className="w-3.5 h-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">DITAR</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="w-[30px] h-[30px] rounded-[10px] border border-border bg-card flex items-center justify-center cursor-pointer text-muted-foreground hover:bg-secondary transition-colors shrink-0"
                title="Mais ações"
              >
                <MoreVertical className="w-[15px] h-[15px]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={onShowTemplateModal}>
                <Zap className="h-4 w-4 mr-2" />
                Aplicar template
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate(`/patients/${patient.id}`)}>
                <Eye className="h-4 w-4 mr-2" />
                Ver perfil do paciente
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onShowKeyboardHelp}>
                <Keyboard className="h-4 w-4 mr-2" />
                Atalhos de teclado
              </DropdownMenuItem>
              {onShowAISummary ? (
                <DropdownMenuItem onClick={onShowAISummary}>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Gerar resumo com IA
                </DropdownMenuItem>
              ) : null}
              {onCreatePreparationNote ? (
                <DropdownMenuItem onClick={onCreatePreparationNote}>
                  <FileText className="h-4 w-4 mr-2" />
                  Criar nota preparatória
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={autoSaveEnabled}
                onCheckedChange={() => toggleAutoSave()}
              >
                <Save className="h-4 w-4 mr-2" />
                Auto-salvar
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            onClick={onComplete}
            disabled={isSaving || isCompleting}
            title={
              isEstagiario
                ? "Salvar e submeter evolução para revisão do fisioterapeuta responsável"
                : "Concluir atendimento e salvar evolução"
            }
            className="h-[30px] px-2.5 sm:px-4 rounded-[14px] bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs sm:text-[13px] tracking-wider transition-all shrink-0 cursor-pointer"
          >
            {isCompleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin sm:mr-1.5" />
            ) : (
              <Check className="w-3.5 h-3.5 sm:mr-1.5" />
            )}
            <span className="hidden xs:inline">
              {isEstagiario ? "SUBMETER P/ REVISÃO" : "CONCLUIR"}
            </span>
          </Button>
        </div>
      </div>
    );
  },
);

EvolutionHeaderV3.displayName = "EvolutionHeaderV3";
