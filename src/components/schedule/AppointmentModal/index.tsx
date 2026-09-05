import React from "react";
import { FormProvider } from "react-hook-form";
import { CustomModal } from "@/components/ui/custom-modal";
import { useTherapists, type TherapistOption } from "@/hooks/useTherapists";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganizations } from "@/hooks/useOrganizations";
import { useActivePatients } from "@/hooks/patients/usePatients";
import type { Patient } from "@/types";
import { useAppointments } from "@/hooks/useAppointments";
import { useScheduleCapacity } from "@/hooks/useScheduleCapacity";
import { type AppointmentBase } from "@/types/appointment";
import { useIsMobile } from "@/hooks/use-mobile";
import { useScheduleSettings } from "@/hooks/useScheduleSettings";

import { AppointmentModalHeader } from "./AppointmentModalHeader";
import { AppointmentModalContent } from "./AppointmentModalContent";
import { AppointmentModalFooterActions } from "./AppointmentModalFooterActions";
import { AppointmentModalAuxDialogs } from "./AppointmentModalAuxDialogs";
import { AppointmentSeriesDialog } from "./AppointmentSeriesDialog";
import { useAppointmentModalState } from "./hooks/useAppointmentModalState";
import { useAppointmentForm } from "./hooks/useAppointmentForm";
import { useAppointmentModalLogic } from "./hooks/useAppointmentModalLogic";

export interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment?: AppointmentBase | null;
  defaultDate?: Date;
  defaultTime?: string;
  defaultPatientId?: string;
  mode?: "create" | "edit" | "view";
  therapists?: TherapistOption[];
  patients?: Patient[];
  onSuccess?: (appointment: AppointmentBase) => void;
}

const getAppointmentPatientName = (appointment?: any) =>
  appointment?.patientName ||
  appointment?.patient_name ||
  appointment?.patient?.full_name ||
  appointment?.patient?.name ||
  "";

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  isOpen,
  onClose,
  appointment,
  defaultDate,
  defaultTime,
  defaultPatientId,
  mode: initialMode = "create",
  therapists: externalTherapists = [],
  patients: externalPatients = [],
  onSuccess: _onSuccess,
}) => {
  const isMobile = useIsMobile();
  const { user } = useAuth();
  const { currentOrganization } = useOrganizations();

  // Use external props if available, otherwise fallback to hooks (for backward compatibility if needed)
  //
  // O `enabled` segue o mesmo criterio ja usado para pacientes logo abaixo:
  // quando a lista chega por prop (o caso da agenda, que carrega os
  // profissionais junto do resto da tela), buscar de novo e desperdicio.
  //
  // Mais importante que o fetch extra: `therapistsLoading` alimenta o
  // `disabled` do Select. Preso ao hook, o campo ficava desabilitado e travado
  // em "Carregando..." enquanto uma requisicao redundante nao resolvia -- e
  // `useTherapists` tenta 2 vezes com backoff de ate 5s. Com a lista externa em
  // maos, nao ha o que esperar.
  const hasExternalTherapists = externalTherapists.length > 0;
  const { therapists: hookTherapists = [], isLoading: hookTherapistsLoading } = useTherapists({
    enabled: isOpen && !hasExternalTherapists,
  });
  const therapists = hasExternalTherapists ? externalTherapists : hookTherapists;
  const therapistsLoading = hasExternalTherapists ? false : hookTherapistsLoading;

  const { data: hookPatients, isLoading: patientsLoading } = useActivePatients({
    enabled: isOpen && externalPatients.length === 0,
    organizationId: currentOrganization?.id,
  }) as { data: Patient[] | undefined; isLoading: boolean };
  const activePatients = externalPatients.length > 0 ? externalPatients : hookPatients || [];
  const { data: appointments = [] } = useAppointments({
    enabled: isOpen,
    enableRealtime: false,
  });
  const { getMinCapacityForInterval } = useScheduleCapacity();

  const state = useAppointmentModalState({ initialMode });
  const {
    currentMode,
    setCurrentMode,
    isCalendarOpen,
    setIsCalendarOpen,
    recurringConfig,
    conflictCheck,
    quickPatientModalOpen,
    setQuickPatientModalOpen,
    suggestedPatientName,
    setSuggestedPatientName,
    lastCreatedPatient,
    setLastCreatedPatient,
    selectedEquipments,
    setSelectedEquipments,
    reminders,
    setReminders,
    duplicateDialogOpen,
    setDuplicateDialogOpen,
    capacityDialogOpen,
    setCapacityDialogOpen,
    pendingFormData,
    setPendingFormData,
    pendingRecurringConfig,
    setPendingRecurringConfig,
    waitlistQuickAddOpen,
    setWaitlistQuickAddOpen,
    proximityConflicts,
    setProximityConflicts,
    proximityDialogOpen,
    setProximityDialogOpen,
  } = state;

  // Pre-seleciona o usuario logado APENAS se ele for um fisioterapeuta que a
  // lista oferece. `user.uid` sozinho nao serve: um admin (ou qualquer perfil
  // que nao atende) tem uid que nao existe entre as opcoes, e o Select entao
  // ficava com um valor invalido -- `therapists.find()` nao achava nada e o
  // campo aparecia VAZIO desde a abertura, sem nem o placeholder fazer sentido.
  const effectiveTherapistId = React.useMemo(() => {
    const uid = user?.uid;
    if (!uid) return "";
    const eu = therapists.find((t: { id?: string }) => t?.id === uid);
    return eu && (eu as { selectable?: boolean }).selectable !== false ? uid : "";
  }, [user?.uid, therapists]);

  const form = useAppointmentForm({
    appointment,
    defaultDate,
    defaultTime,
    defaultPatientId,
    onClose,
    onOpenCapacityDialog: (data, check) => {
      setPendingFormData(data);
      state.setConflictCheck(check);
      setCapacityDialogOpen(true);
    },
    onOpenProximityDialog: (data, config, conflicts) => {
      setPendingFormData(data);
      setPendingRecurringConfig(config);
      setProximityConflicts(conflicts);
      setProximityDialogOpen(true);
    },
    onConflictCheckChange: state.setConflictCheck,
    appointments,
    effectiveTherapistId,
  });

  const {
    methods,
    handleSave,
    handleDelete,
    handleDuplicate,
    isCreating,
    isUpdating,
    getInitialFormData,
    persistAppointment,
    scheduleOnlyRef,
  } = form;
  const { setValue, watch } = methods;

  const logic = useAppointmentModalLogic({
    isOpen,
    appointment,
    defaultDate,
    defaultTime,
    defaultPatientId,
    initialMode,
    appointments,
    activePatients: activePatients || [],
    getInitialFormData,
    state,
    persistAppointment,
    methods,
  });

  const { watchedDate, timeSlots, selectedPatientName, handleScheduleAnyway } = logic;

  const watchedStatus = watch("status");
  const [optionsOpen, setOptionsOpen] = React.useState(false);

  // O aviso do rodapé só pode prometer o que o servidor de fato faz: a fila
  // envia a confirmação quando o paciente tem telefone E a clínica não
  // desligou o toggle em Configurações → Políticas.
  const { notificationSettings } = useScheduleSettings();
  const watchedPatientId = watch("patient_id");
  const pacienteDaVez = (activePatients || []).find((p) => p.id === watchedPatientId);
  const whatsappConfirmation = React.useMemo(() => {
    if (currentMode !== "create") return null;
    if (!notificationSettings) return null;
    if (notificationSettings.send_confirmation_whatsapp === false) return "desligada" as const;
    if (!watchedPatientId) return null;
    return pacienteDaVez?.phone ? ("sera-enviada" as const) : ("sem-telefone" as const);
  }, [currentMode, notificationSettings, watchedPatientId, pacienteDaVez]);

  // Sessão que veio de uma recorrência: excluir e salvar passam pelo diálogo de
  // escopo (só esta / esta e as futuras / toda a série) antes de agir.
  const recurrenceGroupId = (appointment as any)?.recurrence_group_id as string | undefined;
  const [seriesAction, setSeriesAction] = React.useState<"edit" | "delete" | null>(null);
  /** Ligado quando o usuário já escolheu "só esta sessão" — evita reabrir o diálogo. */
  const skipSeriesPromptRef = React.useRef(false);
  const seriesDate =
    typeof appointment?.date === "string"
      ? String(appointment.date).slice(0, 10)
      : appointment?.date instanceof Date
        ? appointment.date.toISOString().slice(0, 10)
        : "";

  const handleConfirmProximity = React.useCallback(async () => {
    if (!pendingFormData) return;
    const config = pendingRecurringConfig || recurringConfig;
    setProximityDialogOpen(false);
    await handleSave(pendingFormData, config, true);
  }, [pendingFormData, pendingRecurringConfig, recurringConfig, handleSave, setProximityDialogOpen]);

  return (
    <FormProvider {...methods}>
      <CustomModal
        open={isOpen}
        onOpenChange={(open) => !open && onClose()}
        isMobile={isMobile}
        contentClassName="max-w-4xl"
        hideCloseButton
      >
        <AppointmentModalHeader currentMode={currentMode} onClose={onClose} />

        <AppointmentModalContent
          optionsOpen={optionsOpen}
          setOptionsOpen={setOptionsOpen}
          recurrenceGroupId={recurrenceGroupId}
          methods={methods}
          currentMode={currentMode}
          patients={activePatients || []}
          patientsLoading={patientsLoading}
          defaultPatientId={defaultPatientId}
          onQuickPatientCreate={(searchTerm) => {
            setSuggestedPatientName(searchTerm);
            setQuickPatientModalOpen(true);
          }}
          lastCreatedPatient={lastCreatedPatient}
          normalizedAppointmentPatientName={getAppointmentPatientName(appointment)}
          selectedPatientName={selectedPatientName}
          timeSlots={timeSlots}
          isCalendarOpen={isCalendarOpen}
          setIsCalendarOpen={setIsCalendarOpen}
          getMinCapacityForInterval={getMinCapacityForInterval}
          conflictCount={conflictCheck?.totalConflictCount || 0}
          therapists={therapists}
          therapistsLoading={therapistsLoading}
          selectedEquipments={selectedEquipments}
          setSelectedEquipments={setSelectedEquipments}
          recurringConfig={recurringConfig}
          setRecurringConfig={state.setRecurringConfig}
          reminders={reminders}
          setReminders={setReminders}
          onDuplicate={() => setDuplicateDialogOpen(true)}
          onSubmitAppointment={(data, recurring) => {
            if (recurrenceGroupId && currentMode === "edit" && !skipSeriesPromptRef.current) {
              setSeriesAction("edit");
              return;
            }
            skipSeriesPromptRef.current = false;
            handleSave(data, recurring);
          }}
          paymentLegacy={Boolean((appointment as any)?.payment_legacy)}
        />

        <AppointmentModalFooterActions
          currentMode={currentMode}
          isCreating={isCreating}
          isUpdating={isUpdating}
          watchedStatus={watchedStatus}
          onClose={onClose}
          onDelete={() => (recurrenceGroupId ? setSeriesAction("delete") : handleDelete())}
          onEdit={() => setCurrentMode("edit")}
          isSeries={Boolean(recurrenceGroupId)}
          onOpenOptions={() => setOptionsOpen(true)}
          whatsappConfirmation={whatsappConfirmation}
          onSave={() => {
            scheduleOnlyRef.current = false;
          }}
          onScheduleOnly={() => {
            scheduleOnlyRef.current = true;
            methods.handleSubmit((data) => handleSave(data, recurringConfig))();
          }}
          isMobile={isMobile}
          hasAppointment={!!appointment}
        />

        <AppointmentModalAuxDialogs
          appointment={appointment}
          quickPatientModalOpen={quickPatientModalOpen}
          setQuickPatientModalOpen={setQuickPatientModalOpen}
          suggestedPatientName={suggestedPatientName}
          setSuggestedPatientName={setSuggestedPatientName}
          setValue={setValue}
          setLastCreatedPatient={setLastCreatedPatient}
          duplicateDialogOpen={duplicateDialogOpen}
          setDuplicateDialogOpen={setDuplicateDialogOpen}
          onDuplicate={handleDuplicate}
          capacityDialogOpen={capacityDialogOpen}
          setCapacityDialogOpen={setCapacityDialogOpen}
          conflictCheck={conflictCheck}
          watchedDate={watchedDate}
          watch={watch}
          getMinCapacityForInterval={getMinCapacityForInterval}
          onAddToWaitlist={() => {
            setCapacityDialogOpen(false);
            setWaitlistQuickAddOpen(true);
          }}
          onChooseAnotherTime={() => setCapacityDialogOpen(false)}
          onScheduleAnyway={handleScheduleAnyway}
          waitlistQuickAddOpen={waitlistQuickAddOpen}
          setWaitlistQuickAddOpen={setWaitlistQuickAddOpen}
          pendingFormData={pendingFormData}
          setPendingFormData={setPendingFormData}
          proximityDialogOpen={proximityDialogOpen}
          setProximityDialogOpen={setProximityDialogOpen}
          proximityConflicts={proximityConflicts}
          patientName={
            pacienteDaVez?.name || selectedPatientName || appointment?.patientName || "Paciente"
          }
          onConfirmProximity={handleConfirmProximity}
          isSubmitting={isCreating || isUpdating}
        />

        {recurrenceGroupId && seriesAction && (
          <AppointmentSeriesDialog
            open
            onOpenChange={(open) => !open && setSeriesAction(null)}
            recurrenceGroupId={recurrenceGroupId}
            appointmentDate={seriesDate}
            action={seriesAction}
            changes={
              seriesAction === "edit"
                ? {
                    status: watch("status"),
                    notes: watch("notes"),
                    duration: watch("duration"),
                    therapist_id: watch("therapist_id") || null,
                    intern_id: watch("intern_id") || null,
                  }
                : undefined
            }
            onSingle={() => {
              if (seriesAction === "delete") {
                handleDelete();
                return;
              }
              skipSeriesPromptRef.current = true;
              methods.handleSubmit((data) => handleSave(data, recurringConfig))();
            }}
            onDone={onClose}
          />
        )}
      </CustomModal>
    </FormProvider>
  );
};

export default AppointmentModal;
