import React from "react";
import { UseFormReturn } from "react-hook-form";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { type Patient } from "@/types";
import { type AppointmentFormData, type RecurringConfig } from "@/types/appointment";
import { type TherapistOption } from "@/hooks/useTherapists";
import { AppointmentInfoTab } from "./AppointmentInfoTab";
import { AppointmentOptionsTab } from "./AppointmentOptionsTab";
import { type AppointmentModalProps } from "./index";

interface AppointmentModalContentProps {
  methods: UseFormReturn<AppointmentFormData>;
  currentMode: "create" | "edit" | "view";
  patients: Patient[];
  patientsLoading: boolean;
  defaultPatientId?: AppointmentModalProps["defaultPatientId"];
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
  therapists: TherapistOption[];
  therapistsLoading: boolean;
  selectedEquipments: any[];
  setSelectedEquipments: (equipments: any[]) => void;
  recurringConfig: RecurringConfig;
  setRecurringConfig: (config: RecurringConfig) => void;
  reminders: any[];
  setReminders: (reminders: any[]) => void;
  onDuplicate: () => void;
  onSubmitAppointment: (data: AppointmentFormData, recurring: RecurringConfig) => void;
  paymentLegacy?: boolean;
  /** Equipamentos, lembretes e sala — fora do fluxo principal, em diálogo próprio. */
  optionsOpen: boolean;
  setOptionsOpen: (open: boolean) => void;
  recurrenceGroupId?: string | null;
}

export const AppointmentModalContent: React.FC<AppointmentModalContentProps> = ({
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
  selectedEquipments,
  setSelectedEquipments,
  recurringConfig,
  setRecurringConfig,
  reminders,
  setReminders,
  onDuplicate,
  onSubmitAppointment,
  paymentLegacy,
  optionsOpen,
  setOptionsOpen,
  recurrenceGroupId,
}) => {
  const { handleSubmit } = methods;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <form
        id="appointment-form"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit(
            (data) => onSubmitAppointment(data, recurringConfig),
            (errors) => {
              console.error("Form validation errors", errors);
              toast({
                variant: "destructive",
                title: "Erro no formulário",
                description: "Verifique os campos obrigatórios do formulário",
              });
            },
          )(e);
        }}
        className="px-5 py-4 sm:px-6"
      >
        <AppointmentInfoTab
          methods={methods}
          currentMode={currentMode}
          patients={patients}
          patientsLoading={patientsLoading}
          defaultPatientId={defaultPatientId}
          onQuickPatientCreate={onQuickPatientCreate}
          lastCreatedPatient={lastCreatedPatient}
          normalizedAppointmentPatientName={normalizedAppointmentPatientName}
          selectedPatientName={selectedPatientName}
          timeSlots={timeSlots}
          isCalendarOpen={isCalendarOpen}
          setIsCalendarOpen={setIsCalendarOpen}
          getMinCapacityForInterval={getMinCapacityForInterval}
          conflictCount={conflictCount}
          onAutoSchedule={onAutoSchedule}
          therapists={therapists}
          therapistsLoading={therapistsLoading}
          paymentLegacy={paymentLegacy}
          recurringConfig={recurringConfig}
          setRecurringConfig={setRecurringConfig}
          recurrenceGroupId={recurrenceGroupId}
        />
      </form>

      <Dialog open={optionsOpen} onOpenChange={setOptionsOpen}>
        <DialogContent className="max-h-[85vh] max-w-[560px] overflow-y-auto rounded-[20px] border-slate-200">
          <DialogTitle className="text-[17px] font-bold tracking-tight text-slate-800">
            Mais opções da sessão
          </DialogTitle>
          <AppointmentOptionsTab
            currentMode={currentMode}
            disabled={currentMode === "view"}
            selectedEquipments={selectedEquipments}
            setSelectedEquipments={setSelectedEquipments}
            recurringConfig={recurringConfig}
            setRecurringConfig={setRecurringConfig}
            reminders={reminders}
            setReminders={setReminders}
            onDuplicate={onDuplicate}
            showRecurring={false}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};
