import { describe, expect, it } from "vitest";
import { normalizeCatalogAliases } from "../catalogAliases";

describe("normalizeCatalogAliases", () => {
  it("trims, deduplicates accent-insensitively and removes invalid values", () => {
    expect(normalizeCatalogAliases(["  Teste de Neer ", "teste de neer", "", 42, "Sinal de Neer"])).toEqual([
      "Teste de Neer",
      "Sinal de Neer",
    ]);
  });

  it("returns an empty list for a non-array input", () => {
    expect(normalizeCatalogAliases("Teste de Neer")).toEqual([]);
  });
});
