/**
 * Biomechanics canvas Zustand store (v5)
 *
 * Manages the state of the VideoAnalysisCanvas:
 * active tool, overlay visibility, frame navigation, zoom/pan,
 * goniometry point accumulation and stage dimensions.
 */

import { create } from "zustand";
import type { Point2D } from "../lib/formulas";

// ─── Types ────────────────────────────────────────────────────────────────────

export type CanvasTool = "select" | "goniometer" | "eventMarker" | "trajectory";

export interface CanvasOverlayConfig {
  showGoniometer: boolean;
  showEventMarkers: boolean;
  showTrajectory: boolean;
  showLandmarks: boolean;
  /** Optional — experimental MoveNet skeleton overlay (opt-in per device). */
  showMoveNet?: boolean;
}

interface CanvasState {
  // ── Tool ──────────────────────────────────────────────────────────────────
  activeTool: CanvasTool;

  // ── Overlays ──────────────────────────────────────────────────────────────
  overlayConfig: CanvasOverlayConfig;

  // ── Frame navigation ──────────────────────────────────────────────────────
  currentFrame: number;
  totalFrames: number;

  // ── Zoom & pan ────────────────────────────────────────────────────────────
  /** Scale factor, clamped to [0.25, 4]. */
  scale: number;
  offsetX: number;
  offsetY: number;

  // ── Goniometer ────────────────────────────────────────────────────────────
  /** Accumulates up to 3 points for an in-progress goniometry measurement. */
  goniometerPoints: Point2D[];

  // ── Stage dimensions (updated on ResizeObserver) ──────────────────────────
  stageWidth: number;
  stageHeight: number;

  // ── MoveNet experimental flag ─────────────────────────────────────────────
  moveNetEnabled: boolean;

  // ── Playback ──────────────────────────────────────────────────────────────
  isPlaying: boolean;

  // ── Actions ───────────────────────────────────────────────────────────────
  setActiveTool: (tool: CanvasTool) => void;
  /** Merges partial config into overlayConfig. */
  setOverlayConfig: (config: Partial<CanvasOverlayConfig>) => void;
  setCurrentFrame: (frame: number) => void;
  setTotalFrames: (total: number) => void;
  /** Alias for setCurrentFrame — used by EventTimeline seek. */
  seekToFrame: (frame: number) => void;
  /** Clamps scale to [0.25, 4]. */
  setScale: (scale: number) => void;
  /** Resets scale to 1 and clears pan offsets. */
  resetZoom: () => void;
  /**
   * Appends a point to the goniometer accumulator.
   * Only the last 3 points are kept (slice(-3)) — once 3 points are present
   * the caller should read them, compute the angle, then call clearGoniometerPoints.
   */
  addGoniometerPoint: (point: Point2D) => void;
  clearGoniometerPoints: () => void;
  setStageDimensions: (width: number, height: number) => void;
  toggleMoveNet: () => void;
  setIsPlaying: (playing: boolean) => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useCanvasStore = create<CanvasState>()((set) => ({
  // ── Initial state ─────────────────────────────────────────────────────────
  activeTool: "select",
  overlayConfig: {
    showGoniometer: false,
    showEventMarkers: true,
    showTrajectory: false,
    showLandmarks: true,
    showMoveNet: false,
  },
  currentFrame: 0,
  totalFrames: 0,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  goniometerPoints: [],
  stageWidth: 640,
  stageHeight: 360,
  moveNetEnabled: false,
  isPlaying: false,

  // ── Actions ───────────────────────────────────────────────────────────────
  setActiveTool: (tool) => set({ activeTool: tool }),

  setOverlayConfig: (config) =>
    set((s) => ({ overlayConfig: { ...s.overlayConfig, ...config } })),

  setCurrentFrame: (frame) => set({ currentFrame: frame }),

  setTotalFrames: (total) => set({ totalFrames: total }),

  seekToFrame: (frame) => set({ currentFrame: frame }),

  setScale: (scale) => set({ scale: Math.max(0.25, Math.min(4, scale)) }),

  resetZoom: () => set({ scale: 1, offsetX: 0, offsetY: 0 }),

  addGoniometerPoint: (point) =>
    set((s) => ({
      goniometerPoints: [...s.goniometerPoints, point].slice(-3),
    })),

  clearGoniometerPoints: () => set({ goniometerPoints: [] }),

  setStageDimensions: (width, height) =>
    set({ stageWidth: width, stageHeight: height }),

  toggleMoveNet: () =>
    set((s) => ({ moveNetEnabled: !s.moveNetEnabled })),

  setIsPlaying: (playing) => set({ isPlaying: playing }),
}));
