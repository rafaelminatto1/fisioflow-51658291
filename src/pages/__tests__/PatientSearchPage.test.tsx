/**
 * Regressão: a página tratava o retorno de `apiClient.post` como se fosse a
 * envelope HTTP, lendo `res.data.data.hits`. O client já devolve o corpo
 * parseado, então `hits` vinha `undefined` e a busca mostrava "Nenhum paciente
 * compatível" para qualquer consulta — sem erro no console.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PatientSearchPage } from "../PatientSearchPage";
import { apiClient } from "@/lib/api/v2/client";

vi.mock("@/lib/api/v2/client", () => ({ apiClient: { post: vi.fn() } }));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const postMock = vi.mocked(apiClient.post);

const HITS = [
  {
    patientId: "p1",
    patientName: "Maria Silva",
    similarity: 0.91,
    snippet: "lombalgia crônica com irradiação",
    sourceKind: "composite" as const,
  },
  {
    patientId: "p2",
    patientName: "João Souza",
    similarity: 0.62,
    snippet: null,
    sourceKind: "evolution" as const,
  },
];

beforeEach(() => {
  postMock.mockReset();
  // Formato real do worker: { data: { query, hits, model, dimensions } }
  postMock.mockResolvedValue({
    data: { query: "lombalgia", hits: HITS, model: "bge-m3", dimensions: 1024 },
  } as never);
});

async function buscar(texto: string) {
  render(<PatientSearchPage />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getByLabelText("Texto da busca semântica"), {
    target: { value: texto },
  });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
}

describe("PatientSearchPage", () => {
  it("lista os pacientes retornados pela busca semântica", async () => {
    await buscar("lombalgia crônica");

    await waitFor(() => {
      expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    });
    expect(screen.getByText("João Souza")).toBeInTheDocument();
    expect(screen.getByText("lombalgia crônica com irradiação")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum paciente compatível")).not.toBeInTheDocument();
  });

  it("mostra o score de similaridade de cada hit", async () => {
    await buscar("lombalgia crônica");

    await waitFor(() => {
      expect(screen.getByText("91.0% · Muito alta")).toBeInTheDocument();
    });
    expect(screen.getByText("62.0% · Moderada")).toBeInTheDocument();
  });

  it("mostra o vazio quando a busca não retorna hits", async () => {
    postMock.mockResolvedValue({
      data: { query: "x", hits: [], model: "bge-m3", dimensions: 1024 },
    } as never);
    await buscar("quadro inexistente");

    await waitFor(() => {
      expect(screen.getByText("Nenhum paciente compatível")).toBeInTheDocument();
    });
  });
});
