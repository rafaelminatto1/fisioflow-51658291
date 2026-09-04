import { request } from "./base";

export interface IntakeTokenData {
  token: string;
  status: "pending" | "submitted" | "expired";
  org_name?: string;
  patient_name?: string;
  phone?: string;
  email?: string;
  form_data?: Record<string, unknown>;
}

export interface IntakeSubmitPayload {
  full_name: string;
  phone?: string;
  email?: string;
  cpf?: string;
  birth_date?: string;
  gender?: string;
  patient_type: "recovery" | "reabilitacao" | "ambos";
  sport_activity?: string;
  neighborhood?: string;
  main_complaint?: string;
  previous_surgeries?: string;
  acquisition_channel?: string;
}

export const intakeApi = {
  generateToken: (payload: {
    patient_id?: string;
    lead_id?: string;
    phone?: string;
    patient_name?: string;
  }) =>
    request<{
      data: {
        token: string;
        url: string;
        record: unknown;
      };
    }>("/api/intake/generate-token", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPublic: (token: string) =>
    request<{ data: IntakeTokenData }>(`/api/intake/public/${token}`),

  submitPublic: (token: string, payload: IntakeSubmitPayload) =>
    request<{
      success: boolean;
      patient_id: string;
      message: string;
    }>(`/api/intake/public/${token}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
