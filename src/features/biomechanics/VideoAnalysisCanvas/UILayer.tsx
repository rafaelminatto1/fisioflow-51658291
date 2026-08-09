/**
 * UILayer — Konva layer for HUD elements.
 *
 * Renders (listening=false — pure display):
 *  - Angle labels adjacent to each completed goniometry vertex B
 *  - Frame counter HUD (top-left)
 *  - Optional watermark (bottom-right)
 *
 * All elements are non-interactive.
 */

import React from "react";
import { Layer, Text, Rect, Group } from "react-konva";
import type { CompletedAngle } from "./GoniometerOverlay";

// ─── Constants ────────────────────────────────────────────────────────────────

const LABEL_FONT_SIZE = 13;
const LABEL_PADDING = 4;
const LABEL_BG_FILL = "rgba(28, 25, 23, 0.82)"; // stone-900 translucent
const LABEL_TEXT_FILL = "#fcd34d"; // amber-300
const HUD_FONT_SIZE = 11;
const HUD_TEXT_FILL = "#ffffff";
const HUD_BG_FILL = "rgba(0,0,0,0.45)";

// ─── Props ────────────────────────────────────────────────────────────────────

export interface UILayerProps {
  /** Completed angle measurements to show labels for. */
  completedAngles: CompletedAngle[];
  currentFrame: number;
  totalFrames: number;
  fps: number;
  stageWidth: number;
  stageHeight: number;
  /** Optional watermark text (e.g. organisation name). */
  watermark?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function framesToTimecode(frame: number, fps: number): string {
  if (fps <= 0) return "00:00.000";
  const totalMs = Math.round((frame / fps) * 1000);
  const seconds = Math.floor(totalMs / 1000);
  const ms = totalMs % 1000;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function UILayer({
  completedAngles,
  currentFrame,
  totalFrames,
  fps,
  stageWidth,
  stageHeight,
  watermark,
}: UILayerProps) {
  const timecode = framesToTimecode(currentFrame, fps);
  const hudText = `F ${currentFrame}/${totalFrames > 0 ? totalFrames - 1 : 0}  ${timecode}`;
  const hudWidth = Math.max(120, hudText.length * 7 + LABEL_PADDING * 2);

  return (
    <Layer listening={false}>
      {/* Angle labels at vertex B */}
      {completedAngles.map((ca) => {
        const [, b] = ca.points;
        const labelText = `${ca.angleDeg.toFixed(1)}°`;
        const labelWidth = Math.max(56, labelText.length * 8 + LABEL_PADDING * 2);
        const labelHeight = LABEL_FONT_SIZE + LABEL_PADDING * 2;

        // Position label to the right of vertex B; shift left if too close to edge
        const rawX = b.x + 36;
        const rawY = b.y - labelHeight / 2;
        const lx = rawX + labelWidth > stageWidth ? b.x - labelWidth - 36 : rawX;
        const ly = Math.max(4, Math.min(stageHeight - labelHeight - 4, rawY));

        return (
          <Group key={ca.id}>
            <Rect
              x={lx}
              y={ly}
              width={labelWidth}
              height={labelHeight}
              fill={LABEL_BG_FILL}
              cornerRadius={3}
            />
            <Text
              x={lx + LABEL_PADDING}
              y={ly + LABEL_PADDING}
              text={labelText}
              fontSize={LABEL_FONT_SIZE}
              fontStyle="bold"
              fill={LABEL_TEXT_FILL}
            />
          </Group>
        );
      })}

      {/* Frame / timecode HUD — top-left */}
      <Rect
        x={8}
        y={8}
        width={hudWidth}
        height={HUD_FONT_SIZE + LABEL_PADDING * 2}
        fill={HUD_BG_FILL}
        cornerRadius={3}
      />
      <Text
        x={8 + LABEL_PADDING}
        y={8 + LABEL_PADDING}
        text={hudText}
        fontSize={HUD_FONT_SIZE}
        fill={HUD_TEXT_FILL}
        fontFamily="monospace"
      />

      {/* Watermark — bottom-right */}
      {watermark && (
        <Text
          x={stageWidth - watermark.length * 7 - 12}
          y={stageHeight - 18}
          text={watermark}
          fontSize={10}
          fill="rgba(255,255,255,0.3)"
        />
      )}
    </Layer>
  );
}
