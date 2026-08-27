/**
 * Hook para listar estagiários (via Workers API).
 *
 * O estagiário é quem executa o atendimento; o fisioterapeuta responsável
 * continua vindo de `useTherapists`. Ver specs/estagiario-no-atendimento/spec.md.
 */

import { useQuery } from "@tanstack/react-query";
import { profileApi } from "@/api/v2";
import type { TherapistOption } from "./useTherapists";

export type InternOption = TherapistOption;

/** Valor do Select quando nenhum estagiário está selecionado */
export const INTERN_SELECT_NONE = "__none__" as const;

/** Placeholder exibido no dropdown de estagiário */
export const INTERN_PLACEHOLDER = "Sem estagiário";

export const INTERNS_QUERY_KEY = ["interns"] as const;

async function fetchInterns(): Promise<InternOption[]> {
  const res = await profileApi.listInterns();
  const list = (res?.data ?? []) as InternOption[];
  return list
    .map((i) => ({
      id: String(i.id),
      name: String(i.name ?? "Sem nome").trim(),
      crefito: i.crefito ? String(i.crefito).trim() : undefined,
      selectable: i.selectable !== false,
    }))
    .sort((a, b) => {
      // Mesma regra de useTherapists: quem pode receber atendimento novo antes;
      // desligados so aparecem para exibir o responsavel de registros antigos.
      if (a.selectable !== b.selectable) return a.selectable ? -1 : 1;
      return a.name.localeCompare(b.name, "pt-BR");
    });
}

export function useInterns() {
  const {
    data = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: INTERNS_QUERY_KEY,
    queryFn: fetchInterns,
    staleTime: 1000 * 60 * 5,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });
  return { interns: data, isLoading, isError };
}

/** Retorna o estagiário da lista pelo id, ou undefined */
export function getInternById(interns: InternOption[], id: string): InternOption | undefined {
  return interns.find((i) => i.id === id);
}
