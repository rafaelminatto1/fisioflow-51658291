/**
 * VideoLayer — Konva layer that renders the current video frame.
 *
 * Architecture:
 *  - A hidden <video> element is driven by `currentFrame` / `isPlaying`.
 *  - A Konva.Image node renders the video element as the layer's texture.
 *  - A requestAnimationFrame loop calls `layer.batchDraw()` at ~60fps so the
 *    displayed frame stays in sync with the video's current time.
 *  - Letterbox transform is applied so the video fits the stage without
 *    distortion (scale = Math.min(stageW/videoW, stageH/videoH)).
 *
 * Props:
 *  videoUrl  — source URL of the video to display
 *  fps       — declared FPS (used to translate frame index ↔ time)
 *  stageWidth / stageHeight — Konva Stage dimensions (from canvasStore)
 *  onVideoReady — called once metadata is loaded with { videoWidth, videoHeight }
 */

import React, { useEffect, useRef, useCallback } from "react";
import { Layer, Image as KonvaImage } from "react-konva";
import Konva from "konva";
import { useCanvasStore } from "../stores/canvasStore";
import { computeLetterbox } from "../lib/coordinates";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VideoLayerProps {
  videoUrl: string;
  fps: number;
  stageWidth: number;
  stageHeight: number;
  onVideoReady?: (info: { videoWidth: number; videoHeight: number }) => void;
  /** Notifies parent about letterbox so overlay layers can reuse it. */
  onLetterboxChange?: (info: {
    offsetX: number;
    offsetY: number;
    scale: number;
    renderWidth: number;
    renderHeight: number;
  }) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function VideoLayer({
  videoUrl,
  fps,
  stageWidth,
  stageHeight,
  onVideoReady,
  onLetterboxChange,
}: VideoLayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<Konva.Image | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const lastLetterboxRef = useRef<string>("");

  const setCurrentFrame = useCanvasStore((s) => s.setCurrentFrame);
  const setTotalFrames = useCanvasStore((s) => s.setTotalFrames);
  const currentFrame = useCanvasStore((s) => s.currentFrame);
  const isPlaying = useCanvasStore((s) => s.isPlaying);

  // ── Stable refs for callbacks so effects never go stale ──────────────────

  const onVideoReadyRef = useRef(onVideoReady);
  useEffect(() => { onVideoReadyRef.current = onVideoReady; });

  const onLetterboxChangeRef = useRef(onLetterboxChange);
  useEffect(() => { onLetterboxChangeRef.current = onLetterboxChange; });

  // ── Create the hidden video element once ──────────────────────────────────

  useEffect(() => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.preload = "auto";
    video.playsInline = true;
    video.muted = true; // required for autoplay policies
    videoRef.current = video;

    const onLoadedMetadata = () => {
      const totalF = Math.round(video.duration * fps);
      setTotalFrames(totalF);
      onVideoReadyRef.current?.({ videoWidth: video.videoWidth, videoHeight: video.videoHeight });
    };

    const onTimeUpdate = () => {
      setCurrentFrame(Math.round(video.currentTime * fps));
    };

    video.addEventListener("loadedmetadata", onLoadedMetadata);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.src = videoUrl;

    return () => {
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.pause();
      video.src = "";
      videoRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoUrl, fps]);

  // ── Sync isPlaying → video.play/pause ─────────────────────────────────────

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.play().catch(() => {
        // Autoplay blocked — silently ignore (user interaction required)
      });
    } else {
      video.pause();
    }
  }, [isPlaying]);

  // ── Seek to frame when not playing (frame-step mode) ──────────────────────

  useEffect(() => {
    const video = videoRef.current;
    if (!video || isPlaying) return;
    const targetTime = currentFrame / fps;
    // Avoid micro-seek when the time is already close enough
    if (Math.abs(video.currentTime - targetTime) > 0.5 / fps) {
      video.currentTime = targetTime;
    }
  }, [currentFrame, fps, isPlaying]);

  // ── RAF loop — keeps the Konva image texture fresh ────────────────────────

  const startRAFLoop = useCallback(() => {
    const draw = () => {
      const video = videoRef.current;
      const imgNode = imageRef.current;
      // Only draw if video has data and page is visible
      if (imgNode && video && video.readyState >= 2 && document.visibilityState !== "hidden") {
        const layer = imgNode.getLayer();
        if (layer) layer.batchDraw();
      }
      animFrameRef.current = requestAnimationFrame(draw);
    };
    animFrameRef.current = requestAnimationFrame(draw);
  }, []);

  const stopRAFLoop = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    startRAFLoop();
    return () => stopRAFLoop();
  }, [startRAFLoop, stopRAFLoop]);

  // ── Compute letterbox and notify parent ───────────────────────────────────

  const video = videoRef.current;
  const videoWidth = video?.videoWidth ?? 0;
  const videoHeight = video?.videoHeight ?? 0;

  useEffect(() => {
    const vw = videoRef.current?.videoWidth ?? 0;
    const vh = videoRef.current?.videoHeight ?? 0;
    if (vw === 0 || vh === 0) return;

    const { scale, offsetX, offsetY } = computeLetterbox(
      stageWidth,
      stageHeight,
      vw,
      vh,
    );
    const key = `${stageWidth}x${stageHeight}/${vw}x${vh}`;
    if (key === lastLetterboxRef.current) return;
    lastLetterboxRef.current = key;

    onLetterboxChangeRef.current?.({
      offsetX,
      offsetY,
      scale,
      renderWidth: vw * scale,
      renderHeight: vh * scale,
    });
  });

  // ── Letterbox for this render ─────────────────────────────────────────────

  const { scale, offsetX, offsetY } = computeLetterbox(
    stageWidth,
    stageHeight,
    videoWidth || stageWidth,
    videoHeight || stageHeight,
  );
  const renderWidth = (videoWidth || stageWidth) * scale;
  const renderHeight = (videoHeight || stageHeight) * scale;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Layer>
      {videoRef.current && (
        <KonvaImage
          ref={imageRef}
          image={videoRef.current}
          x={offsetX}
          y={offsetY}
          width={renderWidth}
          height={renderHeight}
          listening={false}
        />
      )}
    </Layer>
  );
}
