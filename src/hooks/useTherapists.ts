/**
 * Hook para listar fisioterapeutas (via Workers API).
 * Retorna id, nome e CREFITO para uso em selects e exibição em evoluções/agenda.
 */

import { useQuery } from "@tanstack/react-query";
import { profileApi } from "@/api/v2";

export interface TherapistOption {
  id: string;
  name: string;
  crefito?: string;
  /**
   * `false` quando o profissional nao pode receber atendimento novo (desligado,
   * ou papel que nao e fisioterapeuta) mas ainda e responsavel por registros
   * antigos. A lista precisa devolve-lo para o <Select> conseguir EXIBIR o
   * responsavel; a UI marca como "(inativo)" e desabilita a escolha.
   * Ausente na resposta = selecionavel, para nao quebrar consumidores antigos.
   */
  selectable?: boolean;
}

/** Valor do Select quando nenhum fisioterapeuta está selecionado */
export const THERAPIST_SELECT_NONE = "__none__" as const;

/** Placeholder exibido no dropdown de fisioterapeuta */
export const THERAPIST_PLACEHOLDER = "Escolher fisioterapeuta";

export const THERAPISTS_QUERY_KEY = ["therapists"] as const;

async function fetchTherapists(): Promise<TherapistOption[]> {
  const res = await profileApi.listTherapists();
  const list = (res?.data ?? []) as TherapistOption[];
  return list
    .map((t) => ({
      id: String(t.id),
      name: String(t.name ?? "Sem nome").trim(),
      crefito: t.crefito ? String(t.crefito).trim() : undefined,
      selectable: t.selectable !== false,
    }))
    .sort((a, b) => {
      // Quem pode receber atendimento novo primeiro; inativos ficam no fim,
      // presentes so para exibir o responsavel de registros antigos.
      if (a.selectable !== b.selectable) return a.selectable ? -1 : 1;
      return a.name.localeCompare(b.name, "pt-BR");
    });
}

export function useTherapists() {
  const {
    data = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: THERAPISTS_QUERY_KEY,
    queryFn: fetchTherapists,
    staleTime: 1000 * 60 * 5,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });
  return { therapists: data, isLoading, isError };
}

/** Formata label do fisioterapeuta para dropdown (nome + CREFITO se houver) */
export function formatTherapistLabel(t: TherapistOption): string {
  const base = t.crefito ? `${t.name} (${t.crefito})` : t.name;
  return t.selectable === false ? `${base} — inativo` : base;
}

/** `true` quando o profissional so pode ser exibido, nao escolhido. */
export function isTherapistInactive(t: TherapistOption): boolean {
  return t.selectable === false;
}

/** Retorna o fisioterapeuta da lista pelo id, ou undefined */
export function getTherapistById(
  therapists: TherapistOption[],
  id: string,
): TherapistOption | undefined {
  return therapists.find((t) => t.id === id);
}
