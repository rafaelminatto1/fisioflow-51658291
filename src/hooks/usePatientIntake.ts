import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { intakeApi, IntakeTokenData, IntakeSubmitPayload } from "@/api/v2";

export function useGenerateIntakeToken() {
  return useMutation({
    mutationFn: async (payload: {
      patient_id?: string;
      lead_id?: string;
      phone?: string;
      patient_name?: string;
      layout?: "focus" | "classic";
    }) => {
      const res = await intakeApi.generateToken(payload);
      return res?.data;
    },
    onSuccess: (data) => {
      if (data?.url) {
        const fullUrl = `${window.location.origin}${data.url}`;
        navigator.clipboard.writeText(fullUrl).catch(() => {});
        toast.success("Link de triagem gerado e copiado para a área de transferência!");
      }
    },
    onError: () => {
      toast.error("Erro ao gerar link de triagem.");
    },
  });
}

export function usePublicIntake(token?: string) {
  return useQuery({
    queryKey: ["public-intake", token],
    queryFn: async () => {
      if (!token) return null;
      const res = await intakeApi.getPublic(token);
      return (res?.data ?? null) as IntakeTokenData | null;
    },
    enabled: !!token,
    retry: 1,
  });
}

export function useSubmitIntake(token: string) {
  return useMutation({
    mutationFn: async (payload: IntakeSubmitPayload) => {
      const res = await intakeApi.submitPublic(token, payload);
      return res;
    },
    onSuccess: () => {
      toast.success("Ficha de triagem enviada com sucesso!");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Erro ao enviar formulário de triagem.");
    },
  });
}
