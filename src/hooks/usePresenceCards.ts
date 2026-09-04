import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  presenceApi,
  TodayAppointmentPresence,
  PatientPresenceDetail,
  AttendanceItem,
  AttendanceCard,
} from "@/api/v2";

export type {
  TodayAppointmentPresence,
  PatientPresenceDetail,
  AttendanceItem,
  AttendanceCard,
};

export function useTodayPresence(date?: string) {
  return useQuery({
    queryKey: ["presence-today", date],
    queryFn: async () => {
      const res = await presenceApi.listToday(date);
      return (res?.data ?? []) as TodayAppointmentPresence[];
    },
    refetchInterval: 30000, // Atualiza automaticamente a cada 30s
  });
}

export function usePatientPresenceCard(patientId?: string) {
  return useQuery({
    queryKey: ["presence-card", patientId],
    queryFn: async () => {
      if (!patientId) return null;
      const res = await presenceApi.getPatientCard(patientId);
      return (res?.data ?? null) as PatientPresenceDetail | null;
    },
    enabled: !!patientId,
  });
}

export function useSignPresence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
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
    }) => {
      const res = await presenceApi.sign(payload);
      return res?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["presence-today"] });
      queryClient.invalidateQueries({ queryKey: ["presence-card", variables.patient_id] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success(
        `Presença da Sessão Nº ${variables.session_number} assinada e confirmada!`,
      );
    },
    onError: (err: any) => {
      toast.error(err?.message || "Erro ao registrar assinatura de presença.");
    },
  });
}

export function useUpdatePresencePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      itemId,
      payment_status,
      payment_method,
      patientId,
    }: {
      itemId: string;
      payment_status: "pago" | "pendente" | "isento";
      payment_method?: string;
      patientId?: string;
    }) => {
      const res = await presenceApi.updatePayment(itemId, {
        payment_status,
        payment_method,
      });
      return { data: res?.data, patientId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["presence-today"] });
      if (data.patientId) {
        queryClient.invalidateQueries({ queryKey: ["presence-card", data.patientId] });
      }
      toast.success("Status de pagamento atualizado.");
    },
    onError: () => {
      toast.error("Erro ao atualizar pagamento da sessão.");
    },
  });
}

export function useNewPresenceCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      patientId,
      modality,
      package_id,
    }: {
      patientId: string;
      modality?: string;
      package_id?: string;
    }) => {
      const res = await presenceApi.newCard(patientId, { modality, package_id });
      return res?.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["presence-card", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["presence-today"] });
      toast.success("Nova Ficha de 10 Sessões iniciada com sucesso!");
    },
    onError: () => {
      toast.error("Erro ao iniciar nova ficha de sessões.");
    },
  });
}
