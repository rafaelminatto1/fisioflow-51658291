import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const listTherapists = vi.fn();
vi.mock("@/api/v2", () => ({ profileApi: { listTherapists: () => listTherapists() } }));

import {
  useTherapists,
  formatTherapistLabel,
  isTherapistInactive,
  getTherapistById,
} from "../useTherapists";

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
};

describe("useTherapists", () => {
  beforeEach(() => listTherapists.mockReset());

  it("ordena selecionáveis antes dos inativos, e por nome dentro de cada grupo", async () => {
    listTherapists.mockResolvedValue({
      data: [
        { id: "1", name: "Isabella", crefito: "111", selectable: false },
        { id: "2", name: "Zilda", selectable: true },
        { id: "3", name: "Amanda", crefito: "333", selectable: true },
        { id: "4", name: "Fábio", selectable: false },
      ],
    });

    const { result } = renderHook(() => useTherapists(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.therapists.map((t) => t.name)).toEqual([
      "Amanda",
      "Zilda",
      "Fábio",
      "Isabella",
    ]);
  });

  it("`selectable` ausente na resposta é tratado como selecionável", async () => {
    listTherapists.mockResolvedValue({ data: [{ id: "1", name: "Amanda" }] });
    const { result } = renderHook(() => useTherapists(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.therapists[0].selectable).toBe(true);
  });

  it("o responsável inativo continua na lista — é o que permite o Select exibi-lo", async () => {
    listTherapists.mockResolvedValue({
      data: [{ id: "inativa", name: "Isabella", crefito: "111", selectable: false }],
    });
    const { result } = renderHook(() => useTherapists(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(getTherapistById(result.current.therapists, "inativa")?.name).toBe("Isabella");
  });
});

describe("formatTherapistLabel", () => {
  it("nome + CREFITO quando há registro", () => {
    expect(formatTherapistLabel({ id: "1", name: "Amanda", crefito: "123" })).toBe("Amanda (123)");
  });
  it("marca o inativo para não parecer opção normal", () => {
    expect(formatTherapistLabel({ id: "1", name: "Isabella", crefito: "1", selectable: false })).toBe(
      "Isabella (1) — inativo",
    );
    expect(formatTherapistLabel({ id: "2", name: "Rafael", selectable: false })).toBe(
      "Rafael — inativo",
    );
  });
  it("sem selectable não sufixa nada", () => {
    expect(formatTherapistLabel({ id: "1", name: "Amanda" })).toBe("Amanda");
  });
});

describe("isTherapistInactive", () => {
  it("só é inativo com selectable false explícito", () => {
    expect(isTherapistInactive({ id: "1", name: "A", selectable: false })).toBe(true);
    expect(isTherapistInactive({ id: "1", name: "A", selectable: true })).toBe(false);
    expect(isTherapistInactive({ id: "1", name: "A" })).toBe(false);
  });
});
