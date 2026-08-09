/**
 * GoniometerOverlay — Konva layer content for the goniometry tool.
 *
 * Renders:
 *  - In-progress points (up to 3) as draggable circles
 *  - Lines connecting A → B and B → C once 2+ points are placed
 *  - The completed angle arc and degree label at vertex B
 *
 * Lives inside the AnnotationLayer (listening=true).
 */

import React from "react";
import { Circle, Group, Line, Arc, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Point2D } from "../lib/formulas";

// ─── Constants ────────────────────────────────────────────────────────────────

const POINT_RADIUS = 7;
const LINE_STROKE = "#f59e0b"; // amber-400
const LINE_STROKE_WIDTH = 2;
const POINT_FILL = "#f59e0b";
const POINT_STROKE = "#ffffff";
const ARC_STROKE = "#fcd34d"; // amber-300
const LABEL_FILL = "#1c1917"; // stone-900
const LABEL_BG = "rgba(251,191,36,0.9)"; // amber-400 semi

// ─── Props ────────────────────────────────────────────────────────────────────

export interface CompletedAngle {
  /** Three points defining the angle (A, vertex B, C). */
  points: [Point2D, Point2D, Point2D];
  angleDeg: number;
  id: string;
}

export interface GoniometerOverlayProps {
  /** Points accumulated so far (0–3). From canvasStore.goniometerPoints. */
  inProgressPoints: Point2D[];
  /** Previously completed angle measurements to redisplay. */
  completedAngles: CompletedAngle[];
  /** Called when a point is dragged to a new position. */
  onPointDrag: (index: number, newPos: Point2D) => void;
  /** Called when a completed angle's point is dragged. */
  onCompletedAngleDrag?: (id: string, pointIndex: 0 | 1 | 2, newPos: Point2D) => void;
  /** Called when a completed angle marker is clicked (to select/delete). */
  onCompletedAngleClick?: (id: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeAngleDeg(a: Point2D, b: Point2D, c: Point2D): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);
  if (magAB === 0 || magCB === 0) return 0;
  const clamped = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(clamped) * 180) / Math.PI;
}

function angleStartDeg(b: Point2D, a: Point2D): number {
  return (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface AngleGroupProps {
  pts: [Point2D, Point2D, Point2D];
  angleDeg: number;
  id: string;
  onPointDrag?: (idx: 0 | 1 | 2, pos: Point2D) => void;
  onClick?: () => void;
}

function AngleGroup({ pts, angleDeg, id, onPointDrag, onClick }: AngleGroupProps) {
  const [a, b, c] = pts;
  const flatPoints = [a.x, a.y, b.x, b.y, c.x, c.y];
  const arcRadius = 28;
  const startAngle = angleStartDeg(b, a);
  const endAngle = angleStartDeg(b, c);

  return (
    <Group id={id} onClick={onClick}>
      {/* Lines */}
      <Line
        points={[a.x, a.y, b.x, b.y]}
        stroke={LINE_STROKE}
        strokeWidth={LINE_STROKE_WIDTH}
        listening={false}
      />
      <Line
        points={[b.x, b.y, c.x, c.y]}
        stroke={LINE_STROKE}
        strokeWidth={LINE_STROKE_WIDTH}
        listening={false}
      />
      {/* Arc at vertex */}
      <Arc
        x={b.x}
        y={b.y}
        innerRadius={arcRadius - 1}
        outerRadius={arcRadius + 1}
        angle={Math.abs(endAngle - startAngle)}
        rotation={Math.min(startAngle, endAngle)}
        stroke={ARC_STROKE}
        strokeWidth={2}
        fill="transparent"
        listening={false}
      />
      {/* Angle label background */}
      <Text
        x={b.x + arcRadius + 4}
        y={b.y - 10}
        text={`${angleDeg.toFixed(1)}°`}
        fontSize={13}
        fontStyle="bold"
        fill={LABEL_FILL}
        padding={3}
        align="center"
        listening={false}
      />
      {/* Draggable control points */}
      {([a, b, c] as Point2D[]).map((pt, idx) => (
        <Circle
          key={idx}
          x={pt.x}
          y={pt.y}
          radius={POINT_RADIUS}
          fill={POINT_FILL}
          stroke={POINT_STROKE}
          strokeWidth={1.5}
          draggable
          onDragEnd={(e: KonvaEventObject<DragEvent>) => {
            onPointDrag?.(idx as 0 | 1 | 2, {
              x: e.target.x(),
              y: e.target.y(),
            });
          }}
        />
      ))}
    </Group>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function GoniometerOverlay({
  inProgressPoints,
  completedAngles,
  onPointDrag,
  onCompletedAngleDrag,
  onCompletedAngleClick,
}: GoniometerOverlayProps) {
  const pts = inProgressPoints;

  return (
    <>
      {/* Completed angles */}
      {completedAngles.map((ca) => (
        <AngleGroup
          key={ca.id}
          pts={ca.points}
          angleDeg={ca.angleDeg}
          id={ca.id}
          onPointDrag={
            onCompletedAngleDrag
              ? (idx, pos) => onCompletedAngleDrag(ca.id, idx, pos)
              : undefined
          }
          onClick={() => onCompletedAngleClick?.(ca.id)}
        />
      ))}

      {/* In-progress measurement */}
      {pts.length >= 2 && (
        <Line
          points={[pts[0].x, pts[0].y, pts[1].x, pts[1].y]}
          stroke={LINE_STROKE}
          strokeWidth={LINE_STROKE_WIDTH}
          dash={[6, 3]}
          listening={false}
        />
      )}
      {pts.length === 3 && (
        <>
          <Line
            points={[pts[1].x, pts[1].y, pts[2].x, pts[2].y]}
            stroke={LINE_STROKE}
            strokeWidth={LINE_STROKE_WIDTH}
            dash={[6, 3]}
            listening={false}
          />
          <Text
            x={pts[1].x + 32}
            y={pts[1].y - 10}
            text={`${computeAngleDeg(pts[0], pts[1], pts[2]).toFixed(1)}°`}
            fontSize={13}
            fontStyle="bold"
            fill={LABEL_FILL}
            padding={3}
            listening={false}
          />
        </>
      )}
      {pts.map((pt, idx) => (
        <Circle
          key={idx}
          x={pt.x}
          y={pt.y}
          radius={POINT_RADIUS}
          fill={POINT_FILL}
          stroke={POINT_STROKE}
          strokeWidth={1.5}
          draggable
          onDragEnd={(e: KonvaEventObject<DragEvent>) => {
            onPointDrag(idx, { x: e.target.x(), y: e.target.y() });
          }}
        />
      ))}
    </>
  );
}
