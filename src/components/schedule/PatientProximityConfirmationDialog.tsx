import React from "react";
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
import { AlertTriangle, Calendar, Clock } from "lucide-react";
import { formatShortDate, toLocalYMD } from "@/lib/date-utils";
import type { PatientProximityConflict } from "@/utils/appointmentProximity";

interface PatientProximityConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  targetDate: Date | string;
  targetTime?: string;
  conflicts: PatientProximityConflict[];
  onConfirm: () => void;
  onCancel?: () => void;
  isSubmitting?: boolean;
}

export const PatientProximityConfirmationDialog: React.FC<
  PatientProximityConfirmationDialogProps
> = ({
  open,
  onOpenChange,
  patientName,
  targetDate,
  targetTime,
  conflicts,
  onConfirm,
  onCancel,
  isSubmitting = false,
}) => {
  const hasSameDay = conflicts.some((c) => c.type === "same_day");
  const hasConsecutive = conflicts.some((c) => c.type === "consecutive_days");

  const title =
    hasSameDay && hasConsecutive
      ? "Consultas no mesmo dia e dias consecutivos"
      : hasSameDay
        ? "Consulta já agendada neste mesmo dia"
        : "Consultas em dias consecutivos";

  const targetDateFormatted = formatShortDate(
    typeof targetDate === "string" ? targetDate : toLocalYMD(targetDate),
  );

  return (
    <AlertDialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v && onCancel) onCancel();
      }}
    >
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-amber-100 text-amber-600 border border-amber-200/60 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <AlertDialogTitle className="text-base sm:text-lg font-bold text-foreground">
                {title}
              </AlertDialogTitle>
              <p className="text-xs text-muted-foreground">
                Atenção ao agendar sessões próximas
              </p>
            </div>
          </div>

          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-2 text-sm text-foreground/80">
              <p>
                O paciente <strong className="text-foreground">{patientName || "selecionado"}</strong> já possui agendamento(s) registrado(s):
              </p>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
                {conflicts.map((conflict, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200">
                    <Clock className="w-3.5 h-3.5 mt-0.5 text-amber-600 shrink-0" />
                    <span>{conflict.message}</span>
                  </div>
                ))}
              </div>

              <div className="bg-muted/60 p-2.5 rounded-lg border border-border text-xs space-y-1">
                <span className="text-muted-foreground">Nova consulta sendo agendada:</span>
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>{targetDateFormatted} às {targetTime || "horário selecionado"}</span>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Deseja confirmar este agendamento mesmo assim?
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>
            Voltar / Escolher outro horário
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={isSubmitting}
            className="bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-600"
          >
            {isSubmitting ? "Agendando…" : "Confirmar agendamento"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
