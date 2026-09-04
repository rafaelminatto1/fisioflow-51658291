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

export interface IntakeSurgeryItem {
  procedure: string;
  laterality: "direito" | "esquerdo" | "bilateral" | "nao_se_aplica" | string;
  approximate_date?: string;
}

export interface IntakeMedicationItem {
  name: string;
  dosage?: string;
  reason?: string;
}

export interface IntakePainPointItem {
  id: string;
  view: "front" | "back";
  regionCode: string;
  regionName: string;
  x: number;
  y: number;
  intensity: number;
  painType: string;
  description?: string;
}

export interface IntakeSubmitPayload {
  full_name: string;
  phone?: string;
  email?: string;
  cpf?: string;
  birth_date?: string;
  gender?: string;
  neighborhood?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  patient_type: "recovery" | "reabilitacao" | "ambos";
  sport_activity?: string;
  sport_frequency?: string;
  sport_level?: string;
  target_goal?: string;
  target_goal_date?: string;
  pain_limitation_score?: number;
  pathologies?: string[];
  other_pathology?: string;
  non_orthopedic_conditions?: string[];
  medications_list?: IntakeMedicationItem[];
  allergies_list?: string[];
  surgeries_list?: IntakeSurgeryItem[];
  previous_surgeries?: string;
  main_complaint?: string;
  pain_points?: IntakePainPointItem[];
  acquisition_channel?: string;
  layout_used?: "focus" | "classic";
  senior_mode_active?: boolean;
}

export const intakeApi = {
  generateToken: (payload: {
    patient_id?: string;
    lead_id?: string;
    phone?: string;
    patient_name?: string;
    layout?: "focus" | "classic";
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
