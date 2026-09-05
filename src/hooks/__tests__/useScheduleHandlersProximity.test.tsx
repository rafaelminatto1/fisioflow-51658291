import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useScheduleHandlers } from "../useScheduleHandlers";
import type { Appointment } from "@/types/appointment";

vi.mock("@/hooks/useAppointments", () => ({
  useRescheduleAppointment: () => ({ mutateAsync: vi.fn() }),
  useUpdateAppointmentStatus: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe("useScheduleHandlers - Proximity Detection on Reschedule", () => {
  const existingAppointments: Appointment[] = [
    {
      id: "apt-1",
      patientId: "patient-123",
      patientName: "João da Silva",
      therapistId: "therapist-1",
      date: new Date("2026-09-08T10:00:00"),
      time: "10:00",
      duration: 60,
      status: "agendado",
      type: "Fisioterapia",
    },
    {
      id: "apt-2",
      patientId: "patient-123",
      patientName: "João da Silva",
      therapistId: "therapist-1",
      date: new Date("2026-09-15T14:00:00"),
      time: "14:00",
      duration: 60,
      status: "agendado",
      type: "Fisioterapia",
    },
  ];

  it("calcula conflito de mesmo dia ao mover agendamento para a mesma data de outra consulta do paciente", () => {
    const { result } = renderHook(
      () =>
        useScheduleHandlers(
          new Date("2026-09-08T12:00:00"),
          vi.fn(),
          false,
          existingAppointments,
        ),
      { wrapper },
    );

    // Mover apt-2 (dia 15) para o dia 08 às 15:00 (onde o paciente já tem apt-1 às 10:00)
    const targetAppointment = existingAppointments[1];
    act(() => {
      result.current.actions.requestAppointmentReschedule({
        appointment: targetAppointment,
        newDate: new Date(2026, 8, 8),
        newTime: "15:00",
      });
    });

    const moveState = result.current.modals.confirmMoveAppointment;
    expect(moveState).not.toBeNull();
    expect(moveState?.appointment.id).toBe("apt-2");
    expect(moveState?.proximityConflicts).toBeDefined();
    expect(moveState?.proximityConflicts?.length).toBe(1);
    expect(moveState?.proximityConflicts?.[0].type).toBe("same_day");
    expect(moveState?.proximityConflicts?.[0].time).toBe("10:00");
  });

  it("calcula conflito de dias consecutivos ao mover agendamento para o dia seguinte de outra consulta", () => {
    const { result } = renderHook(
      () =>
        useScheduleHandlers(
          new Date("2026-09-08T12:00:00"),
          vi.fn(),
          false,
          existingAppointments,
        ),
      { wrapper },
    );

    // Mover apt-2 (dia 15) para o dia 09 às 11:00 (dia seguinte de apt-1 do dia 08)
    const targetAppointment = existingAppointments[1];
    act(() => {
      result.current.actions.requestAppointmentReschedule({
        appointment: targetAppointment,
        newDate: new Date(2026, 8, 9),
        newTime: "11:00",
      });
    });

    const moveState = result.current.modals.confirmMoveAppointment;
    expect(moveState).not.toBeNull();
    expect(moveState?.proximityConflicts).toBeDefined();
    expect(moveState?.proximityConflicts?.length).toBe(1);
    expect(moveState?.proximityConflicts?.[0].type).toBe("consecutive_days");
  });

  it("não gera conflito de proximidade se o agendamento for movido para uma data sem consultas próximas", () => {
    const { result } = renderHook(
      () =>
        useScheduleHandlers(
          new Date("2026-09-08T12:00:00"),
          vi.fn(),
          false,
          existingAppointments,
        ),
      { wrapper },
    );

    // Mover para dia 25 (longe de qualquer consulta do paciente)
    const targetAppointment = existingAppointments[1];
    act(() => {
      result.current.actions.requestAppointmentReschedule({
        appointment: targetAppointment,
        newDate: new Date(2026, 8, 25),
        newTime: "16:00",
      });
    });

    const moveState = result.current.modals.confirmMoveAppointment;
    expect(moveState).not.toBeNull();
    expect(moveState?.proximityConflicts).toEqual([]);
  });
});
