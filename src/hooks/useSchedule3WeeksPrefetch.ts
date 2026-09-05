/**
 * useSchedule3WeeksPrefetch
 *
 * Pré-carrega de forma inteligente e transparente os agendamentos da:
 * - Semana Anterior
 * - Semana Atual
 * - Semana Posterior
 *
 * Alinhado 100% com o formato de chave de cache do `useSchedulePage.ts`:
 * ["schedule-appointments", dateStr, view, filters.status, filters.types, filters.therapists, filters.patient]
 *
 * Com o PersistQueryClientProvider gravando no IndexedDB (7 dias), a navegação
 * entre essas 3 semanas funciona instantaneamente (0ms) mesmo 100% OFFLINE.
 */

import { useEffect, useRef } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { appointmentsApi } from "@/api/v2/appointments";
import { parseLocalDate, toLocalYMD, addDays, subDays } from "@/lib/date-utils";
import {
  type ScheduleFilters,
  type ViewType,
  matchesScheduleFilters,
} from "@/hooks/useSchedulePage";
import { normalizeStatus } from "@/components/schedule/shared/appointment-status";
import type { Appointment } from "@/types/appointment";
import type { AppointmentRow } from "@/types/workers";
import { fisioLogger as logger } from "@/lib/errors/logger";

type ScheduleAppointmentRow = AppointmentRow & {
  type?: string | null;
  patient_phone?: string | null;
  payment_amount?: number | string | null;
  payment_method?: string | null;
  room_id?: string | null;
  session_package_id?: string | null;
};

function calculateDurationMinutes(startTime?: string | null, endTime?: string | null): number {
  if (!startTime || !endTime) return 60;
  const [startHour, startMinute] = startTime.slice(0, 5).split(":").map(Number);
  const [endHour, endMinute] = endTime.slice(0, 5).split(":").map(Number);
  const duration = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  return duration > 0 ? duration : 60;
}

function mapRowToAppointment(row: ScheduleAppointmentRow): Appointment {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name || "Paciente",
    phone: row.patient_phone || undefined,
    date: parseLocalDate(row.date),
    time: row.start_time?.slice(0, 5) || "00:00",
    duration: calculateDurationMinutes(row.start_time, row.end_time),
    type: (row.type || "Fisioterapia") as Appointment["type"],
    status: normalizeStatus(String(row.status || "agendado")) as Appointment["status"],
    notes: row.notes || "",
    therapistId: row.therapist_id,
    internId: row.intern_id ?? undefined,
    payment_status: row.payment_status || undefined,
    payment_amount:
      typeof row.payment_amount === "string"
        ? Number(row.payment_amount)
        : (row.payment_amount ?? undefined),
    payment_method: row.payment_method || undefined,
    room: row.room_id || undefined,
    session_package_id: row.session_package_id || undefined,
    risk_of_no_show: Boolean(row.risk_of_no_show),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function getWeekBounds(dateStr: string): { dateFrom: string; dateTo: string } {
  const startOfWeek = parseLocalDate(dateStr);
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
  startOfWeek.setDate(diff);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);

  return {
    dateFrom: toLocalYMD(startOfWeek),
    dateTo: toLocalYMD(endOfWeek),
  };
}

function getMonthBounds(dateStr: string): { dateFrom: string; dateTo: string } {
  const startOfMonth = parseLocalDate(dateStr);
  startOfMonth.setDate(1);

  const endOfMonth = parseLocalDate(dateStr);
  endOfMonth.setMonth(endOfMonth.getMonth() + 1);
  endOfMonth.setDate(0);

  return {
    dateFrom: toLocalYMD(startOfMonth),
    dateTo: toLocalYMD(endOfMonth),
  };
}

export async function fetchScheduleAppointmentsForDate(
  dateStr: string,
  view: ViewType = "week",
  filters?: ScheduleFilters,
): Promise<Appointment[]> {
  let dateFrom = dateStr;
  let dateTo = dateStr;

  if (view === "week") {
    const bounds = getWeekBounds(dateStr);
    dateFrom = bounds.dateFrom;
    dateTo = bounds.dateTo;
  } else if (view === "month") {
    const bounds = getMonthBounds(dateStr);
    dateFrom = bounds.dateFrom;
    dateTo = bounds.dateTo;
  }

  const res = await appointmentsApi.list({
    dateFrom,
    dateTo,
    limit: 500,
  });

  const appointments = (res?.data ?? []).map((row) => mapRowToAppointment(row as ScheduleAppointmentRow));
  return appointments.filter((appointment) => matchesScheduleFilters(appointment, filters));
}

/**
 * Pré-carrega de forma autônoma a semana anterior, atual e próxima,
 * além de dias adjacentes caso a visão atual seja "day".
 */
export async function prefetchSchedule3Weeks(
  queryClient: QueryClient,
  baseDateStr?: string,
  filters?: ScheduleFilters,
  currentView: ViewType = "week",
): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return;
  }

  const centerDate = baseDateStr ? parseLocalDate(baseDateStr) : new Date();

  // 1. Sempre pré-carrega a janela contínua de 3 semanas (anterior, atual, posterior)
  const prevWeek = toLocalYMD(subDays(centerDate, 7));
  const currentWeek = toLocalYMD(centerDate);
  const nextWeek = toLocalYMD(addDays(centerDate, 7));
  const weekDates = [prevWeek, currentWeek, nextWeek];

  const prefetchTasks: Promise<unknown>[] = [];

  for (const dateStr of weekDates) {
    const queryKey = [
      "schedule-appointments",
      dateStr,
      "week",
      filters?.status,
      filters?.types,
      filters?.therapists,
      filters?.patient,
    ];

    const existing = queryClient.getQueryData(queryKey);
    if (!existing) {
      prefetchTasks.push(
        queryClient.prefetchQuery({
          queryKey,
          queryFn: () => fetchScheduleAppointmentsForDate(dateStr, "week", filters),
          staleTime: 1000 * 60 * 5, // 5 minutos
          gcTime: 1000 * 60 * 60 * 24 * 7, // 7 dias em IndexedDB
        }),
      );
    }
  }

  // 2. Se a visão atual for "day", também pré-carrega os dias adjacentes (ontem, hoje, amanhã)
  if (currentView === "day") {
    const prevDay = toLocalYMD(subDays(centerDate, 1));
    const today = toLocalYMD(centerDate);
    const nextDay = toLocalYMD(addDays(centerDate, 1));
    const dayDates = [prevDay, today, nextDay];

    for (const dateStr of dayDates) {
      const queryKey = [
        "schedule-appointments",
        dateStr,
        "day",
        filters?.status,
        filters?.types,
        filters?.therapists,
        filters?.patient,
      ];

      const existing = queryClient.getQueryData(queryKey);
      if (!existing) {
        prefetchTasks.push(
          queryClient.prefetchQuery({
            queryKey,
            queryFn: () => fetchScheduleAppointmentsForDate(dateStr, "day", filters),
            staleTime: 1000 * 60 * 5,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
        );
      }
    }
  }

  await Promise.allSettled(prefetchTasks);

  logger.debug(
    `[Schedule3WeeksPrefetch] 3 semanas da agenda pré-carregadas para cache offline`,
    { dates: weekDates, currentView },
    "useSchedule3WeeksPrefetch",
  );
}

/**
 * Hook para ser invocado na página Schedule
 */
export function useSchedule3WeeksPrefetch(
  currentDate: Date,
  viewType: ViewType,
  filters?: ScheduleFilters,
) {
  const queryClient = useQueryClient();
  const timerRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      const dateStr = toLocalYMD(currentDate);
      void prefetchSchedule3Weeks(queryClient, dateStr, filters, viewType);
    }, 300);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentDate.getTime(), viewType, JSON.stringify(filters ?? {}), queryClient]);
}
