/**
 * Biomechanics feature — goniometry hook
 *
 * Adapts the legacy `useGoniometer` logic to the new feature architecture:
 *  - Point accumulation delegates to canvasStore.goniometerPoints (max 3)
 *  - Angle calculation uses calcGoniometryAngle from formulas.ts
 *  - Angle history is maintained locally for per-session recording
 *
 * When the user clicks three points on the canvas the angle at vertex B
 * (middle point) is computed automatically. The caller receives the result
 * via `onAngleMeasured` so it can create an annotation via the API.
 *
 * Usage:
 *   const { currentAngle, angleHistory, isRecording, toggleRecording } =
 *     useGoniometry({ onAngleMeasured: handleAnnotation });
 */

import { useState, useCallback, useEffect } from "react";
import { useCanvasStore } from "../stores/canvasStore";
import {
  calcGoniometryAngle,
  type Point2D,
  type GoniometryResult,
} from "../lib/formulas";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AngleHistoryEntry {
  /** Frame index at the time of measurement. */
  frameIndex: number;
  /** Computed angle at vertex B in degrees [0, 180]. */
  angleDeg: number;
  /** The three canvas points used for computation. */
  points: [Point2D, Point2D, Point2D];
}

export interface UseGoniometryOptions {
  /**
   * Called each time a complete 3-point measurement is computed.
   * The caller should use this to persist an annotation via the API.
   */
  onAngleMeasured?: (result: GoniometryResult, points: [Point2D, Point2D, Point2D]) => void;
}

export interface UseGoniometryReturn {
  /**
   * Most recent angle (degrees) or null when fewer than 3 points have been
   * accumulated in the store.
   */
  currentAngle: number | null;
  /** History of all measurements taken during the session. */
  angleHistory: AngleHistoryEntry[];
  /** Whether the hook is recording angles on each measurement. */
  isRecording: boolean;
  /** Toggles recording state. */
  toggleRecording: () => void;
  /** Clears the goniometer points from the store and resets the current measurement. */
  clear: () => void;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useGoniometry(options: UseGoniometryOptions = {}): UseGoniometryReturn {
  const { onAngleMeasured } = options;

  const goniometerPoints = useCanvasStore((s) => s.goniometerPoints);
  const clearGoniometerPoints = useCanvasStore((s) => s.clearGoniometerPoints);
  const currentFrame = useCanvasStore((s) => s.currentFrame);

  const [currentAngle, setCurrentAngle] = useState<number | null>(null);
  const [angleHistory, setAngleHistory] = useState<AngleHistoryEntry[]>([]);
  const [isRecording, setIsRecording] = useState(false);

  // ── Compute angle when 3 points are present ──────────────────────────────
  useEffect(() => {
    if (goniometerPoints.length !== 3) {
      setCurrentAngle(null);
      return;
    }

    const [a, b, c] = goniometerPoints as [Point2D, Point2D, Point2D];
    const result = calcGoniometryAngle(a, b, c);

    setCurrentAngle(result.angleDeg);

    // Append to history when recording
    if (isRecording) {
      setAngleHistory((prev) => [
        ...prev.slice(-299), // keep last 300 entries
        { frameIndex: currentFrame, angleDeg: result.angleDeg, points: [a, b, c] },
      ]);
    }

    // Notify parent (e.g. to create an annotation)
    onAngleMeasured?.(result, [a, b, c]);

    // Auto-clear so the next measurement can begin
    clearGoniometerPoints();
  }, [
    goniometerPoints,
    currentFrame,
    isRecording,
    onAngleMeasured,
    clearGoniometerPoints,
  ]);

  const toggleRecording = useCallback(() => setIsRecording((prev) => !prev), []);

  const clear = useCallback(() => {
    clearGoniometerPoints();
    setCurrentAngle(null);
  }, [clearGoniometerPoints]);

  return { currentAngle, angleHistory, isRecording, toggleRecording, clear };
}
