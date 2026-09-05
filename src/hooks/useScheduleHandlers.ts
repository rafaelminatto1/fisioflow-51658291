import { useState, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { AppointmentService } from "@/services/appointmentService";
import { getUserOrganizationId } from "@/utils/userHelpers";
import { toLocalYMD, formatShortDate, parseLocalDate } from "@/lib/date-utils";
import { formatTime, roundDateToNextInterval, roundDateToNearestInterval } from "@/utils/dateUtils";
import {
  isAppointmentConflictError,
  APPOINTMENT_CONFLICT_TITLE,
  APPOINTMENT_CONFLICT_MESSAGE,
} from "@/utils/appointmentErrors";
import {
  checkPatientProximityConflicts,
  type PatientProximityConflict,
} from "@/utils/appointmentProximity";
import { fisioLogger as logger } from "@/lib/errors/logger";
import type { Appointment, AppointmentStatus } from "@/types/appointment";
import { useRescheduleAppointment, useUpdateAppointmentStatus } from "@/hooks/useAppointments";
import { useScheduleUndo } from "@/hooks/useScheduleUndo";
import { ScheduleModalsState, ScheduleActions } from "@/types/schedule-hooks";

const BUSINESS_HOURS = {
  start: 7,
  end: 21,
  defaultRound: 15,
} as const;

export const roundToNextSlot = (date: Date): string => {
  const roundedDate = roundDateToNextInterval(date, BUSINESS_HOURS.defaultRound);
  let hour = roundedDate.getHours();
  let minutes = roundedDate.getMinutes();

  if (hour >= BUSINESS_HOURS.end) {
    hour = BUSINESS_HOURS.start;
    minutes = 0;
  } else if (hour < BUSINESS_HOURS.start) {
    hour = BUSINESS_HOURS.start;
    minutes = 0;
  }

  return formatTime(hour, minutes);
};

export function useScheduleHandlers(
  currentDate: Date,
  refetchAppointments: () => void,
  isSelectionMode: boolean,
  appointments: Appointment[] = [],
): { modals: ScheduleModalsState; actions: ScheduleActions } {
  const [, setSearchParams] = useSearchParams();

  const appointmentsRef = useRef(appointments);
  appointmentsRef.current = appointments;

  // Modals state
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [quickEditAppointment, setQuickEditAppointment] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDefaultDate, setModalDefaultDate] = useState<Date | undefined>();
  const [modalDefaultTime, setModalDefaultTime] = useState<string | undefined>();

  const [waitlistQuickAdd, setWaitlistQuickAdd] = useState<{
    date: Date;
    time: string;
  } | null>(null);
  const [scheduleFromWaitlist, setScheduleFromWaitlist] = useState<{
    patientId: string;
    patientName: string;
  } | null>(null);
  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);

  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [showCancelAllTodayDialog, setShowCancelAllTodayDialog] = useState(false);
  const [isCancellingAllToday, setIsCancellingAllToday] = useState(false);
  const [rescheduleSuccessMessage, setRescheduleSuccessMessage] = useState<string | null>(null);
  const [capacityConfirmation, setCapacityConfirmation] = useState<{
    appointment: Appointment;
    newDate: Date;
    newTime: string;
    durationMinutes?: number;
  } | null>(null);

  // Confirmações de segurança: exclusão e movimentação
  const [confirmDeleteAppointment, setConfirmDeleteAppointment] = useState<Appointment | null>(null);
  const [isDeletingAppointment, setIsDeletingAppointment] = useState(false);

  const [confirmMoveAppointment, setConfirmMoveAppointment] = useState<{
    appointment: Appointment;
    newDate: Date;
    newTime: string;
    durationOverride?: number;
    revert?: () => void;
    oldDate: string;
    oldTime: string;
    proximityConflicts?: PatientProximityConflict[];
  } | null>(null);
  const [isMovingAppointment, setIsMovingAppointment] = useState(false);

  // Pilha de histórico para o botão Retroceder (Undo)
  const { canUndo, lastUndoDescription, pushUndoAction, popUndoAction } = useScheduleUndo();

  const { mutateAsync: rescheduleAppointmentMutation } = useRescheduleAppointment();
  const { mutateAsync: updateAppointmentStatusMutation } = useUpdateAppointmentStatus();

  const handleCreateAppointment = useCallback(() => {
    setSelectedAppointment(null);
    const now = new Date();
    setModalDefaultDate(now);
    setModalDefaultTime(roundToNextSlot(now));
    setIsModalOpen(true);
  }, []);

  const handleTimeSlotClick = useCallback(
    (date: Date, time: string) => {
      if (isSelectionMode) return;
      setSelectedAppointment(null);
      setModalDefaultDate(date);
      if (time) {
        const [hours, minutes] = time.split(":").map(Number);
        const roundedTime = roundDateToNearestInterval(
          new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours || 0, minutes || 0),
          BUSINESS_HOURS.defaultRound,
        );
        setModalDefaultTime(formatTime(roundedTime.getHours(), roundedTime.getMinutes()));
      } else {
        setModalDefaultTime(roundToNextSlot(new Date()));
      }
      setIsModalOpen(true);
    },
    [isSelectionMode],
  );

  const handleModalClose = useCallback(() => {
    setIsModalOpen(false);
    // Don't reset selectedAppointment immediately to avoid UI flashing before modal closes fully
    setTimeout(() => {
      setSelectedAppointment(null);
      setModalDefaultDate(undefined);
      setModalDefaultTime(undefined);
      setScheduleFromWaitlist(null);
    }, 300);
  }, []);

  const handleAppointmentReschedule = useCallback(
    async (
      appointment: Appointment,
      newDate: Date,
      newTime: string,
      ignoreCapacity?: boolean,
      durationOverride?: number,
      recordUndo: boolean = true,
    ) => {
      try {
        const formattedDate = toLocalYMD(newDate);
        const prevDate = parseLocalDate(appointment.date);
        const prevTime = appointment.time;
        const prevDuration = appointment.duration;

        await rescheduleAppointmentMutation({
          appointmentId: appointment.id,
          appointment_date: formattedDate,
          appointment_time: newTime,
          // Resize altera a duração; sem override mantém a duração atual (move).
          duration: durationOverride ?? appointment.duration,
          ignoreCapacity,
        });

        if (recordUndo) {
          pushUndoAction({
            type: "reschedule",
            appointmentId: appointment.id,
            patientName: appointment.patientName,
            previousDate: prevDate,
            previousTime: prevTime,
            previousDuration: prevDuration,
            newDate,
            newTime,
            newDuration: durationOverride ?? appointment.duration,
            description: `Mover ${appointment.patientName} de ${formatShortDate(appointment.date)} às ${appointment.time} para ${formatShortDate(formattedDate)} às ${newTime}`,
          });
        }

        toast({
          title: "✅ Reagendado com sucesso",
          description: `Atendimento de ${appointment.patientName} movido para ${formatShortDate(toLocalYMD(newDate))} às ${newTime}.`,
        });
        setRescheduleSuccessMessage("Reagendado com sucesso");
        setCapacityConfirmation(null); // Clear confirmation if it was open
        // Sem refetch explícito: o onSuccess da mutation já invalida
        // ["schedule-appointments"] de forma abrangente. Um refetch extra aqui
        // causaria um segundo repaint do FullCalendar (flicker no drag-drop).
      } catch (error) {
        if (isAppointmentConflictError(error) && !ignoreCapacity) {
          // If it's a conflict and we haven't ignored capacity yet, show confirmation modal
          setCapacityConfirmation({ appointment, newDate, newTime, durationMinutes: durationOverride });
          return;
        }

        if (isAppointmentConflictError(error)) {
          toast({
            title: APPOINTMENT_CONFLICT_TITLE,
            description: APPOINTMENT_CONFLICT_MESSAGE,
            variant: "destructive",
          });
        } else {
          toast({
            title: "❌ Erro ao reagendar",
            description: "Não foi possível reagendar o atendimento.",
            variant: "destructive",
          });
        }
        throw new Error("Failed to reschedule appointment");
      }
    },
    [rescheduleAppointmentMutation, pushUndoAction],
  );

  const requestAppointmentReschedule = useCallback(
    (params: {
      appointment: Appointment;
      newDate: Date;
      newTime: string;
      durationOverride?: number;
      revert?: () => void;
    }) => {
      const proximityResult = checkPatientProximityConflicts({
        patientId: params.appointment.patientId,
        targetDate: params.newDate,
        targetTime: params.newTime,
        appointments: appointmentsRef.current,
        excludeAppointmentId: params.appointment.id,
      });

      setConfirmMoveAppointment({
        appointment: params.appointment,
        newDate: params.newDate,
        newTime: params.newTime,
        durationOverride: params.durationOverride,
        revert: params.revert,
        oldDate: formatShortDate(params.appointment.date),
        oldTime: params.appointment.time,
        proximityConflicts: proximityResult.conflicts,
      });
    },
    [],
  );

  const executeMoveAppointment = useCallback(async () => {
    if (!confirmMoveAppointment) return;
    const { appointment, newDate, newTime, durationOverride } = confirmMoveAppointment;
    setIsMovingAppointment(true);
    try {
      await handleAppointmentReschedule(
        appointment,
        newDate,
        newTime,
        undefined,
        durationOverride,
        true,
      );
      setConfirmMoveAppointment(null);
    } catch {
      // Revert if mutation failed
      if (confirmMoveAppointment.revert) {
        confirmMoveAppointment.revert();
      }
      setConfirmMoveAppointment(null);
    } finally {
      setIsMovingAppointment(false);
    }
  }, [confirmMoveAppointment, handleAppointmentReschedule]);

  const cancelMoveAppointment = useCallback(() => {
    if (confirmMoveAppointment?.revert) {
      confirmMoveAppointment.revert();
    }
    setConfirmMoveAppointment(null);
  }, [confirmMoveAppointment]);

  const handleEditAppointment = useCallback((appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsModalOpen(true);
  }, []);

  const requestDeleteAppointment = useCallback((appointment: Appointment) => {
    setConfirmDeleteAppointment(appointment);
  }, []);

  const cancelDeleteAppointment = useCallback(() => {
    setConfirmDeleteAppointment(null);
  }, []);

  const executeDeleteAppointment = useCallback(async () => {
    if (!confirmDeleteAppointment) return;
    const appointment = confirmDeleteAppointment;
    setIsDeletingAppointment(true);
    try {
      const organizationId = await getUserOrganizationId();
      if (!organizationId) {
        toast({
          title: "Erro",
          description: "Organização não encontrada.",
          variant: "destructive",
        });
        return;
      }
      await AppointmentService.deleteAppointment(appointment.id, organizationId);

      pushUndoAction({
        type: "delete",
        appointment,
        description: `Exclusão de ${appointment.patientName}`,
      });

      toast({
        title: "✅ Agendamento excluído",
        description: `Agendamento de ${appointment.patientName} foi excluído.`,
      });
      setConfirmDeleteAppointment(null);
      refetchAppointments();
    } catch (err) {
      logger.error("Erro ao excluir agendamento", err, "ScheduleHandlers");
      toast({
        title: "❌ Erro ao excluir",
        description: "Não foi possível excluir o agendamento.",
        variant: "destructive",
      });
    } finally {
      setIsDeletingAppointment(false);
    }
  }, [confirmDeleteAppointment, pushUndoAction, refetchAppointments]);

  const handleDeleteAppointment = requestDeleteAppointment;

  const handleAppointmentClick = useCallback((appointment: Appointment) => {
    setQuickEditAppointment(appointment);
  }, []);

  const handleScheduleFromWaitlistFn = useCallback(
    (patientId: string, patientName: string) => {
      setScheduleFromWaitlist({ patientId, patientName });
      setSelectedAppointment(null);
      setModalDefaultDate(currentDate);
      setIsModalOpen(true);
    },
    [currentDate],
  );

  const handleCancelAllToday = useCallback(async () => {
    const organizationId = await getUserOrganizationId();
    if (!organizationId) {
      toast({
        title: "Erro",
        description: "Organização não encontrada. Faça login novamente.",
        variant: "destructive",
      });
      setShowCancelAllTodayDialog(false);
      return;
    }
    const dateStr = toLocalYMD(currentDate);
    setIsCancellingAllToday(true);
    try {
      const { cancelled, errors } = await AppointmentService.cancelAllAppointmentsForDate(
        organizationId,
        dateStr,
      );
      setShowCancelAllTodayDialog(false);
      refetchAppointments();
      if (errors > 0) {
        toast({
          title: "Concluído com ressalvas",
          description: `${cancelled} agendamento(s) cancelado(s). ${errors} falha(s).`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Agendamentos cancelados",
          description:
            cancelled === 0
              ? "Nenhum agendamento encontrado para esta data."
              : `${cancelled} agendamento(s) de ${formatShortDate(toLocalYMD(currentDate))} cancelado(s).`,
        });
      }
    } catch (err) {
      logger.error("Erro ao cancelar agendamentos do dia", err, "ScheduleHandlers");
      toast({
        title: "Erro ao cancelar",
        description: "Não foi possível cancelar os agendamentos.",
        variant: "destructive",
      });
    } finally {
      setIsCancellingAllToday(false);
    }
  }, [currentDate, refetchAppointments]);

  // Open edit modal directly if ?edit= URL parameter is present
  const checkEditUrlParam = useCallback(
    (appointments: Appointment[]) => {
      const urlParams = new URLSearchParams(window.location.search);
      const editAppointmentId = urlParams.get("edit");
      if (editAppointmentId && appointments.length > 0) {
        const appointmentToEdit = appointments.find((a) => a.id === editAppointmentId);
        if (appointmentToEdit) {
          setQuickEditAppointment(appointmentToEdit);
          // Remove param from URL without refreshing
          urlParams.delete("edit");
          setSearchParams(urlParams, { replace: true });
        }
      }
    },
    [setSearchParams],
  );

  const handleDuplicateAppointment = useCallback(
    (appointment: Appointment) => {
      setSelectedAppointment(appointment);
      setDuplicateDialogOpen(true);
    },
    [setSelectedAppointment, setDuplicateDialogOpen],
  );

  const handleUpdateStatus = useCallback(
    async (appointmentId: string, newStatus: string, previousStatus?: string, patientName?: string) => {
      try {
        await updateAppointmentStatusMutation({
          appointmentId,
          status: newStatus as AppointmentStatus,
        });

        if (previousStatus && previousStatus !== newStatus) {
          pushUndoAction({
            type: "status_change",
            appointmentId,
            patientName: patientName || "Paciente",
            previousStatus,
            newStatus,
            description: `Status de ${patientName || "Paciente"} alterado para ${newStatus}`,
          });
        }
      } catch (err) {
        logger.error("Erro ao atualizar status", err, "ScheduleHandlers");
        toast({
          title: "❌ Erro ao atualizar",
          description: "Não foi possível atualizar o status.",
          variant: "destructive",
        });
      }
    },
    [updateAppointmentStatusMutation, pushUndoAction],
  );

  const handleUndoAction = useCallback(async () => {
    const action = popUndoAction();
    if (!action) {
      toast({
        title: "Nenhuma alteração para retroceder",
      });
      return;
    }

    if (action.type === "reschedule") {
      try {
        await rescheduleAppointmentMutation({
          appointmentId: action.appointmentId,
          appointment_date: toLocalYMD(action.previousDate),
          appointment_time: action.previousTime,
          duration: action.previousDuration,
          ignoreCapacity: true,
        });
        toast({
          title: "↩️ Reagendamento retrocedido",
          description: `Atendimento de ${action.patientName} retornou para ${formatShortDate(toLocalYMD(action.previousDate))} às ${action.previousTime}.`,
        });
      } catch (err) {
        logger.error("Erro ao retroceder reagendamento", err, "ScheduleHandlers");
        toast({
          title: "❌ Erro ao retroceder",
          description: "Não foi possível retornar o agendamento ao horário anterior.",
          variant: "destructive",
        });
      }
    } else if (action.type === "status_change") {
      try {
        await updateAppointmentStatusMutation({
          appointmentId: action.appointmentId,
          status: action.previousStatus as AppointmentStatus,
        });
        toast({
          title: "↩️ Status retrocedido",
          description: `Status de ${action.patientName} foi restaurado para ${action.previousStatus}.`,
        });
      } catch (err) {
        logger.error("Erro ao retroceder status", err, "ScheduleHandlers");
        toast({
          title: "❌ Erro ao retroceder",
          description: "Não foi possível restaurar o status anterior.",
          variant: "destructive",
        });
      }
    } else if (action.type === "delete") {
      try {
        const organizationId = await getUserOrganizationId();
        if (!organizationId) {
          toast({
            title: "Erro",
            description: "Organização não encontrada.",
            variant: "destructive",
          });
          return;
        }
        await AppointmentService.restoreAppointment(action.appointment.id, organizationId);
        toast({
          title: "↩️ Agendamento restaurado",
          description: `Agendamento de ${action.appointment.patientName} foi restaurado na agenda.`,
        });
        refetchAppointments();
      } catch (err) {
        logger.error("Erro ao restaurar agendamento", err, "ScheduleHandlers");
        toast({
          title: "❌ Erro ao retroceder",
          description: "Não foi possível restaurar o agendamento.",
          variant: "destructive",
        });
      }
    }
  }, [popUndoAction, rescheduleAppointmentMutation, updateAppointmentStatusMutation, refetchAppointments]);

  const actions = useMemo(
    () => ({
      handleCreateAppointment,
      handleTimeSlotClick,
      handleModalClose,
      handleAppointmentReschedule,
      handleEditAppointment,
      handleDeleteAppointment,
      requestDeleteAppointment,
      executeDeleteAppointment,
      cancelDeleteAppointment,
      requestAppointmentReschedule,
      executeMoveAppointment,
      cancelMoveAppointment,
      handleDuplicateAppointment,
      handleUpdateStatus,
      handleAppointmentClick,
      handleScheduleFromWaitlist: handleScheduleFromWaitlistFn,
      handleCancelAllToday,
      checkEditUrlParam,
      handleUndoAction,
    }),
    [
      handleCreateAppointment,
      handleTimeSlotClick,
      handleModalClose,
      handleAppointmentReschedule,
      handleEditAppointment,
      handleDeleteAppointment,
      requestDeleteAppointment,
      executeDeleteAppointment,
      cancelDeleteAppointment,
      requestAppointmentReschedule,
      executeMoveAppointment,
      cancelMoveAppointment,
      handleDuplicateAppointment,
      handleUpdateStatus,
      handleAppointmentClick,
      handleScheduleFromWaitlistFn,
      handleCancelAllToday,
      checkEditUrlParam,
      handleUndoAction,
    ],
  );

  const modalsState = useMemo(
    () => ({
      selectedAppointment,
      quickEditAppointment,
      setQuickEditAppointment,
      isModalOpen,
      setIsModalOpen,
      modalDefaultDate,
      modalDefaultTime,
      waitlistQuickAdd,
      setWaitlistQuickAdd,
      scheduleFromWaitlist,
      showKeyboardShortcuts,
      setShowKeyboardShortcuts,
      duplicateDialogOpen,
      setDuplicateDialogOpen,
      showCancelAllTodayDialog,
      setShowCancelAllTodayDialog,
      isCancellingAllToday,
      rescheduleSuccessMessage,
      setRescheduleSuccessMessage,
      capacityConfirmation,
      setCapacityConfirmation,
      confirmDeleteAppointment,
      setConfirmDeleteAppointment,
      isDeletingAppointment,
      confirmMoveAppointment,
      setConfirmMoveAppointment,
      isMovingAppointment,
      canUndo,
      lastUndoDescription,
    }),
    [
      selectedAppointment,
      quickEditAppointment,
      isModalOpen,
      modalDefaultDate,
      modalDefaultTime,
      waitlistQuickAdd,
      scheduleFromWaitlist,
      showKeyboardShortcuts,
      duplicateDialogOpen,
      showCancelAllTodayDialog,
      isCancellingAllToday,
      rescheduleSuccessMessage,
      capacityConfirmation,
      confirmDeleteAppointment,
      isDeletingAppointment,
      confirmMoveAppointment,
      isMovingAppointment,
      canUndo,
      lastUndoDescription,
    ],
  );

  return {
    modals: modalsState,
    actions: actions,
  };
}
