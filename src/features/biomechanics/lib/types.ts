/**
 * Biomechanics feature — shared TypeScript types
 *
 * Row types are derived directly from the Drizzle schema via `$inferSelect`
 * so they stay in sync with the database schema automatically.
 */

import type {
  biomechanicsAssessments,
  biomechanicsAnnotations,
  biomechanicsEvents,
  biomechanicsFrames,
  biomechanicsJobs,
  biomechanicsMedia,
  biomechanicsMetrics,
} from "@fisioflow/db";

// ─── Row types (derived from Drizzle) ────────────────────────────────────────

export type BiomechanicsAssessmentRow =
  typeof biomechanicsAssessments.$inferSelect;

export type BiomechanicsJobRow = typeof biomechanicsJobs.$inferSelect;

export type BiomechanicsMediaRow = typeof biomechanicsMedia.$inferSelect;

export type BiomechanicsEventRow = typeof biomechanicsEvents.$inferSelect;

export type BiomechanicsAnnotationRow =
  typeof biomechanicsAnnotations.$inferSelect;

export type BiomechanicsFrameRow = typeof biomechanicsFrames.$inferSelect;

export type BiomechanicsMetricRow = typeof biomechanicsMetrics.$inferSelect;

// ─── Workbench aggregate (GET /:id/workbench response) ───────────────────────

export interface WorkbenchData {
  assessment: BiomechanicsAssessmentRow;
  media: BiomechanicsMediaRow[];
  jobs: BiomechanicsJobRow[];
  metrics: BiomechanicsMetricRow[];
  frames: BiomechanicsFrameRow[];
  events: BiomechanicsEventRow[];
  annotations: BiomechanicsAnnotationRow[];
}

// ─── Pose / landmarks ────────────────────────────────────────────────────────

/** Individual keypoint from MoveNet / Workers AI pose engine. */
export interface Keypoint {
  /** Anatomical name (e.g. "left_knee", "right_shoulder"). */
  name: string;
  /** X coordinate — normalised [0, 1] or pixels depending on coordinateSpace. */
  x: number;
  /** Y coordinate — normalised [0, 1] or pixels depending on coordinateSpace. */
  y: number;
  /** Optional depth coordinate (3D models only). */
  z?: number;
  /** Model confidence score [0, 1]. */
  confidence: number;
}

/** A single video frame with its associated pose landmarks. */
export interface LandmarkFrame {
  frameIndex: number;
  timeMs: number;
  landmarks: Keypoint[];
  /** Per-frame aggregate confidence (mean of keypoint scores). */
  confidence: number;
}

// ─── Domain enums ─────────────────────────────────────────────────────────────

/** Active analysis module inside the BiomechanicsWorkbench. */
export type BiomechanicsModule = "gait" | "jump" | "posture" | "functional";

/**
 * Biomechanical event types placed on the timeline.
 *
 * contact_initial — foot first contacts the ground (IC)
 * toe_off         — foot leaves the ground (TO)
 */
export type EventType = "contact_initial" | "toe_off";
