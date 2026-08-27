import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { schedulingApi, type ClinicPricing } from "@/api/v2";
import { toast } from "@/hooks/use-toast";
import { PRECOS, MAX_PARCELAS } from "@/config/pricing";

export const CLINIC_PRICING_QUERY_KEY = ["clinic-pricing"] as const;

/** O que o código usa quando a clínica nunca configurou nada. */
export const PRECOS_PADRAO: ClinicPricing = {
  avulsa: PRECOS.avulsa,
  pacote: PRECOS.pacote,
  pix: PRECOS.pix,
  pacote10: PRECOS.pacote10,
  pacote10Pix: PRECOS.pacote10Pix,
  pacote5: PRECOS.pacote5,
  maxParcelas: MAX_PARCELAS,
};

/**
 * Preços vigentes da clínica.
 *
 * Antes os valores eram literais em quatro arquivos do front — mudar preço
 * exigia deploy. Agora vêm de `clinic_pricing`, e quem nunca configurou
 * continua com os mesmos números de antes, vindos de `@/config/pricing`.
 *
 * Nunca fica sem resposta: falha de rede cai no padrão em vez de zerar a tela.
 */
export function useClinicPricing() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: CLINIC_PRICING_QUERY_KEY,
    queryFn: async () => {
      const res = await schedulingApi.settings.pricing.get();
      return (res?.data ?? null) as ClinicPricing | null;
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const salvar = useMutation({
    mutationFn: async (valores: Partial<ClinicPricing>) => {
      const res = await schedulingApi.settings.pricing.upsert(valores);
      return res?.data ?? null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CLINIC_PRICING_QUERY_KEY });
      toast({ title: "Preços salvos", description: "A tabela da clínica foi atualizada." });
    },
    onError: (erro: any) => {
      toast({
        variant: "destructive",
        title: "Não deu para salvar os preços",
        description: erro?.payload?.error || erro?.message || "Tente novamente.",
      });
    },
  });

  return {
    /** Sempre preenchido: o da clínica, ou o padrão do código. */
    precos: { ...PRECOS_PADRAO, ...data } as ClinicPricing,
    /** `true` quando a clínica tem tabela própria gravada. */
    configurado: Boolean(data),
    isLoading,
    salvar: salvar.mutateAsync,
    isSaving: salvar.isPending,
  };
}

/** Valor avulso que vale para este paciente: o dele, ou o da clínica. */
export function valorDaSessaoDoPaciente(
  paciente: { session_value?: number | null } | null | undefined,
  precos: ClinicPricing,
): number {
  const proprio = paciente?.session_value;
  return typeof proprio === "number" && proprio > 0 ? proprio : precos.avulsa;
}
