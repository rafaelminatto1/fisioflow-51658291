import { request } from "./base";
import type { AppointmentRow, AppointmentsLastUpdated } from "@/types/workers";
import type { PatientRow } from "@/types/workers";

export const appointmentsApi = {
  list: (params?: {
    dateFrom?: string;
    dateTo?: string;
    therapistId?: string;
    status?: string;
    patientId?: string;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams(
      Object.fromEntries(
        Object.entries(params ?? {})
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, String(v)]),
      ),
    ).toString();
    return request<{ data: AppointmentRow[] }>(`/api/appointments${qs ? `?${qs}` : ""}`);
  },
  get: (id: string) =>
    request<{ data: AppointmentRow & { patient?: PatientRow | null } }>(`/api/appointments/${id}`),
  checkConflict: (data: {
    therapistId: string;
    date: string;
    startTime: string;
    endTime: string;
    excludeAppointmentId?: string;
  }) =>
    request<{ hasConflict: boolean; conflictingAppointments: unknown[] }>(
      "/api/appointments/check-conflict",
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    ),
  create: (data: Record<string, unknown>) =>
    request<{ data: AppointmentRow }>("/api/appointments", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  /**
   * Cria a série recorrente inteira num único INSERT no servidor.
   *
   * Substitui o laço de `create()` por ocorrência que rodava no cliente: além
   * de N round-trips, cair no meio deixava metade da série criada e nenhuma
   * marcada como série. Com `dryRun` devolve só o relatório de conflitos.
   */
  createBatch: (data: {
    occurrences: { date: string; start_time: string }[];
    dryRun?: boolean;
    [key: string]: unknown;
  }) =>
    request<{
      data:
        | AppointmentRow[]
        | {
            dryRun: true;
            total: number;
            conflicts: { date: string; startTime: string; capacity: number; total: number }[];
            occurrences: { date: string; startTime: string; endTime: string }[];
          };
      meta?: { recurrenceGroupId: string; created: number };
    }>("/api/appointments/batch", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  getSeries: (groupId: string) =>
    request<{ data: AppointmentRow[] }>(`/api/appointments/series/${groupId}`),
  updateSeries: (
    groupId: string,
    data: { scope?: "all" | "future"; fromDate?: string } & Record<string, unknown>,
  ) =>
    request<{ data: { updated: number; scope: string } }>(`/api/appointments/series/${groupId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteSeries: (groupId: string, opts?: { scope?: "all" | "future"; fromDate?: string }) => {
    const qs = new URLSearchParams(
      Object.fromEntries(
        Object.entries(opts ?? {})
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, String(v)]),
      ),
    ).toString();
    return request<{ data: { deleted: number; scope: string } }>(
      `/api/appointments/series/${groupId}${qs ? `?${qs}` : ""}`,
      { method: "DELETE" },
    );
  },
  update: (id: string, data: Partial<AppointmentRow> & Record<string, unknown>) =>
    request<{ data: AppointmentRow }>(`/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  cancel: (id: string, reason?: string) =>
    request<{ success: boolean }>(`/api/appointments/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify(reason ? { reason } : {}),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/api/appointments/${id}`, {
      method: "DELETE",
    }),
  restore: (id: string) =>
    request<{ data: AppointmentRow }>(`/api/appointments/${id}/restore`, {
      method: "POST",
    }),
  lastUpdated: () => request<{ data: AppointmentsLastUpdated }>("/api/appointments/last-updated"),
  generateQrToken: (id: string) =>
    request<{ data: { url: string; expiresAt: string } }>(`/api/appointments/${id}/qr-token`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};
