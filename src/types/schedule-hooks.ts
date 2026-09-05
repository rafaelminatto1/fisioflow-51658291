import { Appointment } from "@/types/appointment";
import type { PatientProximityConflict } from "@/utils/appointmentProximity";

export interface ScheduleModalsState {
  selectedAppointment: Appointment | null;
  quickEditAppointment: Appointment | null;
  setQuickEditAppointment: (appointment: Appointment | null) => void;
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
  modalDefaultDate: Date | undefined;
  modalDefaultTime: string | undefined;
  waitlistQuickAdd: { date: Date; time: string } | null;
  setWaitlistQuickAdd: (data: { date: Date; time: string } | null) => void;
  scheduleFromWaitlist: { patientId: string; patientName: string } | null;
  showKeyboardShortcuts: boolean;
  setShowKeyboardShortcuts: (show: boolean) => void;
  duplicateDialogOpen: boolean;
  setDuplicateDialogOpen: (open: boolean) => void;
  showCancelAllTodayDialog: boolean;
  setShowCancelAllTodayDialog: (show: boolean) => void;
  isCancellingAllToday: boolean;
  rescheduleSuccessMessage: string | null;
  setRescheduleSuccessMessage: (message: string | null) => void;
  capacityConfirmation: {
    appointment: Appointment;
    newDate: Date;
    newTime: string;
    durationMinutes?: number;
  } | null;
  setCapacityConfirmation: (
    data: {
      appointment: Appointment;
      newDate: Date;
      newTime: string;
      durationMinutes?: number;
    } | null,
  ) => void;
  confirmDeleteAppointment: Appointment | null;
  setConfirmDeleteAppointment: (appointment: Appointment | null) => void;
  isDeletingAppointment: boolean;
  confirmMoveAppointment: {
    appointment: Appointment;
    newDate: Date;
    newTime: string;
    durationOverride?: number;
    revert?: () => void;
    oldDate: string;
    oldTime: string;
    proximityConflicts?: PatientProximityConflict[];
  } | null;
  setConfirmMoveAppointment: (
    data: {
      appointment: Appointment;
      newDate: Date;
      newTime: string;
      durationOverride?: number;
      revert?: () => void;
      oldDate: string;
      oldTime: string;
      proximityConflicts?: PatientProximityConflict[];
    } | null,
  ) => void;
  isMovingAppointment: boolean;
  canUndo: boolean;
  lastUndoDescription: string | null;
}

export interface ScheduleActions {
  handleCreateAppointment: () => void;
  handleTimeSlotClick: (date: Date, time: string) => void;
  handleModalClose: () => void;
  handleAppointmentReschedule: (
    appointment: Appointment,
    newDate: Date,
    newTime: string,
    ignoreCapacity?: boolean,
    durationOverride?: number,
  ) => Promise<void>;
  handleEditAppointment: (appointment: Appointment) => void;
  handleDeleteAppointment: (appointment: Appointment) => void;
  requestDeleteAppointment: (appointment: Appointment) => void;
  executeDeleteAppointment: () => Promise<void>;
  cancelDeleteAppointment: () => void;
  requestAppointmentReschedule: (params: {
    appointment: Appointment;
    newDate: Date;
    newTime: string;
    durationOverride?: number;
    revert?: () => void;
  }) => void;
  executeMoveAppointment: () => Promise<void>;
  cancelMoveAppointment: () => void;
  handleDuplicateAppointment: (appointment: Appointment) => void;
  handleUpdateStatus: (
    appointmentId: string,
    newStatus: string,
    previousStatus?: string,
    patientName?: string,
  ) => Promise<void>;
  handleAppointmentClick: (appointment: Appointment) => void;
  handleScheduleFromWaitlist: (patientId: string, patientName: string) => void;
  handleCancelAllToday: () => Promise<void>;
  checkEditUrlParam: (appointments: Appointment[]) => void;
  handleUndoAction: () => Promise<void>;
}
