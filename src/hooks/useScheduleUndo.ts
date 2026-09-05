import { useState, useCallback, useMemo, useRef } from "react";
import type { Appointment } from "@/types/appointment";

export type ScheduleUndoAction =
  | {
      type: "reschedule";
      appointmentId: string;
      patientName: string;
      previousDate: Date;
      previousTime: string;
      previousDuration?: number;
      newDate: Date;
      newTime: string;
      newDuration?: number;
      description: string;
    }
  | {
      type: "status_change";
      appointmentId: string;
      patientName: string;
      previousStatus: string;
      newStatus: string;
      description: string;
    }
  | {
      type: "delete";
      appointment: Appointment;
      description: string;
    }
  | {
      type: "create";
      appointmentId: string;
      patientName: string;
      description: string;
    };

export function useScheduleUndo() {
  const [history, setHistory] = useState<ScheduleUndoAction[]>([]);
  const historyRef = useRef<ScheduleUndoAction[]>([]);
  historyRef.current = history;

  const pushUndoAction = useCallback((action: ScheduleUndoAction) => {
    setHistory((prev) => [...prev, action]);
  }, []);

  const popUndoAction = useCallback((): ScheduleUndoAction | null => {
    const current = historyRef.current;
    if (current.length === 0) return null;
    const actionToUndo = current[current.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    return actionToUndo;
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const canUndo = history.length > 0;
  const lastUndoAction = history.length > 0 ? history[history.length - 1] : null;
  const lastUndoDescription = lastUndoAction?.description ?? null;

  return useMemo(
    () => ({
      history,
      canUndo,
      lastUndoAction,
      lastUndoDescription,
      pushUndoAction,
      popUndoAction,
      clearHistory,
    }),
    [history, canUndo, lastUndoAction, lastUndoDescription, pushUndoAction, popUndoAction, clearHistory],
  );
}
