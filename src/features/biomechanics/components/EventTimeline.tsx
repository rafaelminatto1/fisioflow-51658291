/**
 * EventTimeline — Horizontal frame timeline with biomechanical event markers.
 *
 * Renders a drag-and-drop timeline bar that shows:
 * - Current frame position (playhead)
 * - contact_initial markers (green)
 * - toe_off markers (orange)
 * - Tooltip per marker: type + timestamp in ms
 * - Click on the bar seeks to that frame
 * - Drag markers horizontally to reposition
 */

import * as React from "react";
import { useCallback, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { BiomechanicsEventRow, EventType } from "../lib/types";

// ─── Config ───────────────────────────────────────────────────────────────────

const EVENT_COLORS: Record<string, { bg: string; border: string; label: string }> = {
  contact_initial: {
    bg: "bg-emerald-500",
    border: "border-emerald-600",
    label: "Contato inicial",
  },
  toe_off: {
    bg: "bg-orange-400",
    border: "border-orange-500",
    label: "Toe-off",
  },
};

function getEventStyle(eventType: string) {
  return EVENT_COLORS[eventType] ?? { bg: "bg-slate-400", border: "border-slate-500", label: eventType };
}

function framesToMs(frames: number, fps: number): number {
  return Math.round((frames / fps) * 1000);
}

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface EventTimelineProps {
  events: BiomechanicsEventRow[];
  totalFrames: number;
  currentFrame: number;
  fps: number;
  /** Called when the user clicks the bar without an existing marker. */
  onEventAdd: (type: EventType, frameIndex: number) => void;
  onEventDelete: (eventId: string) => void;
  onEventMove: (eventId: string, newFrame: number) => void;
  onSeek: (frameIndex: number) => void;
  /** If provided, a type-selector button set is shown above the bar. */
  activeAddType?: EventType;
  onActiveAddTypeChange?: (type: EventType) => void;
  disabled?: boolean;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function EventTimeline({
  events,
  totalFrames,
  currentFrame,
  fps,
  onEventAdd,
  onEventDelete,
  onEventMove,
  onSeek,
  activeAddType = "contact_initial",
  onActiveAddTypeChange,
  disabled = false,
  className,
}: EventTimelineProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{ id: string; startX: number; startFrame: number } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const xToFrame = useCallback(
    (clientX: number): number => {
      const bar = barRef.current;
      if (!bar || totalFrames <= 0) return 0;
      const { left, width } = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - left) / width));
      return Math.round(ratio * (totalFrames - 1));
    },
    [totalFrames],
  );

  const frameToPercent = useCallback(
    (frame: number): number => {
      if (totalFrames <= 1) return 0;
      return (frame / (totalFrames - 1)) * 100;
    },
    [totalFrames],
  );

  // ── Bar click — seek or place marker ─────────────────────────────────────────

  const handleBarClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      const frame = xToFrame(e.clientX);
      // If a marker is being placed, add it; otherwise seek
      if (e.shiftKey) {
        onEventAdd(activeAddType, frame);
      } else {
        onSeek(frame);
      }
    },
    [disabled, xToFrame, onEventAdd, activeAddType, onSeek],
  );

  // ── Marker drag ───────────────────────────────────────────────────────────────

  const handleMarkerMouseDown = useCallback(
    (e: React.MouseEvent, event: BiomechanicsEventRow) => {
      if (disabled) return;
      e.stopPropagation();
      draggingRef.current = {
        id: event.id,
        startX: e.clientX,
        startFrame: event.frameIndex ?? framesToMs(event.timeMs, fps) / (1000 / fps),
      };
      setDraggingId(event.id);

      const handleMouseMove = (ev: MouseEvent) => {
        if (!draggingRef.current) return;
        const newFrame = xToFrame(ev.clientX);
        onEventMove(draggingRef.current.id, newFrame);
      };

      const handleMouseUp = () => {
        draggingRef.current = null;
        setDraggingId(null);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [disabled, fps, xToFrame, onEventMove],
  );

  // ── Render ────────────────────────────────────────────────────────────────────

  const playheadPct = frameToPercent(currentFrame);

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("flex flex-col gap-2 select-none", className)}>
        {/* Event type selector */}
        {onActiveAddTypeChange && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Adicionar (Shift+clique):</span>
            {(["contact_initial", "toe_off"] as EventType[]).map((type) => {
              const style = getEventStyle(type);
              return (
                <button
                  key={type}
                  type="button"
                  disabled={disabled}
                  onClick={() => onActiveAddTypeChange(type)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-opacity",
                    style.bg,
                    style.border,
                    "text-white",
                    activeAddType === type ? "opacity-100 ring-2 ring-offset-1 ring-current" : "opacity-60 hover:opacity-80",
                    disabled && "pointer-events-none opacity-40",
                  )}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Timeline bar */}
        <div
          ref={barRef}
          role="slider"
          aria-label="Timeline de frames"
          aria-valuemin={0}
          aria-valuemax={totalFrames - 1}
          aria-valuenow={currentFrame}
          tabIndex={disabled ? -1 : 0}
          onClick={handleBarClick}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === "ArrowLeft") onSeek(Math.max(0, currentFrame - 1));
            if (e.key === "ArrowRight") onSeek(Math.min(totalFrames - 1, currentFrame + 1));
          }}
          className={cn(
            "relative h-8 rounded-md bg-muted border cursor-pointer overflow-visible",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-l-md bg-muted-foreground/20 pointer-events-none"
            style={{ width: `${playheadPct}%` }}
          />

          {/* Event markers */}
          {events.map((event) => {
            const frameIdx =
              event.frameIndex != null
                ? event.frameIndex
                : Math.round((event.timeMs / 1000) * fps);
            const pct = frameToPercent(frameIdx);
            const style = getEventStyle(event.eventType);
            const isDragging = draggingId === event.id;
            const ms = event.timeMs ?? framesToMs(frameIdx, fps);

            return (
              <Tooltip key={event.id}>
                <TooltipTrigger asChild>
                  <div
                    className={cn(
                      "absolute top-0 bottom-0 flex items-center justify-center",
                      "-translate-x-1/2",
                    )}
                    style={{ left: `${pct}%` }}
                  >
                    {/* Marker pin */}
                    <div
                      onMouseDown={(e) => handleMarkerMouseDown(e, event)}
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        "w-3 h-full rounded-sm border cursor-grab active:cursor-grabbing transition-all",
                        style.bg,
                        style.border,
                        isDragging && "opacity-75 scale-110",
                        "hover:brightness-110",
                      )}
                      aria-label={`${style.label} — frame ${frameIdx}`}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold">{style.label}</span>
                  <span>Frame {frameIdx}</span>
                  <span>{formatMs(ms)}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEventDelete(event.id);
                      }}
                      className="flex items-center gap-1 text-destructive hover:underline mt-1"
                      aria-label={`Remover ${style.label}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      Remover
                    </button>
                  )}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-foreground pointer-events-none"
            style={{ left: `${playheadPct}%` }}
            aria-hidden
          >
            {/* Playhead triangle */}
            <div className="absolute -top-1 -translate-x-1/2 w-2 h-2 bg-foreground rotate-45" />
          </div>
        </div>

        {/* Frame / time labels */}
        <div className="flex justify-between text-[10px] text-muted-foreground pointer-events-none">
          <span>0</span>
          <span>frame {currentFrame} / {formatMs(framesToMs(currentFrame, fps))}</span>
          <span>{totalFrames > 0 ? totalFrames - 1 : 0}</span>
        </div>
      </div>
    </TooltipProvider>
  );
}
