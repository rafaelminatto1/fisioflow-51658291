import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const listInterns = vi.fn();
vi.mock("@/api/v2", () => ({ profileApi: { listInterns: () => listInterns() } }));

import { useInterns, getInternById } from "../useInterns";

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
};

describe("useInterns", () => {
  beforeEach(() => listInterns.mockReset());

  it("ordena por nome em pt-BR e normaliza campos", async () => {
    listInterns.mockResolvedValue({
      data: [
        { id: 2, name: "  Ângela  " },
        { id: 1, name: "Bruno", crefito: " 12345-F " },
        { id: 3 },
      ],
    });

    const { result } = renderHook(() => useInterns(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.interns).toEqual([
      { id: "2", name: "Ângela", crefito: undefined, selectable: true },
      { id: "1", name: "Bruno", crefito: "12345-F", selectable: true },
      { id: "3", name: "Sem nome", crefito: undefined, selectable: true },
    ]);
  });

  it("resposta sem data vira lista vazia", async () => {
    listInterns.mockResolvedValue({});
    const { result } = renderHook(() => useInterns(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.interns).toEqual([]);
  });
});

  it("estagiário desligado vai para o fim, mas continua na lista para o Select exibi-lo", async () => {
    listInterns.mockResolvedValue({
      data: [
        { id: "off", name: "Aline", selectable: false },
        { id: "on", name: "Zuleica", selectable: true },
      ],
    });
    const { result } = renderHook(() => useInterns(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.interns.map((i) => i.name)).toEqual(["Zuleica", "Aline"]);
  });

describe("getInternById", () => {
  const interns = [{ id: "a", name: "Ana" }];
  it("acha pelo id", () => expect(getInternById(interns, "a")?.name).toBe("Ana"));
  it("id ausente devolve undefined", () => expect(getInternById(interns, "z")).toBeUndefined());
});
