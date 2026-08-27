"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import type { MediaItem } from "../../lib/types/mediaGallery";
import { cn } from "@/lib/utils";
import { getBestImageUrl } from "@/lib/imageUtils";

export interface ComparisonSliderProps {
  before: MediaItem;
  after: MediaItem;
  beforeLabel?: string;
  afterLabel?: string;
  height?: number;
  onChange?: (side: "before" | "after") => void;
}

export function ComparisonSlider({
  before,
  after,
  beforeLabel = "Antes",
  afterLabel = "Depois",
  height = 400,
  onChange,
}: ComparisonSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const animationFrameRef = useRef<number>(0);

  const getImageUrl = (item: MediaItem): string => {
    if (item.type === "youtube") {
      return `https://img.youtube.com/vi/${item.url}/hqdefault.jpg`;
    }
    return getBestImageUrl(item) || item.thumbnail || "/placeholder-image.svg";
  };

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    updateSliderPosition(e);
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isDragging && containerRef.current) {
        animationFrameRef.current = requestAnimationFrame(() => {
          updateSliderPosition(e);
        });
      }
    },
    [isDragging]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (isDragging && containerRef.current && e.touches[0]) {
        animationFrameRef.current = requestAnimationFrame(() => {
          const touch = e.touches[0];
          const rect = containerRef.current!.getBoundingClientRect();
          const x = touch.clientX - rect.left;
          const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
          setSliderPosition(percent);
        });
      }
    },
    [isDragging]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
  }, []);

  const updateSliderPosition = useCallback((e: MouseEvent | React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e as MouseEvent).clientX ?? (e as React.MouseEvent).clientX;
    const percent = Math.max(0, Math.min(100, ((x - rect.left) / rect.width) * 100));
    setSliderPosition(percent);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("mousemove", handleMouseMove);
    container.addEventListener("mouseup", handleMouseUp);
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleMouseUp);

    return () => {
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleMouseUp);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [handleMouseMove, handleMouseUp, handleTouchMove]);

  useEffect(() => {
    if (sliderPosition < 30) {
      onChange?.("before");
    } else if (sliderPosition > 70) {
      onChange?.("after");
    }
  }, [sliderPosition, onChange]);

  const beforeImageUrl = getImageUrl(before);
  const afterImageUrl = getImageUrl(after);

  return (
    <div
      ref={containerRef}
      className={cn(
        "comparison-slider",
        "relative rounded-lg overflow-hidden bg-gray-100",
        isDragging && "select-none",
      )}
      style={{ height }}
      role="slider"
      aria-label="Comparação antes e depois"
      aria-valuenow={sliderPosition}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          setSliderPosition(Math.max(0, sliderPosition - 5));
          onChange?.("before");
        } else if (e.key === "ArrowRight") {
          setSliderPosition(Math.min(100, sliderPosition + 5));
          onChange?.("after");
        }
      }}
    >
      <img
        src={beforeImageUrl}
        alt={`${before.title || ""} - ${beforeLabel}`}
        className="comparison-slider-image comparison-slider-image-before"
        style={{ height: "100%", width: "100%", objectFit: "cover" }}
        loading="eager"
        draggable={false}
      />
      <img
        src={afterImageUrl}
        alt={`${after.title || ""} - ${afterLabel}`}
        className="comparison-slider-image comparison-slider-image-after"
        style={{ height: "100%", width: "100%", objectFit: "cover" }}
        loading="eager"
        draggable={false}
      />

      <div
        className="comparison-slider-handle"
        style={{ left: `${sliderPosition}%` }}
        onMouseDown={handleMouseDown}
        onTouchStart={(e) => {
          e.preventDefault();
          setIsDragging(true);
          const touch = e.touches[0];
          if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const x = touch.clientX - rect.left;
            const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
            setSliderPosition(percent);
          }
        }}
        aria-hidden="true"
      >
        <div className="comparison-slider-handle-line" />
        <div className="comparison-slider-handle-button" />
      </div>

      <div
        className="comparison-slider-before-label"
        style={{ left: "8px", top: "8px" }}
        aria-hidden="true"
      >
        <span className="comparison-slider-label">{beforeLabel}</span>
      </div>
      <div
        className="comparison-slider-after-label"
        style={{ right: "8px", top: "8px" }}
        aria-hidden="true"
      >
        <span className="comparison-slider-label">{afterLabel}</span>
      </div>
    </div>
  );
}
