/**
 * LandmarkLayer — Konva layer for pose keypoints and skeleton lines.
 *
 * Renders:
 *  - A Circle for each keypoint, sized by confidence
 *  - Skeleton connection Lines between anatomically adjacent keypoints
 *
 * This layer is purely visual (listening=false) — no interaction.
 *
 * Keypoint coordinates in LandmarkFrame are normalised [0, 1]; they are
 * mapped to canvas pixels using the letterbox transform.
 */

import React from "react";
import { Layer, Circle, Line, Group } from "react-konva";
import type { LandmarkFrame } from "../lib/types";
import { videoToCanvasSpace } from "../lib/coordinates";

// ─── Skeleton connections (MoveNet/BlazePose style) ───────────────────────────

/**
 * Pairs of keypoint names that should be connected by a line.
 * Based on the 17-keypoint MoveNet layout.
 */
const SKELETON_CONNECTIONS: [string, string][] = [
  // Head
  ["left_eye", "right_eye"],
  ["left_eye", "nose"],
  ["right_eye", "nose"],
  ["left_ear", "left_eye"],
  ["right_ear", "right_eye"],
  // Torso
  ["left_shoulder", "right_shoulder"],
  ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"],
  ["left_hip", "right_hip"],
  // Left arm
  ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"],
  // Right arm
  ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"],
  // Left leg
  ["left_hip", "left_knee"],
  ["left_knee", "left_ankle"],
  // Right leg
  ["right_hip", "right_knee"],
  ["right_knee", "right_ankle"],
];

// ─── Constants ────────────────────────────────────────────────────────────────

/** Minimum confidence to render a keypoint. */
const MIN_CONFIDENCE = 0.3;

const KEYPOINT_FILL = "rgba(56, 189, 248, 0.9)"; // sky-400
const KEYPOINT_STROKE = "rgba(255,255,255,0.8)";
const SKELETON_STROKE = "rgba(56, 189, 248, 0.6)";
const SKELETON_STROKE_WIDTH = 1.5;
const KP_RADIUS_BASE = 5;

// ─── Props ────────────────────────────────────────────────────────────────────

export interface LandmarkLayerProps {
  /** The LandmarkFrame for the current video frame, if available. */
  frame: LandmarkFrame | null | undefined;
  stageWidth: number;
  stageHeight: number;
  videoWidth: number;
  videoHeight: number;
  visible?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function LandmarkLayer({
  frame,
  stageWidth,
  stageHeight,
  videoWidth,
  videoHeight,
  visible = true,
}: LandmarkLayerProps) {
  if (!visible || !frame || frame.landmarks.length === 0) {
    return <Layer listening={false} />;
  }

  // Build a map for fast lookup during skeleton rendering
  const kpMap = new Map(
    frame.landmarks.map((kp) => [kp.name, kp]),
  );

  return (
    <Layer listening={false}>
      <Group>
        {/* Skeleton lines */}
        {SKELETON_CONNECTIONS.map(([nameA, nameB]) => {
          const kpA = kpMap.get(nameA);
          const kpB = kpMap.get(nameB);
          if (!kpA || !kpB) return null;
          if (kpA.confidence < MIN_CONFIDENCE || kpB.confidence < MIN_CONFIDENCE) return null;

          const { cx: ax, cy: ay } = videoToCanvasSpace(
            kpA.x, kpA.y, stageWidth, stageHeight, videoWidth, videoHeight,
          );
          const { cx: bx, cy: by } = videoToCanvasSpace(
            kpB.x, kpB.y, stageWidth, stageHeight, videoWidth, videoHeight,
          );
          const opacity = Math.min(kpA.confidence, kpB.confidence);

          return (
            <Line
              key={`${nameA}-${nameB}`}
              points={[ax, ay, bx, by]}
              stroke={SKELETON_STROKE}
              strokeWidth={SKELETON_STROKE_WIDTH}
              opacity={opacity}
              lineCap="round"
            />
          );
        })}

        {/* Keypoints */}
        {frame.landmarks.map((kp) => {
          if (kp.confidence < MIN_CONFIDENCE) return null;

          const { cx, cy } = videoToCanvasSpace(
            kp.x, kp.y, stageWidth, stageHeight, videoWidth, videoHeight,
          );

          return (
            <Circle
              key={kp.name}
              x={cx}
              y={cy}
              radius={KP_RADIUS_BASE * kp.confidence}
              fill={KEYPOINT_FILL}
              stroke={KEYPOINT_STROKE}
              strokeWidth={1}
              opacity={kp.confidence}
            />
          );
        })}
      </Group>
    </Layer>
  );
}
