import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { QueryKeys } from "@/hooks/queryKeys";
import { request } from "@/api/v2/base";
import { fisioLogger as logger } from "@/lib/errors/logger";
import type { PaginatedResponse } from "@/types/workers";

/**
 * Item do catálogo mestre de procedures (tabela procedure_catalog).
 * Expõe `name`/`description` como aliases de `name_pt`/`description_pt` para
 * manter os componentes de UI (ProcedureAutocomplete / SessionProceduresPanel)
 * estáveis — o backend responde com os campos canônicos *_pt.
 */
export interface ProcedureCatalogItem {
  code: string;
  name_pt: string;
  name_en: string | null;
  category: string;
  subcategory: string;
  description_pt: string | null;
  description_en: string | null;
  aliases_pt: string[];
  aliases_en: string[];
  equipment: string[] | null;
  default_duration_minutes: number | null;
  is_active: boolean;
  // Aliases convenientes para a UI
  name?: string;
  description?: string | null;
}

function normalizeItem(p: ProcedureCatalogItem): ProcedureCatalogItem {
  return {
    ...p,
    name: p.name_pt,
    description: p.description_pt ?? p.description_en ?? null,
  };
}

export const proceduresApi = {
  list: (params?: {
    q?: string;
    category?: string;
    limit?: number;
  }) => {
    const qs = new URLSearchParams(
      Object.fromEntries(
        Object.entries(params ?? {})
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, String(v)]),
      ),
    ).toString();
    return request<PaginatedResponse<ProcedureCatalogItem>>(
      `/api/procedures${qs ? `?${qs}` : ""}`,
    );
  },

  categories: () =>
    request<{
      data: Array<{
        code: string;
        name_pt: string;
        name_en: string;
        description: string | null;
      }>;
    }>("/api/procedures/categories"),

  byCode: (code: string) =>
    request<{ data: ProcedureCatalogItem }>(
      `/api/procedures/${encodeURIComponent(code)}`,
    ),
};

export const useProcedures = (params?: {
  q?: string;
  category?: string;
  limit?: number;
}) => {
  const { initialized, loading: authLoading, user } = useAuth();
  const authReady = initialized && !authLoading && !!user;

  const { data, isLoading, error } = useQuery({
    queryKey: QueryKeys.exercises.lists(params),
    queryFn: () => proceduresApi.list(params),
    staleTime: 1000 * 60 * 30,
    enabled: authReady,
    retry: 1,
  });

  const procedures: ProcedureCatalogItem[] = (
    Array.isArray(data?.data) ? data.data : []
  )
    .filter((p) => p.is_active !== false)
    .map(normalizeItem);

  const filtered = params?.q
    ? procedures.filter((p) => {
        const search = params.q!.toLowerCase();
        return (
          p.name_pt.toLowerCase().includes(search) ||
          p.name?.toLowerCase().includes(search) ||
          p.name_en?.toLowerCase().includes(search) ||
          p.code.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.aliases_pt?.some((a) => a.toLowerCase().includes(search)) ||
          p.aliases_en?.some((a) => a.toLowerCase().includes(search))
        );
      })
    : procedures;

  if (!authReady) {
    return { procedures: [], loading: true, error: null };
  }

  return {
    procedures: filtered,
    loading: isLoading,
    error,
  };
};
