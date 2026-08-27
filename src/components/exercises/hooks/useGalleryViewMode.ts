import { useState, useCallback, useEffect } from "react";
import type { ViewMode } from "../../../lib/types/mediaGallery";

type TransitionState = "idle" | "transitioning";

export function useGalleryViewMode(initialMode: ViewMode = "grid", reducedMotion = false) {
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const [transitionState, setTransitionState] = useState<TransitionState>("idle");
  const [previousMode, setPreviousMode] = useState<ViewMode | null>(null);

  const transitionDuration = reducedMotion ? 0 : 300;

  const changeViewMode = useCallback((mode: ViewMode) => {
    if (mode === viewMode) return;

    setPreviousMode(viewMode);
    setTransitionState("transitioning");
    setViewMode(mode);

    if (transitionDuration > 0) {
      setTimeout(() => {
        setTransitionState("idle");
      }, transitionDuration);
    } else {
      setTransitionState("idle");
    }
  }, [viewMode, transitionDuration]);

  const resetTransition = useCallback(() => {
    setTransitionState("idle");
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setTransitionState("idle");
    }
  }, [reducedMotion]);

  return {
    viewMode,
    previousMode,
    transitionState,
    isTransitioning: transitionState === "transitioning",
    changeViewMode,
    resetTransition,
  };
}