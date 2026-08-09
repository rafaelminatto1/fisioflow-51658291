/**
 * JumpStudio — Vertical jump analysis module
 *
 * Extracts takeoff / landing frames from the event list and computes
 * jump metrics via Bosco 1983 + Sayers 1999:
 *   h  = g × tf² / 8
 *   PP = 60.7 × h_cm + 45.3 × massKg − 2055
 *
 * Convention: toe_off = takeoff moment, contact_initial = landing moment.
 *
 * The studio reads patientMass and declaredFps from the assessment store
 * and exposes "Marcar Decolagem / Aterrissagem" buttons that activate the
 * event marker tool on the canvas.
 */

import * as React from "react";
import { useMemo } from "react";
import { Footprints, AlertCircle, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { MetricsCard } from "../components/MetricsCard";
import { calcJumpMetrics, type JumpMetrics } from "../lib/formulas";
import { useAssessmentStore } from "../stores/assessmentStore";
import { useCanvasStore } from "../stores/canvasStore";
import type { BiomechanicsEventRow } from "../lib/types";
import { cn } from "@/lib/utils";

// ─── Props ────────────────────────────────────────────────────────────────────

export interface JumpStudioProps {
  metrics: JumpMetrics | null;
  events: BiomechanicsEventRow[];
  fps: number;
  mass: number | null;
  onMetricsChange: (metrics: Partial<JumpMetrics>) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extracts the first toe_off (takeoff) and first contact_initial (landing)
 * from the event list, sorted chronologically.
 * Returns null if one or both are missing.
 */
function extractJumpFrames(
  events: BiomechanicsEventRow[],
): { takeoffFrame: number; landingFrame: number } | null {
  const sorted = [...events].sort((a, b) => {
    const fa = a.frameIndex ?? 0;
    const fb = b.frameIndex ?? 0;
    return fa - fb;
  });

  const takeoffEvent = sorted.find((e) => e.eventType === "toe_off");
  const landingEvent = sorted.find(
    (e) =>
      e.eventType === "contact_initial" &&
      (e.frameIndex ?? 0) > (takeoffEvent?.frameIndex ?? 0),
  );

  if (!takeoffEvent || !landingEvent) return null;
  const takeoffFrame = takeoffEvent.frameIndex ?? 0;
  const landingFrame = landingEvent.frameIndex ?? 0;
  return { takeoffFrame, landingFrame };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function JumpStudio({ events, fps, onMetricsChange }: JumpStudioProps) {
  const patientMass = useAssessmentStore((s) => s.patientMass);
  const setPatientMass = useAssessmentStore((s) => s.setPatientMass);
  const setActiveTool = useCanvasStore((s) => s.setActiveTool);

  // ── Extract jump frames from events ──────────────────────────────────────
  const jumpFrames = useMemo(() => extractJumpFrames(events), [events]);

  // ── Compute metrics ───────────────────────────────────────────────────────
  const computedMetrics = useMemo(() => {
    if (!jumpFrames || !patientMass) return null;
    const result = calcJumpMetrics({
      takeoffFrame: jumpFrames.takeoffFrame,
      landingFrame: jumpFrames.landingFrame,
      fps,
      massKg: patientMass,
    });
    return result;
  }, [jumpFrames, patientMass, fps]);

  // Notify parent when metrics change
  React.useEffect(() => {
    if (computedMetrics?.valid) {
      onMetricsChange(computedMetrics);
    }
  }, [computedMetrics, onMetricsChange]);

  // ── Derived display values ─────────────────────────────────────────────
  const hasTakeoff = events.some((e) => e.eventType === "toe_off");
  const hasLanding = events.some((e) => e.eventType === "contact_initial");
  const metricsValid = computedMetrics?.valid === true ? computedMetrics : null;
  const metricsError =
    computedMetrics?.valid === false ? computedMetrics.reason : null;

  // ── Mass input local state ─────────────────────────────────────────────
  const [massInput, setMassInput] = React.useState<string>(
    patientMass != null ? String(patientMass) : "",
  );
  const [massError, setMassError] = React.useState<string | null>(null);

  const handleMassChange = (value: string) => {
    setMassInput(value);
    const num = parseFloat(value);
    if (isNaN(num) || num < 20 || num > 300) {
      setMassError("Massa deve estar entre 20 e 300 kg");
      setPatientMass(null);
    } else {
      setMassError(null);
      setPatientMass(num);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Footprints className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Análise de Salto Vertical</h3>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="jump-mass" className="text-xs">
            Massa corporal (kg)
          </Label>
          <Input
            id="jump-mass"
            type="number"
            min={20}
            max={300}
            step={0.5}
            placeholder="Ex: 70"
            value={massInput}
            onChange={(e) => handleMassChange(e.target.value)}
            className={cn("h-8 text-sm", massError && "border-destructive")}
          />
          {massError && (
            <p className="text-[11px] text-destructive">{massError}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">FPS do vídeo</Label>
          <div className="flex h-8 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
            {fps} fps
          </div>
        </div>
      </div>

      <Separator />

      {/* Event marker buttons */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          Marcar eventos no canvas
        </p>
        <div className="flex gap-2">
          <Button
            variant={hasTakeoff ? "secondary" : "outline"}
            size="sm"
            className="flex-1 text-xs gap-1.5"
            onClick={() => setActiveTool("eventMarker")}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            {hasTakeoff ? "✓ Decolagem marcada" : "Marcar Decolagem"}
          </Button>
          <Button
            variant={hasLanding ? "secondary" : "outline"}
            size="sm"
            className="flex-1 text-xs gap-1.5"
            onClick={() => setActiveTool("eventMarker")}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            {hasLanding ? "✓ Aterrissagem marcada" : "Marcar Aterrissagem"}
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Decolagem = Toe-off (laranja) · Aterrissagem = Contato inicial (verde)
        </p>
      </div>

      {/* Validation errors / warnings */}
      {!patientMass && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="h-3.5 w-3.5" />
          <AlertDescription className="text-xs">
            Informe a massa corporal para calcular as métricas.
          </AlertDescription>
        </Alert>
      )}

      {patientMass && !jumpFrames && (
        <Alert className="py-2 border-amber-200 bg-amber-50 text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700">
            Marque um evento de <strong>Decolagem</strong> (toe-off) e um de{" "}
            <strong>Aterrissagem</strong> (contato inicial) para calcular as
            métricas.
          </AlertDescription>
        </Alert>
      )}

      {metricsError && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="h-3.5 w-3.5" />
          <AlertDescription className="text-xs">{metricsError}</AlertDescription>
        </Alert>
      )}

      <Separator />

      {/* Metrics cards */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          Resultados (Bosco 1983 · Sayers 1999)
        </p>
        <div className="grid grid-cols-1 gap-2">
          <MetricsCard
            label="Tempo de voo"
            value={metricsValid?.flightTimeSec ?? null}
            unit="s"
            provenance="derived"
            description="tf = (frame_aterrissagem − frame_decolagem) / fps"
          />
          <MetricsCard
            label="Altura do salto"
            value={metricsValid?.jumpHeightCm ?? null}
            unit="cm"
            provenance="derived"
            variant={metricsValid ? "highlight" : "default"}
            description="h = g × tf² / 8   (Bosco 1983)"
          />
          <MetricsCard
            label="Potência pico"
            value={metricsValid?.peakPowerW ?? null}
            unit="W"
            provenance="derived"
            description="PP = 60.7 × h_cm + 45.3 × massa − 2055   (Sayers 1999)"
          />
        </div>
      </div>
    </div>
  );
}
