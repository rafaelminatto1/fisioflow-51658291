/**
 * VideoAnalysisCanvas — unified Konva Stage with 4 layers.
 *
 * Layer stack (bottom → top):
 *   1. VideoLayer      — renders video frames (HTMLVideoElement → Konva.Image)
 *   2. AnnotationLayer — GoniometerOverlay + TrajectoryLines + GaitEventMarkers
 *   3. LandmarkLayer   — pose keypoints + skeleton (listening=false)
 *   4. UILayer         — angle labels, frame HUD, watermark (listening=false)
 *
 * Responsibilities:
 *   - ResizeObserver updates stage dimensions in canvasStore
 *   - onClick dispatches to active tool (goniometer / eventMarker / trajectory / select)
 *   - onKeyDown: Space → play/pause, ArrowLeft/Right → stepFrame(±1)
 *
 * Tools that depend on Task 3 hooks (useVideoFrames, useEventMarkers,
 * useGoniometry) are wired here once those hooks exist; if not yet created,
 * the canvas still renders correctly in a reduced-functionality mode.
 */

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Stage, Layer } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";

import { useCanvasStore } from "../stores/canvasStore";
import { calcGoniometryAngle } from "../lib/formulas";
import type { Point2D } from "../lib/formulas";
import type { LandmarkFrame, BiomechanicsEventRow, EventType } from "../lib/types";

import { VideoLayer } from "./VideoLayer";
import { LandmarkLayer } from "./LandmarkLayer";
import { UILayer } from "./UILayer";
import { GoniometerOverlay } from "./GoniometerOverlay";
import type { CompletedAngle } from "./GoniometerOverlay";
import { TrajectoryLines } from "./TrajectoryLines";
import type { Trajectory } from "./TrajectoryLines";
import { GaitEventMarkers } from "./GaitEventMarkers";

// ─── Types ────────────────────────────────────────────────────────────────────

export type { CompletedAngle } from "./GoniometerOverlay";
export type { Trajectory } from "./TrajectoryLines";

export interface CanvasMarkerEvent {
  type: EventType;
  frameIndex: number;
  position: Point2D;
}

export interface VideoAnalysisCanvasProps {
  /** Presigned / public URL of the video to display. */
  videoUrl: string;
  /** Declared FPS (used for frame ↔ time conversion). */
  fps: number;
  /** Events to render as vertical markers on the canvas. */
  events?: BiomechanicsEventRow[];
  /** Landmark data from the backend (Workers AI pose engine). */
  landmarks?: LandmarkFrame[];
  /** Completed goniometry angles to persist between renders. */
  completedAngles?: CompletedAngle[];
  /** Trajectories to display. */
  trajectories?: Trajectory[];
  /** Optional watermark text. */
  watermark?: string;
  /** Called when the goniometer completes a 3-point measurement. */
  onAngleMeasure?: (points: [Point2D, Point2D, Point2D], angleDeg: number) => void;
  /** Called when a goniometer point is dragged (in-progress or completed). */
  onGoniometerPointDrag?: (index: number, newPos: Point2D) => void;
  /** Called when a completed angle's control point is dragged. */
  onCompletedAngleDrag?: (id: string, pointIndex: 0 | 1 | 2, newPos: Point2D) => void;
  /** Called when a completed angle is clicked (select for deletion). */
  onCompletedAngleClick?: (id: string) => void;
  /** Called when an event marker is placed via the eventMarker tool. */
  onMarkerPlace?: (event: CanvasMarkerEvent) => void;
  /** Called when a trajectory point is dragged. */
  onTrajectoryPointDrag?: (trajectoryId: string, pointIndex: number, newPos: Point2D) => void;
  /** Called when a trajectory point is right-clicked (delete request). */
  onTrajectoryPointDelete?: (trajectoryId: string, pointIndex: number) => void;
  /** Called when a trajectory point is added (trajectory tool + click). */
  onTrajectoryPointAdd?: (trajectoryId: string | null, pos: Point2D) => void;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function VideoAnalysisCanvas({
  videoUrl,
  fps,
  events = [],
  landmarks = [],
  completedAngles = [],
  trajectories = [],
  watermark,
  onAngleMeasure,
  onGoniometerPointDrag,
  onCompletedAngleDrag,
  onCompletedAngleClick,
  onMarkerPlace,
  onTrajectoryPointDrag,
  onTrajectoryPointDelete,
  onTrajectoryPointAdd,
  className,
}: VideoAnalysisCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);

  // ── Store bindings ────────────────────────────────────────────────────────
  const {
    activeTool,
    overlayConfig,
    currentFrame,
    totalFrames,
    stageWidth,
    stageHeight,
    goniometerPoints,
    scale,
    offsetX,
    offsetY,
    addGoniometerPoint,
    clearGoniometerPoints,
    setStageDimensions,
    setScale,
    setIsPlaying,
    isPlaying,
  } = useCanvasStore();

  // ── Letterbox state (populated by VideoLayer via onLetterboxChange) ───────
  const [letterbox, setLetterbox] = useState({
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    renderWidth: stageWidth,
    renderHeight: stageHeight,
  });
  const [videoDimensions, setVideoDimensions] = useState({
    videoWidth: 0,
    videoHeight: 0,
  });

  // ── Active trajectory ID (last one in list, or null) ──────────────────────
  const activeTrajectoryId =
    activeTool === "trajectory" && trajectories.length > 0
      ? trajectories[trajectories.length - 1].id
      : null;

  // ── ResizeObserver ────────────────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setStageDimensions(Math.floor(width), Math.floor(height));
    });

    observer.observe(container);

    // Initial size
    const { width, height } = container.getBoundingClientRect();
    if (width > 0 && height > 0) {
      setStageDimensions(Math.floor(width), Math.floor(height));
    }

    return () => observer.disconnect();
  }, [setStageDimensions]);

  // ── Stage click → tool dispatch ───────────────────────────────────────────
  const handleStageClick = useCallback(
    (e: KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (!pos) return;

      switch (activeTool) {
        case "goniometer": {
          const newPoints = [...goniometerPoints, pos] as Point2D[];
          addGoniometerPoint(pos);
          if (newPoints.length === 3) {
            const [a, b, c] = newPoints;
            const result = calcGoniometryAngle(a, b, c);
            onAngleMeasure?.([a, b, c], result.angleDeg);
            clearGoniometerPoints();
          }
          break;
        }

        case "eventMarker": {
          onMarkerPlace?.({
            type: "contact_initial",
            frameIndex: currentFrame,
            position: pos,
          });
          break;
        }

        case "trajectory": {
          onTrajectoryPointAdd?.(activeTrajectoryId, pos);
          break;
        }

        case "select":
        default:
          break;
      }
    },
    [
      activeTool,
      goniometerPoints,
      currentFrame,
      activeTrajectoryId,
      addGoniometerPoint,
      clearGoniometerPoints,
      onAngleMeasure,
      onMarkerPlace,
      onTrajectoryPointAdd,
    ],
  );

  // ── Wheel → zoom ──────────────────────────────────────────────────────────
  const handleWheel = useCallback(
    (e: KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const delta = e.evt.deltaY > 0 ? 0.9 : 1.1;
      setScale(scale * delta);
    },
    [scale, setScale],
  );

  // ── Keyboard handlers ─────────────────────────────────────────────────────
  const stepFrame = useCallback(
    (delta: 1 | -1) => {
      const video = document.querySelector<HTMLVideoElement>(
        `[data-biomechanics-video]`,
      );
      if (video) {
        video.currentTime = Math.max(
          0,
          Math.min(video.duration, video.currentTime + delta / fps),
        );
      }
    },
    [fps],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      switch (e.key) {
        case " ":
          e.preventDefault();
          setIsPlaying(!isPlaying);
          break;
        case "ArrowLeft":
          e.preventDefault();
          stepFrame(-1);
          break;
        case "ArrowRight":
          e.preventDefault();
          stepFrame(1);
          break;
        default:
          break;
      }
    },
    [isPlaying, setIsPlaying, stepFrame],
  );

  // ── Find the landmark frame matching currentFrame ─────────────────────────
  const currentLandmarkFrame =
    landmarks.find((lf) => lf.frameIndex === currentFrame) ?? null;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={`relative w-full h-full outline-none focus:ring-2 focus:ring-sky-500/50 rounded overflow-hidden bg-black ${className ?? ""}`}
      aria-label="Canvas de análise biomecânica"
    >
      <Stage
        ref={stageRef}
        width={stageWidth}
        height={stageHeight}
        pixelRatio={window.devicePixelRatio}
        scaleX={scale}
        scaleY={scale}
        x={offsetX}
        y={offsetY}
        onClick={handleStageClick}
        onWheel={handleWheel}
        style={{ display: "block" }}
      >
        {/* Layer 1 — Video */}
        <VideoLayer
          videoUrl={videoUrl}
          fps={fps}
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          onVideoReady={({ videoWidth, videoHeight }) =>
            setVideoDimensions({ videoWidth, videoHeight })
          }
          onLetterboxChange={setLetterbox}
        />

        {/* Layer 2 — Annotations (interactive) */}
        <Layer>
          {overlayConfig.showGoniometer && (
            <GoniometerOverlay
              inProgressPoints={goniometerPoints}
              completedAngles={completedAngles}
              onPointDrag={(idx, pos) => onGoniometerPointDrag?.(idx, pos)}
              onCompletedAngleDrag={onCompletedAngleDrag}
              onCompletedAngleClick={onCompletedAngleClick}
            />
          )}

          {overlayConfig.showTrajectory && (
            <TrajectoryLines
              trajectories={trajectories}
              activeTrajectoryId={activeTrajectoryId}
              onPointDrag={(trajId, ptIdx, pos) =>
                onTrajectoryPointDrag?.(trajId, ptIdx, pos)
              }
              onPointDelete={onTrajectoryPointDelete}
            />
          )}

          {overlayConfig.showEventMarkers && (
            <GaitEventMarkers
              events={events}
              totalFrames={totalFrames}
              currentFrame={currentFrame}
              fps={fps}
              stageWidth={stageWidth}
              stageHeight={stageHeight}
              videoOffsetX={letterbox.offsetX}
              videoOffsetY={letterbox.offsetY}
              videoRenderWidth={letterbox.renderWidth}
              videoRenderHeight={letterbox.renderHeight}
            />
          )}
        </Layer>

        {/* Layer 3 — Landmarks (non-interactive) */}
        <LandmarkLayer
          frame={currentLandmarkFrame}
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          videoWidth={videoDimensions.videoWidth}
          videoHeight={videoDimensions.videoHeight}
          visible={
            overlayConfig.showLandmarks || !!(overlayConfig.showMoveNet)
          }
        />

        {/* Layer 4 — UI / HUD (non-interactive) */}
        <UILayer
          completedAngles={overlayConfig.showGoniometer ? completedAngles : []}
          currentFrame={currentFrame}
          totalFrames={totalFrames}
          fps={fps}
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          watermark={watermark}
        />
      </Stage>
    </div>
  );
}
