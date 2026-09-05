import * as Calendar from "expo-calendar";

export const APPOINTMENT_TIME_ZONE = "America/Sao_Paulo";
const DEFAULT_DURATION_MINUTES = 60;

export type CalendarAppointment = {
  id: string;
  date: string;
  time: string;
  durationMinutes?: number;
  professionalName?: string;
  location?: string;
  notes?: string;
};

export type PresentAppointmentResult = {
  status: "saved" | "cancelled" | "unavailable" | "error";
};

type CalendarEvent = {
  title: string;
  startDate: Date;
  endDate: Date;
  timeZone: typeof APPOINTMENT_TIME_ZONE;
  location?: string;
};

function partsAt(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APPOINTMENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));

  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

function saoPauloWallTimeToDate(date: string, time: string): Date {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(time);

  if (!dateMatch || !timeMatch) {
    throw new Error("Data ou horário do agendamento inválido");
  }

  const requested = {
    year: Number(dateMatch[1]),
    month: Number(dateMatch[2]),
    day: Number(dateMatch[3]),
    hour: Number(timeMatch[1]),
    minute: Number(timeMatch[2]),
    second: Number(timeMatch[3] ?? 0),
  };
  const wallTimeAsUtc = Date.UTC(
    requested.year,
    requested.month - 1,
    requested.day,
    requested.hour,
    requested.minute,
    requested.second,
  );

  let timestamp = wallTimeAsUtc;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const actual = partsAt(timestamp);
    const actualAsUtc = Date.UTC(
      Number(actual.year),
      Number(actual.month) - 1,
      Number(actual.day),
      Number(actual.hour),
      Number(actual.minute),
      Number(actual.second),
    );
    timestamp += wallTimeAsUtc - actualAsUtc;
  }

  const resolved = partsAt(timestamp);
  if (
    Number(resolved.year) !== requested.year ||
    Number(resolved.month) !== requested.month ||
    Number(resolved.day) !== requested.day ||
    Number(resolved.hour) !== requested.hour ||
    Number(resolved.minute) !== requested.minute
  ) {
    throw new Error("Horário inexistente em America/Sao_Paulo");
  }

  return new Date(timestamp);
}

export function buildAppointmentCalendarEvent(
  appointment: CalendarAppointment,
): CalendarEvent {
  const durationMinutes = appointment.durationMinutes ?? DEFAULT_DURATION_MINUTES;
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new Error("Duração do agendamento inválida");
  }

  const startDate = saoPauloWallTimeToDate(appointment.date, appointment.time);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60_000);

  return {
    title: "Sessão de fisioterapia",
    startDate,
    endDate,
    timeZone: APPOINTMENT_TIME_ZONE,
    ...(appointment.location ? { location: appointment.location } : {}),
  };
}

export async function presentAppointmentEvent(
  appointment: CalendarAppointment,
): Promise<PresentAppointmentResult> {
  try {
    const result = await Calendar.createEventInCalendarAsync(
      buildAppointmentCalendarEvent(appointment),
    );

    return { status: result.action === "saved" ? "saved" : "cancelled" };
  } catch {
    return { status: "error" };
  }
}
