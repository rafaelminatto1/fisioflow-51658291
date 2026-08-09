/**
 * GaitEventMarkers — Konva layer content for gait event markers.
 *
 * Renders vertical dashed lines at each biomechanical event frame position,
 * with colour-coded labels (contact_initial = green, toe_off = orange).
 *
 * These markers are informational overlays; the interactive timeline control
 * is in EventTimeline.tsx. This Konva layer is listening=false.
 */

import React from "react";
import { Group, Line, Rect, Text } from "react-konva";
import type { BiomechanicsEventRow } from "../lib/types";

// ─── Constants ────────────────────────────────────────────────────────────────

const EVENT_COLORS: Record<string, string> = {
  contact_initial: "#10b981", // emerald-500
  toe_off: "#f97316", // orange-500
};

const EVENT_LABELS: Record<string, string> = {
  contact_initial: "IC",
  toe_off: "TO",
};

// ─── Props ────────────────────────────────────────────────────────────────────

export interface GaitEventMarkersProps {
  events: BiomechanicsEventRow[];
  /** Total number of frames (for computing x position). */
  totalFrames: number;
  /** Current frame shown (marker at this frame is highlighted). */
  currentFrame: number;
  fps: number;
  /** Stage dimensions to compute marker x coordinates. */
  stageWidth: number;
  stageHeight: number;
  /** Letterbox offsets so markers align with the video image. */
  videoOffsetX: number;
  videoOffsetY: number;
  /** Rendered video width inside the letterbox. */
  videoRenderWidth: number;
  videoRenderHeight: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GaitEventMarkers({
  events,
  totalFrames,
  currentFrame,
  fps,
  videoOffsetX,
  videoOffsetY,
  videoRenderWidth,
  videoRenderHeight,
}: GaitEventMarkersProps) {
  if (totalFrames <= 0 || videoRenderWidth <= 0) return null;

  return (
    <>
      {events.map((event) => {
        const frameIdx =
          event.frameIndex != null
            ? event.frameIndex
            : Math.round((event.timeMs / 1000) * fps);

        const xRatio = frameIdx / Math.max(1, totalFrames - 1);
        const x = videoOffsetX + xRatio * videoRenderWidth;
        const color = EVENT_COLORS[event.eventType] ?? "#94a3b8";
        const label = EVENT_LABELS[event.eventType] ?? event.eventType;
        const isActive = frameIdx === currentFrame;

        return (
          <Group key={event.id} listening={false}>
            {/* Vertical line spanning the video area */}
            <Line
              points={[x, videoOffsetY, x, videoOffsetY + videoRenderHeight]}
              stroke={color}
              strokeWidth={isActive ? 2 : 1.5}
              dash={[5, 3]}
              opacity={isActive ? 1 : 0.7}
            />
            {/* Label badge at top */}
            <Rect
              x={x - 12}
              y={videoOffsetY + 4}
              width={24}
              height={16}
              fill={color}
              cornerRadius={3}
              opacity={0.9}
            />
            <Text
              x={x - 12}
              y={videoOffsetY + 6}
              width={24}
              text={label}
              fontSize={9}
              fontStyle="bold"
              fill="#ffffff"
              align="center"
              listening={false}
            />
          </Group>
        );
      })}
    </>
  );
}
