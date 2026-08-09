/**
 * Biomechanics feature — event markers hook
 *
 * Manages the list of biomechanical timeline events (contact_initial, toe_off)
 * for the current assessment. Provides CRUD operations plus automatic
 * derivation of contact time (tc) and flight time (tf) from paired events.
 *
 * Events are stored locally in React state and synced to the assessment store
 * as pending changes so the auto-save debounce can pick them up.
 *
 * tc/tf derivation:
 *   tc = (toe_off.frameIndex - contact_initial.frameIndex) / fps
 *   tf = (next_contact_initial.frameIndex - toe_off.frameIndex) / fps
 *
 * The hook exposes these values directly so GaitStudio / JumpStudio can feed
 * them into the formula functions without extra computation.
 */

import { useState, useCallback, useMemo } from "react";
import type { EventType } from "../lib/types";
import { useAssessmentStore } from "../stores/assessmentStore";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LocalEvent {
  id: string;
  type: EventType;
  frameIndex: number;
  timeMs: number;
}

export interface TcTfPair {
  /** Contact time in seconds (duration of stance phase). */
  tcSec: number;
  /** Flight time in seconds (duration of aerial phase). */
  tfSec: number;
}

export interface UseEventMarkersReturn {
  events: LocalEvent[];
  /** Adds a new event at the given frame. Assigns a temporary client-side ID. */
  addEvent: (type: EventType, frameIndex: number, fps: number) => void;
  /** Removes an event by ID. */
  deleteEvent: (id: string) => void;
  /** Moves an existing event to a new frame index and recalculates timeMs. */
  moveEvent: (id: string, newFrameIndex: number, fps: number) => void;
  /**
   * First complete tc/tf pair derived from the event list, or null if not
   * enough events have been marked yet.
   *
   * A complete pair requires at least one contact_initial followed by one
   * toe_off (for tc) and a subsequent contact_initial (for tf).
   * If only tc is determinable (no second contact_initial), tfSec = 0.
   */
  tcTfPair: TcTfPair | null;
}

// ─── ID generator ─────────────────────────────────────────────────────────────

let _idCounter = 0;
function genId(): string {
  return `local-event-${Date.now()}-${++_idCounter}`;
}

// ─── tc/tf derivation ─────────────────────────────────────────────────────────

/**
 * Derives a tc/tf pair from a chronologically sorted event list.
 *
 * Algorithm:
 *  1. Find the first contact_initial → IC1
 *  2. Find the first toe_off after IC1 → TO1
 *  3. tc = (TO1.frameIndex - IC1.frameIndex) / fps
 *  4. Look for the next contact_initial after TO1 → IC2 (optional)
 *  5. tf = IC2 ? (IC2.frameIndex - TO1.frameIndex) / fps : 0
 */
function deriveTcTf(events: LocalEvent[], fps: number): TcTfPair | null {
  if (fps <= 0) return null;

  const sorted = [...events].sort((a, b) => a.frameIndex - b.frameIndex);

  const ic1 = sorted.find((e) => e.type === "contact_initial");
  if (!ic1) return null;

  const to1 = sorted.find(
    (e) => e.type === "toe_off" && e.frameIndex > ic1.frameIndex,
  );
  if (!to1) return null;

  const tcSec = (to1.frameIndex - ic1.frameIndex) / fps;

  const ic2 = sorted.find(
    (e) => e.type === "contact_initial" && e.frameIndex > to1.frameIndex,
  );
  const tfSec = ic2 ? (ic2.frameIndex - to1.frameIndex) / fps : 0;

  return { tcSec, tfSec };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * @param initialEvents - Events pre-loaded from the workbench endpoint (optional).
 * @param fps           - Declared FPS used for timeMs and tc/tf calculations.
 */
export function useEventMarkers(
  initialEvents: LocalEvent[] = [],
  fps: number,
): UseEventMarkersReturn {
  const queueChange = useAssessmentStore((s) => s.queueChange);
  const [events, setEvents] = useState<LocalEvent[]>(initialEvents);

  const syncToStore = useCallback(
    (updatedEvents: LocalEvent[]) => {
      queueChange({
        analysisData: {
          events: updatedEvents.map((e) => ({
            type: e.type,
            frameIndex: e.frameIndex,
            timeMs: e.timeMs,
          })),
        },
      });
    },
    [queueChange],
  );

  const addEvent = useCallback(
    (type: EventType, frameIndex: number, fps: number) => {
      const timeMs = fps > 0 ? (frameIndex / fps) * 1000 : 0;
      const newEvent: LocalEvent = { id: genId(), type, frameIndex, timeMs };
      setEvents((prev) => {
        const updated = [...prev, newEvent];
        syncToStore(updated);
        return updated;
      });
    },
    [syncToStore],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      setEvents((prev) => {
        const updated = prev.filter((e) => e.id !== id);
        syncToStore(updated);
        return updated;
      });
    },
    [syncToStore],
  );

  const moveEvent = useCallback(
    (id: string, newFrameIndex: number, fps: number) => {
      setEvents((prev) => {
        const updated = prev.map((e) =>
          e.id === id
            ? {
                ...e,
                frameIndex: newFrameIndex,
                timeMs: fps > 0 ? (newFrameIndex / fps) * 1000 : 0,
              }
            : e,
        );
        syncToStore(updated);
        return updated;
      });
    },
    [syncToStore],
  );

  const tcTfPair = useMemo(() => deriveTcTf(events, fps), [events, fps]);

  return { events, addEvent, deleteEvent, moveEvent, tcTfPair };
}
