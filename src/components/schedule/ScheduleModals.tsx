import React, { Suspense, lazy } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, Clock, Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDateToBrazilian } from "@/utils/dateUtils";
import { formatShortDate, toLocalYMD } from "@/lib/date-utils";
import { LazyAppointmentModal } from "@/components/schedule/LazyAppointmentModal";
import { ScheduleModalsState, ScheduleActions } from "@/types/schedule-hooks";
import { KeyboardShortcuts } from "@/components/schedule/KeyboardShortcuts";

const DuplicateAppointmentDialog = lazy(() =>
  import("@/components/schedule/DuplicateAppointmentDialog").then((m) => ({
    default: m.DuplicateAppointmentDialog,
  })),
);
const AppointmentQuickEditModal = lazy(() =>
  import("@/components/schedule/AppointmentQuickEditModal").then((m) => ({
    default: m.AppointmentQuickEditModal,
  })),
);
const WaitlistQuickAdd = lazy(() =>
  import("@/components/schedule/WaitlistQuickAdd").then((m) => ({
    default: m.WaitlistQuickAdd,
  })),
);

interface ScheduleModalsProps {
  currentDate: Date;
  modals: ScheduleModalsState;
  actions: ScheduleActions;
  therapists?: any[];
  patients?: any[];
}

export const ScheduleModals: React.FC<ScheduleModalsProps> = ({
  currentDate,
  modals,
  actions,
  therapists,
  patients,
}) => {
  return (
    <>
      {modals.quickEditAppointment && (
        <Suspense fallback={null}>
          <AppointmentQuickEditModal
            appointment={modals.quickEditAppointment}
            open={!!modals.quickEditAppointment}
            onOpenChange={(open) => !open && modals.setQuickEditAppointment(null)}
          />
        </Suspense>
      )}

      <LazyAppointmentModal
        isOpen={modals.isModalOpen}
        onClose={() => {
          actions.handleModalClose();
        }}
        appointment={modals.selectedAppointment}
        defaultDate={modals.modalDefaultDate}
        defaultTime={modals.modalDefaultTime}
        defaultPatientId={modals.scheduleFromWaitlist?.patientId}
        mode={modals.selectedAppointment ? "edit" : "create"}
        therapists={therapists}
        patients={patients}
      />

      {modals.waitlistQuickAdd && (
        <Suspense fallback={null}>
          <WaitlistQuickAdd
            open={!!modals.waitlistQuickAdd}
            onOpenChange={(open) => !open && modals.setWaitlistQuickAdd(null)}
            date={modals.waitlistQuickAdd.date}
            time={modals.waitlistQuickAdd.time}
          />
        </Suspense>
      )}

      <KeyboardShortcuts
        open={modals.showKeyboardShortcuts}
        onOpenChange={modals.setShowKeyboardShortcuts}
      />

      <Suspense fallback={null}>
        <DuplicateAppointmentDialog
          open={modals.duplicateDialogOpen}
          onOpenChange={modals.setDuplicateDialogOpen}
          appointment={modals.selectedAppointment}
          onDuplicate={() => modals.setDuplicateDialogOpen(false)}
        />
      </Suspense>

      <AlertDialog
        open={modals.showCancelAllTodayDialog}
        onOpenChange={modals.setShowCancelAllTodayDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar todos os agendamentos</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja cancelar todos os agendamentos de{" "}
              <strong>{formatDateToBrazilian(currentDate)}</strong>? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={modals.isCancellingAllToday}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                actions.handleCancelAllToday();
              }}
              disabled={modals.isCancellingAllToday}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              {modals.isCancellingAllToday ? "Cancelando…" : "Cancelar todos"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!modals.capacityConfirmation}
        onOpenChange={(open) => !open && modals.setCapacityConfirmation(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Capacidade máxima atingida</AlertDialogTitle>
            <AlertDialogDescription>
              O horário selecionado já atingiu a capacidade máxima de pacientes. Deseja agendar
              mesmo assim?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (modals.capacityConfirmation) {
                  actions.handleAppointmentReschedule(
                    modals.capacityConfirmation.appointment,
                    modals.capacityConfirmation.newDate,
                    modals.capacityConfirmation.newTime,
                    true,
                    modals.capacityConfirmation.durationMinutes,
                  );
                }
              }}
              className="bg-primary hover:bg-primary/90"
            >
              Confirmar Agendamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação de Exclusão de Agendamento */}
      <AlertDialog
        open={!!modals.confirmDeleteAppointment}
        onOpenChange={(open) => {
          if (!open) actions.cancelDeleteAppointment();
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-destructive">
              <Trash2 className="w-5 h-5 text-red-600 shrink-0" />
              Excluir agendamento?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-sm text-foreground/80 space-y-2 pt-1">
                <p>
                  Deseja realmente excluir o agendamento de{" "}
                  <strong className="text-foreground">
                    {modals.confirmDeleteAppointment?.patientName}
                  </strong>
                  ?
                </p>
                {modals.confirmDeleteAppointment && (
                  <div className="bg-muted/60 p-2.5 rounded-lg border border-border text-xs space-y-1">
                    <div>
                      <span className="text-muted-foreground">Data: </span>
                      <span className="font-semibold text-foreground">
                        {formatShortDate(toLocalYMD(modals.confirmDeleteAppointment.date))}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Horário: </span>
                      <span className="font-semibold text-foreground">
                        {modals.confirmDeleteAppointment.time} ({modals.confirmDeleteAppointment.duration} min)
                      </span>
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Você poderá restaurar este agendamento clicando no botão <strong>Retroceder</strong>.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={modals.isDeletingAppointment}
              onClick={actions.cancelDeleteAppointment}
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                actions.executeDeleteAppointment();
              }}
              disabled={modals.isDeletingAppointment}
              className="bg-red-600 hover:bg-red-700 text-white focus:ring-red-600"
            >
              {modals.isDeletingAppointment ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Excluindo…
                </span>
              ) : (
                "Sim, excluir"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmação de Movimentação / Reagendamento (Drag & Drop) */}
      <AlertDialog
        open={!!modals.confirmMoveAppointment}
        onOpenChange={(open) => {
          if (!open) actions.cancelMoveAppointment();
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-foreground">
              <CalendarClock className="w-5 h-5 text-primary shrink-0" />
              Confirmar reagendamento
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-sm text-foreground/80 space-y-3 pt-1">
                <p>
                  Deseja mover o atendimento de{" "}
                  <strong className="text-foreground">
                    {modals.confirmMoveAppointment?.appointment.patientName}
                  </strong>
                  ?
                </p>
                {modals.confirmMoveAppointment && (
                  <div className="bg-muted/60 p-3 rounded-xl border border-border text-xs space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
                      <span className="text-muted-foreground">Horário anterior:</span>
                      <span className="font-medium text-foreground">
                        {modals.confirmMoveAppointment.oldDate} às {modals.confirmMoveAppointment.oldTime}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-primary flex items-center gap-1">
                        <ArrowRight className="w-3.5 h-3.5" /> Novo horário:
                      </span>
                      <span className="text-foreground bg-primary/10 px-2 py-0.5 rounded text-primary">
                        {formatShortDate(toLocalYMD(modals.confirmMoveAppointment.newDate))} às {modals.confirmMoveAppointment.newTime}
                      </span>
                    </div>
                  </div>
                )}

                {modals.confirmMoveAppointment?.proximityConflicts &&
                  modals.confirmMoveAppointment.proximityConflicts.length > 0 && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Atenção: Consulta próxima detectada para este paciente</span>
                      </div>
                      <div className="space-y-1.5">
                        {modals.confirmMoveAppointment.proximityConflicts.map((conflict, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200"
                          >
                            <Clock className="w-3.5 h-3.5 mt-0.5 text-amber-600 shrink-0" />
                            <span>{conflict.message}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                <p className="text-xs text-muted-foreground">
                  Ao cancelar, o card retornará imediatamente à posição original no calendário.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={modals.isMovingAppointment}
              onClick={actions.cancelMoveAppointment}
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                actions.executeMoveAppointment();
              }}
              disabled={modals.isMovingAppointment}
              className={
                modals.confirmMoveAppointment?.proximityConflicts &&
                modals.confirmMoveAppointment.proximityConflicts.length > 0
                  ? "bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-600"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
              }
            >
              {modals.isMovingAppointment ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Movendo…
                </span>
              ) : modals.confirmMoveAppointment?.proximityConflicts &&
                modals.confirmMoveAppointment.proximityConflicts.length > 0 ? (
                "Confirmar alteração mesmo assim"
              ) : (
                "Confirmar alteração"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
