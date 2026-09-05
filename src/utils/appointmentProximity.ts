import { addDays } from "date-fns";
import { toLocalYMD, formatShortDate } from "@/lib/date-utils";

export interface PatientProximityConflict {
  type: "same_day" | "consecutive_days";
  appointmentId: string;
  existingAppointmentId?: string;
  date: string;
  time: string;
  patientName?: string;
  message: string;
}

export interface PatientProximityCheckResult {
  hasConflict: boolean;
  hasSameDayConflict: boolean;
  hasConsecutiveConflict: boolean;
  conflicts: PatientProximityConflict[];
  summaryMessage: string;
}

export interface CheckPatientProximityParams {
  patientId: string;
  targetDate: Date | string;
  targetTime?: string;
  excludeAppointmentId?: string;
  appointments: Array<{
    id: string;
    patientId?: string | null;
    patient_id?: string | null;
    patientName?: string;
    patient_name?: string;
    date: string | Date;
    time?: string;
    start_time?: string;
    status?: string | null;
  }>;
}

/**
 * Verifica se um paciente já possui agendamentos no mesmo dia ou em dias consecutivos (+/- 1 dia).
 */
export function checkPatientProximityConflicts({
  patientId,
  targetDate,
  excludeAppointmentId,
  appointments,
}: CheckPatientProximityParams): PatientProximityCheckResult {
  if (!patientId || !targetDate || !Array.isArray(appointments) || appointments.length === 0) {
    return {
      hasConflict: false,
      hasSameDayConflict: false,
      hasConsecutiveConflict: false,
      conflicts: [],
      summaryMessage: "",
    };
  }

  const targetYmd =
    typeof targetDate === "string" ? targetDate.substring(0, 10) : toLocalYMD(targetDate);

  const [y, m, d] = targetYmd.split("-").map(Number);
  const targetDateObj = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);

  const prevYmd = toLocalYMD(addDays(targetDateObj, -1));
  const nextYmd = toLocalYMD(addDays(targetDateObj, 1));

  const conflicts: PatientProximityConflict[] = [];

  for (const apt of appointments) {
    // Ignora o próprio agendamento (ao reagendar/editar)
    if (excludeAppointmentId && String(apt.id) === String(excludeAppointmentId)) {
      continue;
    }

    // Ignora agendamentos cancelados
    if (apt.status === "cancelado") {
      continue;
    }

    // Verifica se é o mesmo paciente
    const aptPatientId = apt.patientId ?? apt.patient_id;
    if (!aptPatientId || String(aptPatientId) !== String(patientId)) {
      continue;
    }

    const aptYmd =
      typeof apt.date === "string" ? apt.date.substring(0, 10) : toLocalYMD(apt.date);
    const aptTime = apt.time || apt.start_time || "";
    const pName = apt.patientName || apt.patient_name;

    if (aptYmd === targetYmd) {
      conflicts.push({
        type: "same_day",
        appointmentId: String(apt.id),
        date: aptYmd,
        time: aptTime,
        patientName: pName,
        message: `Já possui consulta neste mesmo dia (${formatShortDate(aptYmd)}) às ${aptTime}.`,
      });
    } else if (aptYmd === prevYmd) {
      conflicts.push({
        type: "consecutive_days",
        appointmentId: String(apt.id),
        date: aptYmd,
        time: aptTime,
        patientName: pName,
        message: `Possui consulta no dia anterior (${formatShortDate(aptYmd)}) às ${aptTime}.`,
      });
    } else if (aptYmd === nextYmd) {
      conflicts.push({
        type: "consecutive_days",
        appointmentId: String(apt.id),
        date: aptYmd,
        time: aptTime,
        patientName: pName,
        message: `Possui consulta no dia seguinte (${formatShortDate(aptYmd)}) às ${aptTime}.`,
      });
    }
  }

  const hasSameDayConflict = conflicts.some((c) => c.type === "same_day");
  const hasConsecutiveConflict = conflicts.some((c) => c.type === "consecutive_days");
  const hasConflict = conflicts.length > 0;

  let summaryMessage = "";
  if (hasSameDayConflict && hasConsecutiveConflict) {
    summaryMessage = "O paciente possui consultas marcadas no mesmo dia e em dias consecutivos.";
  } else if (hasSameDayConflict) {
    summaryMessage = "O paciente já possui consulta marcada neste mesmo dia.";
  } else if (hasConsecutiveConflict) {
    summaryMessage = "O paciente possui consulta marcada em dia consecutivo (dia anterior ou seguinte).";
  }

  return {
    hasConflict,
    hasSameDayConflict,
    hasConsecutiveConflict,
    conflicts,
    summaryMessage,
  };
}
