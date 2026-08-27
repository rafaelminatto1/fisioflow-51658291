export interface BoardFilters {
  search: string;
  filterLabelIds: string[];
  filterPendingChecklist: boolean;
  quickFilter: string | null;
}

export const EMPTY_BOARD_FILTERS: BoardFilters = {
  search: "",
  filterLabelIds: [],
  filterPendingChecklist: false,
  quickFilter: null,
};

/** Nomes curtos: a URL do board é feita para ser colada num chat. */
const PARAM = {
  search: "q",
  labels: "etiquetas",
  checklist: "pendentes",
  quick: "filtro",
} as const;

/** Só estes valores vêm dos botões de filtro rápido; qualquer outro é ignorado. */
const VALID_QUICK_FILTERS = new Set(["mine", "overdue", "high_priority", "no_assignee"]);

export function hasFilterParams(params: URLSearchParams): boolean {
  return Object.values(PARAM).some((key) => params.has(key));
}

/**
 * Lê filtros de uma query string. Tolerante por natureza — a URL pode ter sido
 * editada à mão ou truncada ao ser colada, e nesse caso o filtro inválido é
 * descartado em vez de quebrar o board.
 */
export function readFiltersFromParams(params: URLSearchParams): BoardFilters {
  const quick = params.get(PARAM.quick);

  return {
    search: params.get(PARAM.search) ?? "",
    filterLabelIds: (params.get(PARAM.labels) ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
    filterPendingChecklist: params.get(PARAM.checklist) === "1",
    quickFilter: quick && VALID_QUICK_FILTERS.has(quick) ? quick : null,
  };
}

/**
 * Aplica os filtros sobre os parâmetros existentes, preservando qualquer outro
 * parâmetro da URL. Filtros vazios são removidos para a URL não encher de lixo.
 */
export function writeFiltersToParams(
  filters: BoardFilters,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const next = new URLSearchParams(base);

  const set = (key: string, value: string | null) => {
    if (value) next.set(key, value);
    else next.delete(key);
  };

  set(PARAM.search, filters.search.trim() || null);
  set(PARAM.labels, filters.filterLabelIds.length ? filters.filterLabelIds.join(",") : null);
  set(PARAM.checklist, filters.filterPendingChecklist ? "1" : null);
  set(
    PARAM.quick,
    filters.quickFilter && VALID_QUICK_FILTERS.has(filters.quickFilter)
      ? filters.quickFilter
      : null,
  );

  return next;
}
