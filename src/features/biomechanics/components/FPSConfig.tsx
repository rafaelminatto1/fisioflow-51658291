/**
 * FPSConfig — Declared FPS selector for biomechanics assessments.
 *
 * Provides a shadcn Select with common presets (30/60/120/240) plus a
 * numeric input for arbitrary values. Validation is enforced via Zod [24, 480].
 * onChange fires only when the value is valid; it also updates assessmentStore.
 */

import * as React from "react";
import { useCallback, useState } from "react";
import { z } from "zod";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAssessmentStore } from "../stores/assessmentStore";

// ─── Validation ───────────────────────────────────────────────────────────────

const FpsSchema = z.number().int("FPS deve ser inteiro").min(24, "FPS mínimo: 24").max(480, "FPS máximo: 480");

const FPS_PRESETS = [30, 60, 120, 240] as const;
type FpsPreset = (typeof FPS_PRESETS)[number];

// ─── Props ────────────────────────────────────────────────────────────────────

export interface FPSConfigProps {
  /** FPS detected automatically from video metadata, if available. */
  detectedFps: number | null;
  /** Current FPS value (controlled). */
  value: number;
  /** Called only when the new value passes Zod validation. */
  onChange: (fps: number) => void;
  disabled?: boolean;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FPSConfig({
  detectedFps,
  value,
  onChange,
  disabled = false,
  className,
}: FPSConfigProps) {
  const setDeclaredFps = useAssessmentStore((s) => s.setDeclaredFps);

  // Local state for the custom text input
  const [customRaw, setCustomRaw] = useState<string>("");
  const [customError, setCustomError] = useState<string | null>(null);

  // Whether the current value matches one of the presets
  const isPresetValue = (FPS_PRESETS as readonly number[]).includes(value);

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handlePresetChange = useCallback(
    (presetStr: string) => {
      const fps = parseInt(presetStr, 10) as FpsPreset;
      if (isNaN(fps)) return; // "custom" option selected — ignore
      setCustomRaw("");
      setCustomError(null);
      setDeclaredFps(fps);
      onChange(fps);
    },
    [onChange, setDeclaredFps],
  );

  const handleCustomChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      setCustomRaw(raw);

      const parsed = parseInt(raw, 10);
      const result = FpsSchema.safeParse(parsed);

      if (!result.success) {
        setCustomError(result.error.issues[0].message);
        return;
      }

      setCustomError(null);
      setDeclaredFps(result.data);
      onChange(result.data);
    },
    [onChange, setDeclaredFps],
  );

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor="fps-select" className="text-sm font-medium">
          FPS declarado
        </Label>
        {detectedFps !== null && detectedFps !== value && (
          <span className="text-xs text-muted-foreground">
            Detectado: {detectedFps} fps
          </span>
        )}
      </div>

      <div className="flex gap-2">
        {/* Preset dropdown */}
        <Select
          value={isPresetValue ? String(value) : "custom"}
          onValueChange={handlePresetChange}
          disabled={disabled}
        >
          <SelectTrigger id="fps-select" className="w-32" aria-label="Selecionar FPS">
            <SelectValue placeholder="FPS" />
          </SelectTrigger>
          <SelectContent>
            {FPS_PRESETS.map((fps) => (
              <SelectItem key={fps} value={String(fps)}>
                {fps} fps
              </SelectItem>
            ))}
            <SelectItem value="custom" disabled className="text-muted-foreground">
              Personalizado
            </SelectItem>
          </SelectContent>
        </Select>

        {/* Custom numeric input (always visible for flexibility) */}
        <div className="flex flex-col gap-1 flex-1">
          <Input
            id="fps-custom"
            type="number"
            min={24}
            max={480}
            step={1}
            placeholder={String(value)}
            value={customRaw}
            onChange={handleCustomChange}
            disabled={disabled}
            aria-label="FPS personalizado"
            aria-describedby={customError ? "fps-error" : undefined}
            className={cn("h-9", customError && "border-destructive focus-visible:ring-destructive")}
          />
          {customError && (
            <p id="fps-error" className="text-xs text-destructive" role="alert">
              {customError}
            </p>
          )}
        </div>
      </div>

      {detectedFps !== null && (
        <p className="text-xs text-muted-foreground">
          FPS do arquivo:{" "}
          <button
            type="button"
            className="underline hover:text-foreground transition-colors disabled:pointer-events-none"
            disabled={disabled}
            onClick={() => {
              setCustomRaw("");
              setCustomError(null);
              setDeclaredFps(detectedFps);
              onChange(detectedFps);
            }}
          >
            restaurar {detectedFps} fps
          </button>
        </p>
      )}
    </div>
  );
}
