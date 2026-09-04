import { request } from "./base";

export interface PortalAppointment {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  status: string;
  therapist_name: string;
  type: string;
  notes?: string;
  location?: string;
  can_cancel?: boolean;
  can_confirm?: boolean;
}

export interface PortalExercise {
  id: string;
  assignment_id: string;
  exercise_id: string;
  name: string;
  description?: string;
  video_url?: string;
  image_url?: string;
  sets: number;
  reps: number;
  duration_seconds?: number;
  rest_seconds?: number;
  frequency: string;
  completed_today?: boolean;
  total_completions?: number;
  notes?: string;
}

export interface PortalNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  created_at: string;
  action_url?: string;
}

export interface PortalProgress {
  total_sessions: number;
  sessions_this_month: number;
  exercises_completed: number;
  streak_days: number;
  next_goal?: string;
  progress_percentage: number;
  pain_trend?: "improving" | "stable" | "worsening";
}

export interface PortalStats {
  total_appointments: number;
  completed_appointments: number;
  upcoming_appointments: number;
  exercises_assigned: number;
  exercises_completed_week: number;
  days_in_treatment: number;
}

export interface PortalExerciseHistory {
  date: string; // YYYY-MM-DD
  completed: number; // Percentage 0-100 or count
  total_assigned: number;
}

export interface PortalProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  birth_date?: string;
  avatar_url?: string;
  main_condition?: string;
  therapist_name?: string;
  start_date?: string;
}

export const patientPortalApi = {
  async requestOtp(phone: string): Promise<{ message: string; dev_otp?: string }> {
    return request<{ message: string; dev_otp?: string }>("/api/patient-portal/auth/request-otp", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
  },

  async verifyOtp(
    phone: string,
    code: string,
  ): Promise<{ token: string; patientId: string; phone: string; role: string }> {
    return request<{ token: string; patientId: string; phone: string; role: string }>(
      "/api/patient-portal/auth/verify-otp",
      {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      },
    );
  },

  async getProfile(): Promise<PortalProfile> {
    const res = await request<{ data: PortalProfile }>("/api/patient-portal/profile");
    return res.data;
  },

  async getAppointments(params?: {
    status?: string;
    limit?: number;
  }): Promise<PortalAppointment[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.limit) qs.set("limit", String(params.limit));
    const res = await request<{ data: PortalAppointment[] }>(
      `/api/patient-portal/appointments?${qs}`,
    );
    return res.data ?? [];
  },

  async confirmAppointment(id: string): Promise<void> {
    await request(`/api/patient-portal/appointments/${id}/confirm`, { method: "POST" });
  },

  async cancelAppointment(id: string, reason?: string): Promise<void> {
    await request(`/api/patient-portal/appointments/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  async getExercises(): Promise<PortalExercise[]> {
    const res = await request<{ data: PortalExercise[] }>("/api/patient-portal/exercises");
    return res.data ?? [];
  },

  async completeExercise(
    assignmentId: string,
    data: { sets_done?: number; reps_done?: number; pain_level?: number; notes?: string },
  ): Promise<void> {
    await request(`/api/patient-portal/exercises/${assignmentId}/complete`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getNotifications(): Promise<PortalNotification[]> {
    const res = await request<{ data: PortalNotification[] }>("/api/patient-portal/notifications");
    return res.data ?? [];
  },

  async markNotificationRead(id: string): Promise<void> {
    await request(`/api/patient-portal/notifications/${id}/read`, { method: "POST" });
  },

  async markAllNotificationsRead(): Promise<void> {
    await request("/api/patient-portal/notifications/read-all", { method: "POST" });
  },

  async getProgress(): Promise<PortalProgress> {
    const res = await request<{ data: PortalProgress }>("/api/patient-portal/progress");
    return res.data;
  },

  async getStats(): Promise<PortalStats> {
    const res = await request<{ data: PortalStats }>("/api/patient-portal/stats");
    return res.data;
  },

  async getExerciseHistory(): Promise<PortalExerciseHistory[]> {
    const res = await request<{ data: PortalExerciseHistory[] }>(
      "/api/patient-portal/exercises/history",
    );
    return res.data ?? [];
  },

  async getFinancial(): Promise<PortalFinancialData> {
    const res = await request<{ data: PortalFinancialData }>("/api/patient-portal/financial");
    return res.data;
  },

  async getMedicalRequests(): Promise<PortalMedicalRequest[]> {
    const res = await request<{ data: PortalMedicalRequest[] }>(
      "/api/patient-portal/media/medical-requests",
    );
    return res.data ?? [];
  },

  async getMediaAccessUrl(r2Key: string): Promise<string> {
    const res = await request<{ url: string }>(`/api/patient-portal/media/access-url/${r2Key}`);
    return res.url;
  },

  async getMediaUploadUrl(data: {
    filename: string;
    contentType?: string;
    type?: string;
  }): Promise<{ uploadUrl: string; r2Key: string; fileId: string }> {
    return request<{ uploadUrl: string; r2Key: string; fileId: string }>(
      "/api/patient-portal/media/upload-url",
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  },
};

export interface PortalPackage {
  id: string;
  name: string;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  price: string;
  status: string;
  expiresAt?: string;
}

export interface PortalPayment {
  id: string;
  amount: string;
  paymentMethod?: string;
  status: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
}

export interface PortalPendingCharge {
  id: string;
  description?: string;
  amount: string;
  dueDate?: string;
  status: string;
}

export interface PortalFinancialData {
  packages: PortalPackage[];
  payments: PortalPayment[];
  pendingCharges: PortalPendingCharge[];
  clinicPix: {
    key: string;
    keyType: string;
    receiverName: string;
  };
}

export interface PortalMedicalRequest {
  id: string;
  request_type: string;
  title: string;
  requested_by?: string;
  scheduled_date?: string;
  completed_date?: string;
  status: string;
  notes?: string;
  file_r2_key?: string;
  created_at: string;
}
