import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { patientPortalApi } from "@/api/v2/patientPortal";
import { exerciseSessionsApi } from "@/api/v2/rehab";
import { toast } from "@/hooks/use-toast";
import { format, subDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";

const KEYS = {
  profile: ["patient-portal", "profile"],
  appointments: (status?: string) => ["patient-portal", "appointments", status ?? "all"],
  exercises: ["patient-portal", "exercises"],
  exerciseHistory: ["patient-portal", "exercise-history"],
  notifications: ["patient-portal", "notifications"],
  progress: ["patient-portal", "progress"],
  stats: ["patient-portal", "stats"],
  financial: ["patient-portal", "financial"],
  medicalRequests: ["patient-portal", "medical-requests"],
};

export function usePortalProfile() {
  return useQuery({
    queryKey: KEYS.profile,
    queryFn: patientPortalApi.getProfile,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePortalAppointments(status?: string) {
  return useQuery({
    queryKey: KEYS.appointments(status),
    queryFn: () => patientPortalApi.getAppointments({ status, limit: 50 }),
    staleTime: 2 * 60 * 1000,
  });
}

export function usePortalExercises() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: KEYS.exercises,
    queryFn: patientPortalApi.getExercises,
    staleTime: 3 * 60 * 1000,
  });

  const complete = useMutation({
    mutationFn: async ({
      assignmentId,
      data,
    }: {
      assignmentId: string;
      data: { sets_done?: number; reps_done?: number; pain_level?: number; notes?: string };
    }) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        try {
          const storage = typeof window !== "undefined" ? window.localStorage : null;
          if (storage) {
            const queue = JSON.parse(storage.getItem("fisioflow_offline_exercises") || "[]");
            queue.push({ assignmentId, data, timestamp: Date.now() });
            storage.setItem("fisioflow_offline_exercises", JSON.stringify(queue));
          }
        } catch (e) {}
        return { offline: true };
      }
      return patientPortalApi.completeExercise(assignmentId, data);
    },
    onMutate: async ({ assignmentId, data }) => {
      await qc.cancelQueries({ queryKey: KEYS.exercises });
      const prev = qc.getQueryData(KEYS.exercises);
      qc.setQueryData(KEYS.exercises, (old: any) => {
        if (!old || !Array.isArray(old)) return old;
        return old.map((ex: any) =>
          ex.id === assignmentId ? { ...ex, completed_today: true, ...data } : ex,
        );
      });
      return { prev };
    },
    onSuccess: (data) => {
      if (data && (data as any).offline) {
        toast({
          title: "Salvo offline",
          description: "O exercício será sincronizado quando houver conexão. 💪",
        });
      } else {
        toast({
          title: "Exercício registrado!",
          description: "Continue assim! 💪 Você ganhou XP!",
        });
      }
      qc.invalidateQueries({ queryKey: KEYS.progress });
      qc.invalidateQueries({ queryKey: KEYS.stats });
    },
    onError: (err, vars, context) => {
      if (context?.prev) qc.setQueryData(KEYS.exercises, context.prev);
      toast({ title: "Erro ao registrar exercício", variant: "destructive" });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: KEYS.exercises });
    },
  });

  return { ...query, complete };
}

export function usePortalExerciseHistory(patientId?: string) {
  return useQuery({
    queryKey: [...KEYS.exerciseHistory, patientId],
    queryFn: async () => {
      if (!patientId) return [];

      const res = await exerciseSessionsApi.list({ patientId, limit: 50 });
      const sessions = res.data || [];

      // Construir os últimos 7 dias
      const last7Days = Array.from({ length: 7 }).map((_, i) => {
        const date = subDays(new Date(), 6 - i);
        return {
          date,
          day: format(date, "eee", { locale: ptBR }).replace(/^\w/, (c) => c.toUpperCase()),
          completed: 0,
        };
      });

      // Distribuir sessões concluídas
      sessions.forEach((session) => {
        if (!session.completed || !session.start_time) return;
        const sessionDate = new Date(session.start_time);

        const dayEntry = last7Days.find((d) => isSameDay(d.date, sessionDate));
        if (dayEntry) {
          dayEntry.completed += 100; // Simplificação: se tem sessão concluída, ganha 100.
        }
      });

      // Limitar máximo a 100%
      return last7Days.map((d) => ({
        day: d.day,
        completed: Math.min(d.completed, 100),
      }));
    },
    enabled: !!patientId,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePortalNotifications() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: KEYS.notifications,
    queryFn: patientPortalApi.getNotifications,
    refetchInterval: 60_000,
  });

  const markRead = useMutation({
    mutationFn: patientPortalApi.markNotificationRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.notifications }),
  });

  const markAllRead = useMutation({
    mutationFn: patientPortalApi.markAllNotificationsRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.notifications }),
  });

  const unreadCount = (query.data ?? []).filter((n) => !n.read).length;

  return { ...query, markRead, markAllRead, unreadCount };
}

export function usePortalProgress() {
  return useQuery({
    queryKey: KEYS.progress,
    queryFn: patientPortalApi.getProgress,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePortalStats() {
  return useQuery({
    queryKey: KEYS.stats,
    queryFn: patientPortalApi.getStats,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePortalAppointmentActions() {
  const qc = useQueryClient();

  const confirm = useMutation({
    mutationFn: (id: string) => patientPortalApi.confirmAppointment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient-portal", "appointments"] });
      toast({ title: "Consulta confirmada!" });
    },
    onError: () => toast({ title: "Erro ao confirmar consulta", variant: "destructive" }),
  });

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      patientPortalApi.cancelAppointment(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient-portal", "appointments"] });
      toast({ title: "Consulta cancelada" });
    },
    onError: () => toast({ title: "Erro ao cancelar consulta", variant: "destructive" }),
  });

  return { confirm, cancel };
}

export function usePortalFinancial() {
  return useQuery({
    queryKey: KEYS.financial,
    queryFn: patientPortalApi.getFinancial,
    staleTime: 2 * 60 * 1000,
  });
}

export function usePortalMedicalRequests() {
  return useQuery({
    queryKey: KEYS.medicalRequests,
    queryFn: patientPortalApi.getMedicalRequests,
    staleTime: 3 * 60 * 1000,
  });
}

export function usePortalUploadExam() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, type }: { file: File; type?: string }) => {
      // 1. Obter Presigned URL
      const { uploadUrl } = await patientPortalApi.getMediaUploadUrl({
        filename: file.name,
        contentType: file.type,
        type: type || "exame",
      });

      // 2. Enviar arquivo diretamente para o Cloudflare R2
      const res = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });

      if (!res.ok) {
        throw new Error("Falha no envio do arquivo para o armazenamento");
      }

      return { success: true };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.medicalRequests });
      toast({
        title: "Exame enviado com sucesso!",
        description: "Seu fisioterapeuta já tem acesso ao documento.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao enviar exame",
        description: "Tente novamente ou envie via WhatsApp para a clínica.",
        variant: "destructive",
      });
    },
  });
}
