import React from "react";
import { UseFormReturn } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MagicTextarea } from "@/components/ai/MagicTextarea";
import { cn } from "@/lib/utils";
import { useStatusConfig } from "@/hooks/useStatusConfig";
import {
  formatTherapistLabel,
  THERAPIST_SELECT_NONE,
  THERAPIST_PLACEHOLDER,
} from "@/hooks/useTherapists";
import { useInterns, INTERN_SELECT_NONE, INTERN_PLACEHOLDER } from "@/hooks/useInterns";
import { type Patient } from "@/types";
import { type AppointmentFormData } from "@/types/appointment";
import { AppointmentDateTimeSection } from "../AppointmentDateTimeSection";
import { AppointmentPatientSelectionSection } from "../AppointmentPatientSelectionSection";
import { AppointmentPaymentTab } from "../AppointmentPaymentTab";

interface AppointmentInfoTabProps {
  methods: UseFormReturn<AppointmentFormData>;
  /** Atendimento veio do sistema antigo, que nao registrava pagamento. */
  paymentLegacy?: boolean;
  currentMode: "create" | "edit" | "view";
  patients: Patient[];
  patientsLoading: boolean;
  defaultPatientId?: string;
  onQuickPatientCreate: (searchTerm: string) => void;
  lastCreatedPatient: { id: string; name: string } | null;
  normalizedAppointmentPatientName: string;
  selectedPatientName: string;
  timeSlots: string[];
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  getMinCapacityForInterval: (day: number, time: string, duration: number) => number;
  conflictCount: number;
  onAutoSchedule: () => void;
  therapists: any[];
  therapistsLoading: boolean;
  isNotesExpanded: boolean;
  setIsNotesExpanded: (expanded: boolean) => void;
}

/** Bloco de conteúdo com título discreto — superfície sólida, sem transparências. */
const Section = ({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={cn("rounded-xl border border-slate-200 bg-white p-4", className)}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="mb-1.5 block text-xs font-medium text-slate-500">{children}</span>
);

export const AppointmentInfoTab: React.FC<AppointmentInfoTabProps> = ({
  methods,
  currentMode,
  patients,
  patientsLoading,
  defaultPatientId,
  onQuickPatientCreate,
  lastCreatedPatient,
  normalizedAppointmentPatientName,
  selectedPatientName,
  timeSlots,
  isCalendarOpen,
  setIsCalendarOpen,
  getMinCapacityForInterval,
  conflictCount,
  onAutoSchedule,
  therapists,
  therapistsLoading,
  paymentLegacy,
}) => {
  const { statusConfig, allStatuses } = useStatusConfig();
  const { interns, isLoading: internsLoading } = useInterns();
  const { setValue, watch } = methods;

  const watchedPatientId = watch("patient_id");
  const watchedDateStr = watch("appointment_date");
  const watchedTime = watch("appointment_time");
  const watchedDuration = watch("duration");
  const watchedStatus = watch("status") || "agendado";

  const watchPaymentStatus = watch("payment_status");
  const watchPaymentMethod = watch("payment_method");
  const watchPaymentAmount = watch("payment_amount");

  const isViewMode = currentMode === "view";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* ── Coluna esquerda: quem e quando ── */}
      <div className="space-y-4">
        <Section title="Paciente">
          <AppointmentPatientSelectionSection
            patients={patients}
            isLoading={patientsLoading}
            disabled={isViewMode || currentMode === "edit" || !!defaultPatientId}
            onCreateNew={onQuickPatientCreate}
            inline={true}
            fallbackPatientName={
              lastCreatedPatient?.id === watchedPatientId
                ? lastCreatedPatient.name
                : normalizedAppointmentPatientName?.trim()
                  ? normalizedAppointmentPatientName
                  : selectedPatientName || undefined
            }
            fallbackDescription={
              lastCreatedPatient?.id === watchedPatientId ? "Recém-cadastrado" : undefined
            }
          />
        </Section>

        <Section title="Agendamento">
          <AppointmentDateTimeSection
            disabled={isViewMode}
            timeSlots={timeSlots}
            isCalendarOpen={isCalendarOpen}
            setIsCalendarOpen={setIsCalendarOpen}
            getMinCapacityForInterval={getMinCapacityForInterval}
            conflictCount={conflictCount}
            watchedDateStr={watchedDateStr}
            watchedTime={watchedTime}
            watchedDuration={watchedDuration}
            onAutoSchedule={onAutoSchedule}
          />

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Profissional</FieldLabel>
              <Select
                value={watch("therapist_id") || THERAPIST_SELECT_NONE}
                onValueChange={(value) =>
                  setValue("therapist_id", value === THERAPIST_SELECT_NONE ? "" : value)
                }
                disabled={isViewMode || therapistsLoading}
              >
                <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white text-sm text-slate-700 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                  <SelectValue
                    placeholder={therapistsLoading ? "Carregando..." : THERAPIST_PLACEHOLDER}
                  />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  <SelectItem value={THERAPIST_SELECT_NONE} className="text-sm">
                    {THERAPIST_PLACEHOLDER}
                  </SelectItem>
                  {therapists.map((t) => (
                    <SelectItem
                      key={t.id}
                      value={t.id}
                      disabled={t.selectable === false}
                      className="text-sm"
                    >
                      {formatTherapistLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <FieldLabel>Estagiário</FieldLabel>
              <Select
                value={watch("intern_id") || INTERN_SELECT_NONE}
                onValueChange={(value) =>
                  setValue("intern_id", value === INTERN_SELECT_NONE ? "" : value)
                }
                disabled={isViewMode || internsLoading}
              >
                <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white text-sm text-slate-700 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                  <SelectValue placeholder={internsLoading ? "Carregando..." : INTERN_PLACEHOLDER} />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  <SelectItem value={INTERN_SELECT_NONE} className="text-sm">
                    {INTERN_PLACEHOLDER}
                  </SelectItem>
                  {interns.map((i) => (
                    <SelectItem
                      key={i.id}
                      value={i.id}
                      disabled={i.selectable === false}
                      className="text-sm"
                    >
                      {i.selectable === false ? `${i.name} — inativo` : i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <FieldLabel>Status</FieldLabel>
              <Select
                value={watchedStatus}
                onValueChange={(value) => setValue("status", value as AppointmentFormData["status"])}
                disabled={isViewMode}
              >
                <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white text-sm text-slate-700 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                  <SelectValue placeholder="Selecione o status" />
                </SelectTrigger>
                <SelectContent className="max-h-[280px] rounded-lg border-slate-200">
                  {allStatuses.map((key) => {
                    const config = statusConfig[key] || statusConfig.agendado;
                    return (
                      <SelectItem key={key} value={key} className="text-sm">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: (config as any).color }}
                          />
                          <span className="text-slate-700">{config.label}</span>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Section>
      </div>

      {/* ── Coluna direita: financeiro e observações ── */}
      <div className="space-y-4">
        <Section title="Financeiro">
          <AppointmentPaymentTab
            disabled={isViewMode}
            watchPaymentStatus={watchPaymentStatus || "pending"}
            watchPaymentMethod={watchPaymentMethod || ""}
            watchPaymentAmount={watchPaymentAmount || 0}
            patientId={watchedPatientId}
            patientName={selectedPatientName}
            paymentLegacy={paymentLegacy}
          />
        </Section>

        <Section
          title="Observações"
          action={
            <span className="text-[11px] text-slate-400">
              {watch("notes")?.length || 0} caracteres
            </span>
          }
        >
          <MagicTextarea
            value={watch("notes") || ""}
            onValueChange={(val) => setValue("notes", val)}
            placeholder="Detalhes importantes, queixas ou condutas..."
            rows={3}
            disabled={isViewMode}
            className="min-h-[84px] resize-none rounded-lg border-slate-200 bg-white text-sm leading-relaxed placeholder:text-slate-400 focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-500/20"
          />
        </Section>
      </div>
    </div>
  );
};
