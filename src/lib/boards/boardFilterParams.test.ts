import { describe, expect, it } from "vitest";

import {
  EMPTY_BOARD_FILTERS,
  hasFilterParams,
  readFiltersFromParams,
  writeFiltersToParams,
} from "./boardFilterParams";

const params = (qs: string) => new URLSearchParams(qs);

describe("hasFilterParams", () => {
  it("distingue uma URL com filtros de uma sem", () => {
    expect(hasFilterParams(params(""))).toBe(false);
    expect(hasFilterParams(params("view=kanban"))).toBe(false);
    expect(hasFilterParams(params("q=joelho"))).toBe(true);
  });
});

describe("readFiltersFromParams", () => {
  it("lê todos os filtros de uma query completa", () => {
    const f = readFiltersFromParams(params("q=joelho&etiquetas=a,b&pendentes=1&filtro=mine"));
    expect(f).toEqual({
      search: "joelho",
      filterLabelIds: ["a", "b"],
      filterPendingChecklist: true,
      quickFilter: "mine",
    });
  });

  it("devolve filtros vazios para uma query vazia", () => {
    expect(readFiltersFromParams(params(""))).toEqual(EMPTY_BOARD_FILTERS);
  });

  it("descarta um filtro rápido desconhecido em vez de aplicá-lo", () => {
    // Uma URL editada à mão não pode ativar um filtro que o board não conhece.
    expect(readFiltersFromParams(params("filtro=drop_table")).quickFilter).toBeNull();
  });

  it("ignora ids de etiqueta vazios de uma lista malformada", () => {
    expect(readFiltersFromParams(params("etiquetas=,a,,b,")).filterLabelIds).toEqual(["a", "b"]);
  });

  it("trata qualquer valor diferente de 1 em pendentes como desligado", () => {
    expect(readFiltersFromParams(params("pendentes=true")).filterPendingChecklist).toBe(false);
    expect(readFiltersFromParams(params("pendentes=1")).filterPendingChecklist).toBe(true);
  });
});

describe("writeFiltersToParams", () => {
  it("omite filtros vazios para não poluir a URL", () => {
    expect(writeFiltersToParams(EMPTY_BOARD_FILTERS).toString()).toBe("");
  });

  it("remove da URL um filtro que foi desligado", () => {
    const next = writeFiltersToParams(EMPTY_BOARD_FILTERS, params("q=antigo&pendentes=1"));
    expect(next.toString()).toBe("");
  });

  it("preserva parâmetros que não são de filtro", () => {
    const next = writeFiltersToParams(
      { ...EMPTY_BOARD_FILTERS, search: "joelho" },
      params("view=kanban"),
    );
    expect(next.get("view")).toBe("kanban");
    expect(next.get("q")).toBe("joelho");
  });

  it("descarta busca que é só espaço em branco", () => {
    expect(writeFiltersToParams({ ...EMPTY_BOARD_FILTERS, search: "   " }).toString()).toBe("");
  });

  it("faz round-trip de um conjunto completo de filtros", () => {
    const original = {
      search: "dor lombar",
      filterLabelIds: ["l1", "l2"],
      filterPendingChecklist: true,
      quickFilter: "overdue",
    };
    expect(readFiltersFromParams(writeFiltersToParams(original))).toEqual(original);
  });
});
