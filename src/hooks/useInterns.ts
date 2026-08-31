/**
 * Hook para listar estagiários (via Workers API).
 * Usado exclusivamente para controle/atribuição interna nas sessões clínicas.
 */

import { useQuery } from "@tanstack/react-query";
import { profileApi } from "@/api/v2";

export interface InternOption {
  id: string;
  name: string;
}

/** Valor do Select quando nenhum estagiário está selecionado */
export const INTERN_SELECT_NONE = "__none__" as const;

/** Placeholder exibido no dropdown de estagiário */
export const INTERN_PLACEHOLDER = "Estagiário (opcional)";

export const INTERNS_QUERY_KEY = ["interns"] as const;

async function fetchInterns(): Promise<InternOption[]> {
  const res = await profileApi.listInterns();
  const list = (res?.data ?? []) as InternOption[];
  return list
    .map((item) => ({
      id: String(item.id),
      name: String(item.name ?? "Sem nome").trim(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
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
export function getInternById(
  interns: InternOption[],
  id: string,
): InternOption | undefined {
  return interns.find((item) => item.id === id);
}
