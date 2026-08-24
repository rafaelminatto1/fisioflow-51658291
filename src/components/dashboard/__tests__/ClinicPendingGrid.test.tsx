import { render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ClinicPendingGrid } from "../ClinicPendingGrid";

const usePatientPendingFilters = vi.fn();

vi.mock("@/hooks/patients/usePatientPendingFilters", () => ({
  usePatientPendingFilters: () => usePatientPendingFilters(),
}));

const FILTROS = [
  {
    key: "semTelefone",
    label: "Sem telefone",
    criterio: "phone nulo ou vazio",
    count: 12,
  },
  {
    key: "ativoSemProximaSessao",
    label: "Ativo sem próxima sessão",
    criterio: "atendido nos últimos 60 dias e sem agendamento futuro",
    count: 24,
  },
];

describe("ClinicPendingGrid", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders pending count tiles correctly", () => {
    usePatientPendingFilters.mockReturnValue({
      data: { data: FILTROS, meta: { total: 100 } },
      isLoading: false,
      isError: false,
    });

    render(
      <BrowserRouter>
        <ClinicPendingGrid />
      </BrowserRouter>
    );

    expect(screen.getByText("Pendências Clínicas & Operacionais")).toBeInTheDocument();
    expect(screen.getByText("Sem telefone")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Ativo sem próxima sessão")).toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
  });
});
