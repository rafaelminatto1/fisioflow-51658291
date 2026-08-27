/**
 * useSchedulePage - Hook para dados da página de Agenda (Library Mode)
 *
 * Substitui o loader/action do Framework Mode por React Query.
 * Mantém a mesma funcionalidade com cache granular e optimistic updates.
 *
 * @version 1.0.0 - Library Mode Migration
 */

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { appointmentsApi } from "@/api/v2/appointments";
import { patientsApi } from "@/api/v2/patients";
import { profileApi } from "@/api/v2/system";
import { useAuth } from "@/hooks/useAuth";
import { useTarefas } from "@/hooks/useTarefas";
import type { Tarefa } from "@/types/tarefas";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { AppointmentService } from "@/services/appointmentService";
import { normalizeStatus } from "@/components/schedule/shared/appointment-status";
import { parseLocalDate, todayYMD, toLocalYMD } from "@/lib/date-utils";
import { calculatePeriodBounds, isDateInPeriod } from "@/utils/periodCalculations";

import type { Appointment } from "@/types/appointment";
import type { AppointmentRow, PatientRow, TherapistProfileRow } from "@/types/workers";
import { accentIncludes } from "@/lib/utils/bilingualSearch";

export type ViewType = "day" | "week" | "month";

export interface ScheduleFilters {
  status: string[];
  types: string[];
  therapists: string[];
  interns?: string[];
  patient?: string;
}

export interface SchedulePageData {
  appointments: Appointment[];
  therapists: TherapistProfileRow[];
  patients: PatientRow[];
  birthdaysToday: PatientRow[];
  staffBirthdaysToday: TherapistProfileRow[];
  tarefas: Tarefa[];
  organizationId: string;
}

type ScheduleAppointmentRow = AppointmentRow & {
  type?: string | null;
  patient_phone?: string | null;
  payment_amount?: number | string | null;
  payment_method?: string | null;
  room_id?: string | null;
  session_package_id?: string | null;
};

const isBirthdayToday = (birthDate: string | null | undefined): boolean => {
  if (!birthDate) return false;
  const todayStr = todayYMD().slice(5, 10);
  return birthDate.slice(5, 10) === todayStr;
};

const parseAppointmentDate = (date: string): Date => {
  return parseLocalDate(date);
};

const calculateDurationMinutes = (startTime?: string | null, endTime?: string | null): number => {
  if (!startTime || !endTime) return 60;
  const [startHour, startMinute] = startTime.slice(0, 5).split(":").map(Number);
  const [endHour, endMinute] = endTime.slice(0, 5).split(":").map(Number);
  const duration = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  return duration > 0 ? duration : 60;
};

const mapAppointmentRowToCalendarAppointment = (row: ScheduleAppointmentRow): Appointment => ({
  id: row.id,
  patientId: row.patient_id,
  patientName: row.patient_name || "Paciente",
  phone: row.patient_phone || undefined,
  date: parseAppointmentDate(row.date),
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
});

const matchesScheduleFilters = (appointment: Appointment, filters?: ScheduleFilters): boolean => {
  if (!filters) return true;

  if (filters.status.length > 0 && !filters.status.includes(String(appointment.status))) {
    return false;
  }

  if (filters.types.length > 0 && !filters.types.includes(String(appointment.type))) {
    return false;
  }

  if (
    filters.therapists.length > 0 &&
    (!appointment.therapistId || !filters.therapists.includes(String(appointment.therapistId)))
  ) {
    return false;
  }

  const internFilters = filters.interns ?? [];
  if (
    internFilters.length > 0 &&
    (!appointment.internId || !internFilters.includes(String(appointment.internId)))
  ) {
    return false;
  }

  if (filters.patient?.trim()) {
    if (!accentIncludes(appointment.patientName ?? "", filters.patient.trim())) {
      return false;
    }
  }

  return true;
};

/**
 * Insere/atualiza (upsert) um agendamento recém-salvo diretamente no cache da
 * agenda viva (["schedule-appointments", ...]) para que ele apareça
 * INSTANTANEAMENTE no FullCalendar, sem esperar o refetch da rede.
 *
 * Respeita o período (dia/semana/mês) e os filtros de cada query em cache, de
 * modo que o card só seja injetado nas visões onde ele realmente deveria
 * aparecer. A revalidação em background (invalidateAppointmentsComprehensive)
 * reconcilia o cache com o servidor logo em seguida.
 */
export function upsertAppointmentIntoScheduleCache(
  queryClient: QueryClient,
  row: AppointmentRow,
): void {
  const appt = mapAppointmentRowToCalendarAppointment(row as ScheduleAppointmentRow);

  const entries = queryClient.getQueriesData<Appointment[]>({
    queryKey: ["schedule-appointments"],
  });

  for (const [key, data] of entries) {
    if (!Array.isArray(data)) continue;

    const dateStr = key[1] as string | undefined;
    const view = key[2] as ViewType | undefined;
    const queryFilters: ScheduleFilters = {
      status: (key[3] as string[] | undefined) ?? [],
      types: (key[4] as string[] | undefined) ?? [],
      therapists: (key[5] as string[] | undefined) ?? [],
      patient: key[6] as string | undefined,
    };

    let inPeriod = true;
    if (dateStr && view) {
      const bounds = calculatePeriodBounds({
        viewType: view,
        date: parseLocalDate(dateStr),
        organizationId: "",
      });
      inPeriod = isDateInPeriod(appt.date, bounds);
    }

    const belongsHere = inPeriod && matchesScheduleFilters(appt, queryFilters);
    const exists = data.some((a) => a.id === appt.id);

    let next = data;
    if (exists) {
      next = belongsHere
        ? data.map((a) => (a.id === appt.id ? appt : a))
        : data.filter((a) => a.id !== appt.id);
    } else if (belongsHere) {
      next = [...data, appt];
    }

    if (next !== data) {
      queryClient.setQueryData<Appointment[]>(key, next);
    }
  }
}

export function useSchedulePageData(date: string, view: ViewType, filters?: ScheduleFilters) {
  const queryClient = useQueryClient();
  const { organizationId: authOrgId } = useAuth();

  const {
    data: appointments = [],
    isLoading: isLoadingAppointments,
    error: appointmentsError,
  } = useQuery({
    queryKey: [
      "schedule-appointments",
      date,
      view,
      filters?.status,
      filters?.types,
      filters?.therapists,
      filters?.patient,
    ],
    queryFn: async () => {
      try {
        let dateFrom = date;
        let dateTo = date;

        if (view === "week") {
          const startOfWeek = parseLocalDate(date);
          // Ajustar para o início da semana (segunda-feira como no componente)
          const day = startOfWeek.getDay();
          const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
          startOfWeek.setDate(diff);

          const endOfWeek = new Date(startOfWeek);
          endOfWeek.setDate(startOfWeek.getDate() + 6);

          dateFrom = toLocalYMD(startOfWeek);
          dateTo = toLocalYMD(endOfWeek);
        } else if (view === "month") {
          const startOfMonth = parseLocalDate(date);
          startOfMonth.setDate(1);

          const endOfMonth = parseLocalDate(date);
          endOfMonth.setMonth(endOfMonth.getMonth() + 1);
          endOfMonth.setDate(0);

          dateFrom = toLocalYMD(startOfMonth);
          dateTo = toLocalYMD(endOfMonth);
        }

        const res = await appointmentsApi.list({
          dateFrom,
          dateTo,
          limit: 500,
        });

        return (res?.data ?? [])
          .map((row) => mapAppointmentRowToCalendarAppointment(row as ScheduleAppointmentRow))
          .filter((appointment) => matchesScheduleFilters(appointment, filters));
      } catch (error) {
        logger.error("Error loading appointments", { error }, "useSchedulePage");
        throw error;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutos: após isso revalida em background
    // gcTime PRECISA ser >= maxAge do persistQueryClient (7 dias). Com 5min o
    // cache persistido (IndexedDB) era descartado na restauração e, ao logar, a
    // agenda mostrava skeleton em vez dos cards da última visita. Mantendo 24h,
    // os agendamentos anteriores hidratam INSTANTANEAMENTE e revalidam depois
    // (stale-while-revalidate). Ref: docs TanStack persistQueryClient (gcTime>=maxAge).
    gcTime: 1000 * 60 * 60 * 24,
    placeholderData: keepPreviousData,
  });

  const { data: therapists = [], isLoading: isLoadingTherapists } = useQuery({
    queryKey: ["schedule-therapists"],
    queryFn: async () => {
      try {
        const res = await profileApi.listTherapists();
        return res?.data ?? [];
      } catch (error) {
        logger.error("Error loading therapists", { error }, "useSchedulePage");
        return [];
      }
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 15,
  });

  const { data: tarefas = [], isLoading: isLoadingTarefas } = useTarefas();

  const { data: birthdaysToday = [], isLoading: isLoadingBirthdays } = useQuery({
    queryKey: ["schedule-birthdays"],
    queryFn: async () => {
      try {
        const res = await patientsApi.birthdays();
        return res?.data ?? [];
      } catch (error) {
        logger.error("Error loading birthdays", { error }, "useSchedulePage");
        return [];
      }
    },
    staleTime: 1000 * 60 * 60 * 2, // 2 horas (aniversários não mudam durante o dia)
    gcTime: 1000 * 60 * 60 * 24,
  });

  const staffBirthdaysToday = useMemo(
    () => therapists.filter((t) => isBirthdayToday(t.birth_date)),
    [therapists],
  );

  const createMutation = useMutation({
    mutationFn: async (data: { appointment: Record<string, unknown>; organizationId: string }) => {
      return await AppointmentService.createAppointment(data.appointment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["schedule-appointments"],
        exact: false,
      });
      toast.success("Agendamento criado com sucesso");
    },
    onError: (error) => {
      logger.error("Error creating appointment", { error }, "useSchedulePage");
      toast.error("Erro ao criar agendamento");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      appointment: Record<string, unknown>;
      organizationId: string;
    }) => {
      return await AppointmentService.updateAppointment(data.id, data.appointment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["schedule-appointments"],
        exact: false,
      });
      toast.success("Agendamento atualizado com sucesso");
    },
    onError: (error) => {
      logger.error("Error updating appointment", { error }, "useSchedulePage");
      toast.error("Erro ao atualizar agendamento");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (data: { id: string; organizationId: string }) => {
      return await AppointmentService.deleteAppointment(data.id, data.organizationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["schedule-appointments"],
        exact: false,
      });
      toast.success("Agendamento excluído com sucesso");
    },
    onError: (error) => {
      logger.error("Error deleting appointment", { error }, "useSchedulePage");
      toast.error("Erro ao excluir agendamento");
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (data: { id: string; status: string }) => {
      return await AppointmentService.updateStatus(data.id, data.status);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["schedule-appointments"],
      });
      toast.success("Status atualizado com sucesso");
    },
    onError: (error) => {
      logger.error("Error updating status", { error }, "useSchedulePage");
      toast.error("Erro ao atualizar status");
    },
  });

  const isLoading =
    isLoadingAppointments || isLoadingTherapists || isLoadingBirthdays || isLoadingTarefas;

  return {
    data: {
      appointments,
      therapists,
      patients: [],
      birthdaysToday,
      staffBirthdaysToday,
      tarefas,
      organizationId: authOrgId || "",
    } as SchedulePageData,
    mutations: {
      create: createMutation.mutateAsync,
      update: updateMutation.mutateAsync,
      delete: deleteMutation.mutateAsync,
      updateStatus: updateStatusMutation.mutateAsync,
    },
    isLoading,
    error: appointmentsError,
    refetch: () => {
      import("@/utils/cacheInvalidation").then(({ invalidateAppointmentsComprehensive }) => {
        invalidateAppointmentsComprehensive(queryClient, date, authOrgId || "");
      });
    },
  };
}
