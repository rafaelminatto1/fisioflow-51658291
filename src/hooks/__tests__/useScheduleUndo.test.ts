import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useScheduleUndo, type ScheduleUndoAction } from "../useScheduleUndo";

describe("useScheduleUndo", () => {
  it("inicia com histórico vazio e canUndo falso", () => {
    const { result } = renderHook(() => useScheduleUndo());
    expect(result.current.history).toEqual([]);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.lastUndoAction).toBeNull();
    expect(result.current.lastUndoDescription).toBeNull();
  });

  it("permite empilhar ações e atualiza lastUndoDescription", () => {
    const { result } = renderHook(() => useScheduleUndo());

    const action1: ScheduleUndoAction = {
      type: "reschedule",
      appointmentId: "apt-1",
      patientName: "Paciente Teste",
      previousDate: new Date("2026-09-05T10:00:00"),
      previousTime: "10:00",
      newDate: new Date("2026-09-05T11:00:00"),
      newTime: "11:00",
      description: "Mover Paciente Teste para 11:00",
    };

    act(() => {
      result.current.pushUndoAction(action1);
    });

    expect(result.current.canUndo).toBe(true);
    expect(result.current.history.length).toBe(1);
    expect(result.current.lastUndoDescription).toBe("Mover Paciente Teste para 11:00");

    const action2: ScheduleUndoAction = {
      type: "status_change",
      appointmentId: "apt-2",
      patientName: "Outro Paciente",
      previousStatus: "agendado",
      newStatus: "atendido",
      description: "Status alterado para atendido",
    };

    act(() => {
      result.current.pushUndoAction(action2);
    });

    expect(result.current.canUndo).toBe(true);
    expect(result.current.history.length).toBe(2);
    expect(result.current.lastUndoDescription).toBe("Status alterado para atendido");
  });

  it("desempilha a última ação (LIFO) corretamente", () => {
    const { result } = renderHook(() => useScheduleUndo());

    const action1: ScheduleUndoAction = {
      type: "reschedule",
      appointmentId: "apt-1",
      patientName: "Paciente 1",
      previousDate: new Date(),
      previousTime: "08:00",
      newDate: new Date(),
      newTime: "09:00",
      description: "Ação 1",
    };

    const action2: ScheduleUndoAction = {
      type: "delete",
      appointment: { id: "apt-2", patientName: "Paciente 2" } as any,
      description: "Ação 2",
    };

    act(() => {
      result.current.pushUndoAction(action1);
      result.current.pushUndoAction(action2);
    });

    let popped: ScheduleUndoAction | null = null;
    act(() => {
      popped = result.current.popUndoAction();
    });

    expect(popped).toEqual(action2);
    expect(result.current.history.length).toBe(1);
    expect(result.current.lastUndoDescription).toBe("Ação 1");

    act(() => {
      popped = result.current.popUndoAction();
    });

    expect(popped).toEqual(action1);
    expect(result.current.history.length).toBe(0);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.lastUndoDescription).toBeNull();
  });

  it("retorna null ao desempilhar histórico vazio", () => {
    const { result } = renderHook(() => useScheduleUndo());
    let popped: ScheduleUndoAction | null = null;

    act(() => {
      popped = result.current.popUndoAction();
    });

    expect(popped).toBeNull();
    expect(result.current.canUndo).toBe(false);
  });

  it("limpa todo o histórico via clearHistory", () => {
    const { result } = renderHook(() => useScheduleUndo());

    act(() => {
      result.current.pushUndoAction({
        type: "status_change",
        appointmentId: "apt-1",
        patientName: "P1",
        previousStatus: "agendado",
        newStatus: "cancelado",
        description: "Status alterado",
      });
    });

    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.clearHistory();
    });

    expect(result.current.history).toEqual([]);
    expect(result.current.canUndo).toBe(false);
  });
});
