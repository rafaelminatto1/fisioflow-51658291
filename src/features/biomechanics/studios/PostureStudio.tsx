/**
 * PostureStudio — Postural analysis module
 *
 * Provides a toolbar for activating goniometry and plumb-line tools on the
 * canvas. Displays a running list of measured angles (from useGoniometry)
 * with editable anatomical labels, per-entry delete, and a placeholder
 * "compare two frames" panel.
 */

import * as React from "react";
import { useState, useCallback } from "react";
import { Ruler, AlignCenter, Trash2, Pencil, Check, CopyPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useGoniometry, type AngleHistoryEntry } from "../hooks/useGoniometry";
import { useCanvasStore } from "../stores/canvasStore";
import { cn } from "@/lib/utils";

// ─── Props ────────────────────────────────────────────────────────────────────

export interface PostureStudioProps {
  fps: number;
  onAngleCapture?: (angle: {
    label: string;
    angleDeg: number;
    frameIndex: number;
  }) => void;
}

// ─── Angle row ────────────────────────────────────────────────────────────────

interface AngleRowProps {
  entry: AngleHistoryEntry;
  label: string;
  onLabelChange: (label: string) => void;
  onDelete: () => void;
}

function AngleRow({ entry, label, onLabelChange, onDelete }: AngleRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label);

  const commit = useCallback(() => {
    onLabelChange(draft.trim() || label);
    setEditing(false);
  }, [draft, label, onLabelChange]);

  return (
    <div className="flex items-center gap-2 rounded-md border bg-card px-2 py-1.5">
      {/* Angle badge */}
      <Badge
        variant="secondary"
        className="shrink-0 tabular-nums font-bold text-xs min-w-[56px] justify-center"
      >
        {entry.angleDeg.toFixed(1)}°
      </Badge>

      {/* Label */}
      {editing ? (
        <Input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          className="h-6 text-xs flex-1"
        />
      ) : (
        <span className="flex-1 text-xs text-foreground truncate">{label}</span>
      )}

      {/* Frame ref */}
      <span className="text-[10px] text-muted-foreground shrink-0">
        f{entry.frameIndex}
      </span>

      {/* Edit / commit */}
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => (editing ? commit() : setEditing(true))}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label={editing ? "Confirmar rótulo" : "Editar rótulo"}
            >
              {editing ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Pencil className="h-3.5 w-3.5" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {editing ? "Salvar" : "Editar nome"}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onDelete}
              className="text-muted-foreground hover:text-destructive transition-colors"
              aria-label="Remover ângulo"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            Remover
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function PostureStudio({ fps: _fps, onAngleCapture }: PostureStudioProps) {
  const setActiveTool = useCanvasStore((s) => s.setActiveTool);
  const activeTool = useCanvasStore((s) => s.activeTool);

  // Local labels map: angleHistory index → custom label
  const [labels, setLabels] = useState<Record<number, string>>({});
  // Local delete set (indices removed from display)
  const [deleted, setDeleted] = useState<Set<number>>(new Set());

  const { currentAngle, angleHistory, isRecording, toggleRecording } =
    useGoniometry({
      onAngleMeasured: (result, points) => {
        const entry: AngleHistoryEntry = {
          angleDeg: result.angleDeg,
          frameIndex: 0, // frameIndex comes from useGoniometry internally
          points,
        };
        onAngleCapture?.({
          label: "Ângulo",
          angleDeg: result.angleDeg,
          frameIndex: entry.frameIndex,
        });
      },
    });

  const visibleAngles = angleHistory.filter((_, i) => !deleted.has(i));

  const handleDeleteAngle = useCallback((idx: number) => {
    setDeleted((prev) => new Set([...prev, idx]));
  }, []);

  const handleLabelChange = useCallback((idx: number, label: string) => {
    setLabels((prev) => ({ ...prev, [idx]: label }));
  }, []);

  const defaultLabel = (idx: number) =>
    labels[idx] ?? `Ângulo ${idx + 1}`;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Ruler className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Análise Postural</h3>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-2">
        <Label className="text-xs text-muted-foreground">Ferramentas</Label>
        <div className="flex gap-2">
          <Button
            variant={activeTool === "goniometer" ? "default" : "outline"}
            size="sm"
            className="flex-1 text-xs gap-1.5"
            onClick={() =>
              setActiveTool(activeTool === "goniometer" ? "select" : "goniometer")
            }
          >
            <Ruler className="h-3.5 w-3.5" />
            Goniometria
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 text-xs gap-1.5"
            onClick={() => setActiveTool("select")}
            title="Linha de prumo (em breve)"
            disabled
          >
            <AlignCenter className="h-3.5 w-3.5" />
            Linha de prumo
          </Button>
        </div>

        {/* Recording toggle */}
        <Button
          variant={isRecording ? "secondary" : "ghost"}
          size="sm"
          className={cn(
            "w-full text-xs gap-1.5",
            isRecording && "border border-primary/30",
          )}
          onClick={toggleRecording}
        >
          <CopyPlus className="h-3.5 w-3.5" />
          {isRecording ? "Gravando ângulos ●" : "Gravar ângulos"}
        </Button>
      </div>

      {/* Current measurement */}
      {currentAngle !== null && (
        <div className="rounded-md border bg-primary/5 border-primary/20 px-3 py-2 text-sm font-bold text-primary tabular-nums text-center">
          {currentAngle.toFixed(1)}°
        </div>
      )}

      <Separator />

      {/* Angle history */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">
            Ângulos medidos ({visibleAngles.length})
          </Label>
          {visibleAngles.length > 0 && (
            <button
              type="button"
              onClick={() => setDeleted(new Set(angleHistory.map((_, i) => i)))}
              className="text-[11px] text-muted-foreground hover:text-destructive transition-colors"
            >
              Limpar tudo
            </button>
          )}
        </div>

        {visibleAngles.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            Nenhum ângulo medido. Use a ferramenta de goniometria e clique em 3 pontos no canvas.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {angleHistory.map((entry, i) => {
              if (deleted.has(i)) return null;
              return (
                <AngleRow
                  key={i}
                  entry={entry}
                  label={defaultLabel(i)}
                  onLabelChange={(label) => handleLabelChange(i, label)}
                  onDelete={() => handleDeleteAngle(i)}
                />
              );
            })}
          </div>
        )}
      </div>

      <Separator />

      {/* Compare frames — placeholder */}
      <div className="flex flex-col gap-2">
        <Label className="text-xs text-muted-foreground">Comparar frames</Label>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="compare-frame-a" className="text-[11px]">
              Frame A
            </Label>
            <Input
              id="compare-frame-a"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              className="h-8 text-sm"
              disabled
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="compare-frame-b" className="text-[11px]">
              Frame B
            </Label>
            <Input
              id="compare-frame-b"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              className="h-8 text-sm"
              disabled
            />
          </div>
        </div>
        <Button variant="outline" size="sm" className="text-xs" disabled>
          Comparar (em breve)
        </Button>
      </div>
    </div>
  );
}
