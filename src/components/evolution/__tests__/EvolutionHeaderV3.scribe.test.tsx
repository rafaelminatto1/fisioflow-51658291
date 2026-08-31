import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EvolutionHeaderV3 } from "../EvolutionHeaderV3";

const baseProps = {
  patient: { id: "p1", full_name: "Maria Silva" } as any,
  appointment: { id: "a1", appointment_date: new Date().toISOString() } as any,
  treatmentDuration: "2 meses",
  evolutionStats: {
    totalEvolutions: 1,
    completedGoals: 0,
    totalGoals: 0,
    avgGoalProgress: 0,
    activePathologiesCount: 0,
    totalMeasurements: 0,
    completionRate: 100,
  },
  onComplete: vi.fn(),
  isSaving: false,
  isCompleting: false,
  autoSaveEnabled: true,
  toggleAutoSave: vi.fn(),
  lastSavedAt: null,
  onShowTemplateModal: vi.fn(),
  onShowKeyboardHelp: vi.fn(),
};

describe("EvolutionHeaderV3 — seletores de profissional e ditado", () => {
  it("renderiza o botão Ditar e dispara onShowAIScribe ao clicar", () => {
    const onShowAIScribe = vi.fn();
    render(
      <MemoryRouter>
        <EvolutionHeaderV3
          {...baseProps}
          onShowAIScribe={onShowAIScribe}
        />
      </MemoryRouter>,
    );
    const btn = screen.getByRole("button", { name: /ditar/i });
    fireEvent.click(btn);
    expect(onShowAIScribe).toHaveBeenCalledTimes(1);
  });

  it("renderiza o dropdown de Fisioterapeuta e Estagiário à esquerda do botão Ditar", () => {
    const onTherapistChange = vi.fn();
    const onInternChange = vi.fn();
    const therapists = [
      { id: "t1", name: "Dra. Amanda", crefito: "3/215954-F" },
      { id: "t2", name: "Dr. Carlos", crefito: "3/999999-F" },
    ];
    const interns = [
      { id: "i1", name: "Lucas Estagiário" },
      { id: "i2", name: "Juliana Estagiária" },
    ];

    render(
      <MemoryRouter>
        <EvolutionHeaderV3
          {...baseProps}
          onShowAIScribe={vi.fn()}
          therapists={therapists}
          selectedTherapistId="t1"
          onTherapistChange={onTherapistChange}
          interns={interns}
          selectedInternId=""
          onInternChange={onInternChange}
        />
      </MemoryRouter>,
    );

    // Botões dos dropdowns (SelectTriggers)
    const therapistSelect = screen.getByLabelText("Selecionar Fisioterapeuta");
    const internSelect = screen.getByLabelText("Selecionar Estagiário");
    const ditarBtn = screen.getByRole("button", { name: /ditar/i });

    expect(therapistSelect).toBeInTheDocument();
    expect(internSelect).toBeInTheDocument();
    expect(ditarBtn).toBeInTheDocument();

    expect(therapistSelect).toHaveTextContent("Dra. Amanda (3/215954-F)");
    expect(internSelect).toHaveTextContent("Sem estagiário");
  });

  it("renderiza o estagiário selecionado no dropdown", () => {
    const interns = [
      { id: "i1", name: "Lucas Estagiário" },
      { id: "i2", name: "Juliana Estagiária" },
    ];

    render(
      <MemoryRouter>
        <EvolutionHeaderV3
          {...baseProps}
          onShowAIScribe={vi.fn()}
          interns={interns}
          selectedInternId="i1"
          onInternChange={vi.fn()}
        />
      </MemoryRouter>,
    );

    const internSelect = screen.getByLabelText("Selecionar Estagiário");
    expect(internSelect).toHaveTextContent("Lucas Estagiário");
  });
});
