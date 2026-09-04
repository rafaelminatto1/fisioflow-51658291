import { request } from "./base";

function withQuery(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  if (!params) return path;
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  }
  const query = searchParams.toString();
  return query ? `${path}?${query}` : path;
}

export interface AttendanceCard {
  id: string;
  organization_id: string;
  patient_id: string;
  card_number: number;
  package_id?: string | null;
  modality: "recovery" | "reabilitacao" | "avulsa" | "pilates" | string;
  total_sessions: number;
  completed_sessions: number;
  is_active: boolean;
  status: "active" | "completed" | "renewed" | string;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AttendanceItem {
  id: string;
  card_id: string;
  session_number: number; // 1 a 10
  appointment_id?: string | null;
  session_date: string;
  session_time?: string | null;
  signature_data?: string | null;
  signed_at?: string | null;
  payment_status: "pago" | "pendente" | "isento" | string;
  payment_method?: "pix" | "cartao" | "dinheiro" | "pacote" | string | null;
  therapist_id?: string | null;
  therapist_name?: string | null;
  therapist_name_resolved?: string | null;
  notes?: string | null;
}

export interface TodayAppointmentPresence {
  appointment_id: string;
  patient_id: string;
  patient_name: string;
  patient_phone?: string | null;
  patient_type?: string | null;
  sport_activity?: string | null;
  neighborhood?: string | null;
  appointment_date: string;
  start_time: string;
  end_time: string;
  appointment_status: string;
  billing_status?: string | null;
  payment_status?: string | null;
  therapist_name?: string | null;
  card_id?: string | null;
  card_number?: number | null;
  modality?: string | null;
  total_sessions?: number | null;
  completed_sessions?: number | null;
  card_is_active?: boolean | null;
  signed_item_id?: string | null;
  signed_session_number?: number | null;
  signed_at?: string | null;
  signature_data?: string | null;
  session_payment_status?: string | null;
}

export interface PatientPresenceDetail {
  patient: {
    id: string;
    full_name: string;
    phone?: string | null;
    email?: string | null;
    patient_type?: string | null;
    sport_activity?: string | null;
    neighborhood?: string | null;
    main_complaint?: string | null;
  };
  card: AttendanceCard;
  items: AttendanceItem[];
}

export const presenceApi = {
  listToday: (date?: string) =>
    request<{ data: TodayAppointmentPresence[]; date: string }>(
      withQuery("/api/presence/today", date ? { date } : undefined),
    ),

  getPatientCard: (patientId: string) =>
    request<{ data: PatientPresenceDetail }>(`/api/presence/patient/${patientId}`),

  sign: (payload: {
    card_id: string;
    patient_id: string;
    session_number: number;
    signature_data: string;
    appointment_id?: string | null;
    session_date?: string;
    session_time?: string;
    payment_status?: string;
    payment_method?: string;
    therapist_id?: string;
    notes?: string;
  }) =>
    request<{
      data: {
        item: AttendanceItem;
        completed_sessions: number;
        card_id: string;
      };
    }>("/api/presence/sign", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePayment: (
    itemId: string,
    payload: { payment_status: "pago" | "pendente" | "isento"; payment_method?: string },
  ) =>
    request<{ data: AttendanceItem }>(`/api/presence/item/${itemId}/payment`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  newCard: (patientId: string, payload?: { modality?: string; package_id?: string }) =>
    request<{ data: { card: AttendanceCard; items: AttendanceItem[] } }>(
      `/api/presence/patient/${patientId}/new-card`,
      {
        method: "POST",
        body: JSON.stringify(payload || {}),
      },
    ),
};
