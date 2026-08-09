/**
 * Biomechanics feature — video frame navigation hook
 *
 * Bridges the HTMLVideoElement with the canvasStore so all consumers
 * (VideoLayer, EventTimeline, studios) share a single source of truth for
 * the current frame index and the total frame count.
 *
 * Usage:
 *   const videoRef = useRef<HTMLVideoElement>(null);
 *   const { stepFrame, seekToFrame, currentFrame } = useVideoFrames(videoRef, fps);
 */

import { useCallback, useEffect } from "react";
import { useCanvasStore } from "../stores/canvasStore";

export interface UseVideoFramesReturn {
  /** Step forward (+1) or backward (-1) by one frame. */
  stepFrame: (delta: 1 | -1) => void;
  /** Jump directly to a specific frame index. */
  seekToFrame: (frame: number) => void;
  /** Current frame index (mirrors canvasStore.currentFrame). */
  currentFrame: number;
  /** Total frame count (mirrors canvasStore.totalFrames). */
  totalFrames: number;
}

/**
 * @param videoRef - Ref attached to the hidden HTMLVideoElement.
 * @param fps      - Declared frames-per-second from assessmentStore.declaredFps.
 */
export function useVideoFrames(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  fps: number,
): UseVideoFramesReturn {
  const setCurrentFrame = useCanvasStore((s) => s.setCurrentFrame);
  const setTotalFrames = useCanvasStore((s) => s.setTotalFrames);
  const currentFrame = useCanvasStore((s) => s.currentFrame);
  const totalFrames = useCanvasStore((s) => s.totalFrames);

  // ── Sync video events → store ──────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTimeUpdate = () => {
      setCurrentFrame(Math.round(video.currentTime * fps));
    };

    const onLoadedMetadata = () => {
      // Compute total frames from duration — clamp to a safe integer
      setTotalFrames(Math.max(0, Math.round(video.duration * fps)));
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("loadedmetadata", onLoadedMetadata);

    // If the video element already has metadata (e.g. after hot-reload), sync immediately
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      setTotalFrames(Math.max(0, Math.round(video.duration * fps)));
    }

    return () => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
    };
  }, [videoRef, fps, setCurrentFrame, setTotalFrames]);

  // ── Navigation helpers ─────────────────────────────────────────────────────

  const stepFrame = useCallback(
    (delta: 1 | -1) => {
      const video = videoRef.current;
      if (!video || fps <= 0) return;
      const frameDuration = 1 / fps;
      const newTime = video.currentTime + delta * frameDuration;
      video.currentTime = Math.max(0, Math.min(video.duration, newTime));
    },
    [videoRef, fps],
  );

  const seekToFrame = useCallback(
    (frame: number) => {
      const video = videoRef.current;
      if (!video || fps <= 0) return;
      const newTime = frame / fps;
      video.currentTime = Math.max(0, Math.min(video.duration, newTime));
    },
    [videoRef, fps],
  );

  return { stepFrame, seekToFrame, currentFrame, totalFrames };
}
