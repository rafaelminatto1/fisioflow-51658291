/**
 * TrajectoryLines — Konva layer content for the trajectory tool.
 *
 * Renders a polyline built from a sequence of canvas points that the user
 * draws on the canvas. Points are draggable to refine the trajectory.
 * Supports multiple named trajectories (e.g., "left_knee", "right_ankle").
 *
 * Lives inside the AnnotationLayer (listening=true).
 */

import React from "react";
import { Circle, Group, Line } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Point2D } from "../lib/formulas";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Trajectory {
  id: string;
  label: string;
  /** Colour used for this trajectory line (CSS hex or named colour). */
  color: string;
  points: Point2D[];
}

export interface TrajectoryLinesProps {
  trajectories: Trajectory[];
  /** ID of the trajectory currently being drawn (receives new points on click). */
  activeTrajectoryId?: string | null;
  /** Called when a point is dragged to a new position. */
  onPointDrag: (trajectoryId: string, pointIndex: number, newPos: Point2D) => void;
  /** Called when the user right-clicks a point (to delete it). */
  onPointDelete?: (trajectoryId: string, pointIndex: number) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const POINT_RADIUS = 5;
const LINE_STROKE_WIDTH = 2;
const POINT_STROKE = "#ffffff";

// ─── Component ────────────────────────────────────────────────────────────────

export function TrajectoryLines({
  trajectories,
  activeTrajectoryId,
  onPointDrag,
  onPointDelete,
}: TrajectoryLinesProps) {
  return (
    <>
      {trajectories.map((traj) => {
        const isActive = traj.id === activeTrajectoryId;
        const flatPoints = traj.points.flatMap((p) => [p.x, p.y]);

        return (
          <Group key={traj.id}>
            {/* Trajectory polyline */}
            {traj.points.length >= 2 && (
              <Line
                points={flatPoints}
                stroke={traj.color}
                strokeWidth={LINE_STROKE_WIDTH}
                tension={0.3}
                lineCap="round"
                lineJoin="round"
                dash={isActive ? [0] : [8, 4]}
                listening={false}
              />
            )}

            {/* Control points */}
            {traj.points.map((pt, idx) => (
              <Circle
                key={idx}
                x={pt.x}
                y={pt.y}
                radius={isActive ? POINT_RADIUS + 1 : POINT_RADIUS - 1}
                fill={traj.color}
                stroke={POINT_STROKE}
                strokeWidth={1.5}
                draggable
                onDragEnd={(e: KonvaEventObject<DragEvent>) =>
                  onPointDrag(traj.id, idx, {
                    x: e.target.x(),
                    y: e.target.y(),
                  })
                }
                onContextMenu={(e: KonvaEventObject<PointerEvent>) => {
                  e.evt.preventDefault();
                  onPointDelete?.(traj.id, idx);
                }}
              />
            ))}
          </Group>
        );
      })}
    </>
  );
}
