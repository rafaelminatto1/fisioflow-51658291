import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { QueryKeys } from "@/hooks/queryKeys";
import { request } from "@/api/v2/base";
import { fisioLogger as logger } from "@/lib/errors/logger";
import type { PaginatedResponse } from "@/types/workers";

export interface ProcedureCatalogItem {
  code: string;
  name_pt: string;
  name_en: string | null;
  category: string;
  subcategory: string;
  description_pt: string | null;
  aliases_pt: string[];
  aliases_en: string[];
  equipment: string[] | null;
  default_duration_minutes: number | null;
  is_active: boolean;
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
    request<{ data: Array<{ code: string; name_pt: string; name_en: string | null; description: string | null }> }>(
      "/api/procedures/categories",
    ),

  byCode: (code: string) =>
    request<{ data: ProcedureCatalogItem }>(
      `/api/procedures/${encodeURIComponent(code)}`,
    ),

  searchByAlias: (term: string) =>
    request<{ data: ProcedureCatalogItem[] }>(
      `/api/procedures/search?alias=${encodeURIComponent(term)}`,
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
    staleTime: 1000 * 60 * 30, // 30 min cache
    enabled: authReady,
    retry: 1,
  });

  const procedures: ProcedureCatalogItem[] = (
    Array.isArray(data?.data) ? data.data : []
  ).filter((p) => p.is_active !== false);

  // Bilingual filter (PT + EN aliases)
  const filtered = params?.q
    ? procedures.filter((p) => {
        const search = params.q!.toLowerCase();
        return (
          p.name_pt.toLowerCase().includes(search) ||
          p.name_en?.toLowerCase().includes(search) ||
          p.code.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.subcategory.toLowerCase().includes(search) ||
          p.aliases_pt?.some((a) => a.toLowerCase().includes(search)) ||
          p.aliases_en?.some((a) => a.toLowerCase().includes(search))
        );
      })
    : procedures;

  if (!authReady) {
    return {
      procedures: [],
      loading: true,
      error: null,
    };
  }

  return {
    procedures: filtered,
    loading: isLoading,
    error,
  };
};
