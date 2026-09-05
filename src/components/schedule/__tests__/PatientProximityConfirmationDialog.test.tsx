import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { PatientProximityConfirmationDialog } from "../PatientProximityConfirmationDialog";
import type { PatientProximityConflict } from "@/utils/appointmentProximity";

describe("PatientProximityConfirmationDialog", () => {
  it("renderiza conflito de mesmo dia com título e mensagem corretos", () => {
    const conflicts: PatientProximityConflict[] = [
      {
        type: "same_day",
        existingAppointmentId: "apt-1",
        date: "2026-09-08",
        time: "10:00",
        message: "Já possui consulta agendada para hoje às 10:00",
      },
    ];

    render(
      <PatientProximityConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        patientName="Maria Silva"
        targetDate="2026-09-08"
        targetTime="15:00"
        conflicts={conflicts}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText("Consulta já agendada neste mesmo dia")).toBeInTheDocument();
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByText("Já possui consulta agendada para hoje às 10:00")).toBeInTheDocument();
    expect(screen.getByText(/15:00/)).toBeInTheDocument();
  });

  it("renderiza conflito de dias consecutivos", () => {
    const conflicts: PatientProximityConflict[] = [
      {
        type: "consecutive_days",
        existingAppointmentId: "apt-2",
        date: "2026-09-07",
        time: "14:00",
        message: "Possui consulta agendada no dia anterior (07/09/2026) às 14:00",
      },
    ];

    render(
      <PatientProximityConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        patientName="Carlos Souza"
        targetDate="2026-09-08"
        targetTime="09:00"
        conflicts={conflicts}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText("Consultas em dias consecutivos")).toBeInTheDocument();
    expect(screen.getByText("Carlos Souza")).toBeInTheDocument();
    expect(
      screen.getByText("Possui consulta agendada no dia anterior (07/09/2026) às 14:00"),
    ).toBeInTheDocument();
  });

  it("chama onConfirm ao clicar em Confirmar agendamento", () => {
    const onConfirm = vi.fn();
    const conflicts: PatientProximityConflict[] = [
      {
        type: "same_day",
        existingAppointmentId: "apt-1",
        date: "2026-09-08",
        time: "10:00",
        message: "Já possui consulta agendada para hoje às 10:00",
      },
    ];

    render(
      <PatientProximityConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        patientName="Maria Silva"
        targetDate="2026-09-08"
        targetTime="15:00"
        conflicts={conflicts}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    const confirmBtn = screen.getByRole("button", { name: /Confirmar agendamento/i });
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("chama onCancel ao clicar em Voltar / Escolher outro horário", () => {
    const onCancel = vi.fn();
    const onOpenChange = vi.fn();
    const conflicts: PatientProximityConflict[] = [
      {
        type: "same_day",
        existingAppointmentId: "apt-1",
        date: "2026-09-08",
        time: "10:00",
        message: "Já possui consulta agendada para hoje às 10:00",
      },
    ];

    render(
      <PatientProximityConfirmationDialog
        open={true}
        onOpenChange={onOpenChange}
        patientName="Maria Silva"
        targetDate="2026-09-08"
        targetTime="15:00"
        conflicts={conflicts}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    const cancelBtn = screen.getByRole("button", { name: /Voltar \/ Escolher outro horário/i });
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
