/**
 * GaitStudio — Gait / running spring-mass analysis module (Morin 2005)
 *
 * Derives contact time (tc) and flight time (tf) from paired events:
 *   tc = (toe_off.frameIndex − contact_initial.frameIndex) / fps
 *   tf = (next_contact_initial.frameIndex − toe_off.frameIndex) / fps
 *
 * Then computes:
 *   cadence    = 120 / (tc + tf)
 *   deltaY     = g × tc² / π²        (CoM oscillation)
 *   Fmax       = π × m × g × (tc+tf) / tc
 *   Kvert      = Fmax / deltaY        (kN/m)
 *   deltaL     = L0 − √(L0² − (v×tc/2)²)
 *   Kleg       = Fmax / deltaL        (kN/m)
 */

import * as React from "react";
import { useMemo } from "react";
import { Activity, AlertCircle, AlertTriangle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { MetricsCard } from "../components/MetricsCard";
import { calcGaitMetrics, type GaitMetrics } from "../lib/formulas";
import { useAssessmentStore } from "../stores/assessmentStore";
import type { BiomechanicsEventRow } from "../lib/types";
import { cn } from "@/lib/utils";

// ─── Props ────────────────────────────────────────────────────────────────────

export interface GaitStudioProps {
  metrics: GaitMetrics | null;
  events: BiomechanicsEventRow[];
  fps: number;
  mass: number | null;
  legLength: number | null;
  onEventsChange: (events: BiomechanicsEventRow[]) => void;
  onMetricsChange: (metrics: Partial<GaitMetrics>) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Derives tc/tf pair from a list of events sorted chronologically.
 *   1. IC1 = first contact_initial
 *   2. TO1 = first toe_off after IC1       → tc = (TO1 - IC1) / fps
 *   3. IC2 = first contact_initial after TO1 (optional) → tf = (IC2 - TO1) / fps
 */
function deriveTcTf(
  events: BiomechanicsEventRow[],
  fps: number,
): { tcSec: number; tfSec: number } | null {
  if (fps <= 0) return null;

  const sorted = [...events].sort((a, b) => (a.frameIndex ?? 0) - (b.frameIndex ?? 0));

  const ic1 = sorted.find((e) => e.eventType === "contact_initial");
  if (!ic1) return null;

  const to1 = sorted.find(
    (e) =>
      e.eventType === "toe_off" && (e.frameIndex ?? 0) > (ic1.frameIndex ?? 0),
  );
  if (!to1) return null;

  const tcSec = ((to1.frameIndex ?? 0) - (ic1.frameIndex ?? 0)) / fps;

  const ic2 = sorted.find(
    (e) =>
      e.eventType === "contact_initial" &&
      (e.frameIndex ?? 0) > (to1.frameIndex ?? 0),
  );
  const tfSec = ic2 ? ((ic2.frameIndex ?? 0) - (to1.frameIndex ?? 0)) / fps : 0;

  return { tcSec, tfSec };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function GaitStudio({ events, fps, onMetricsChange }: GaitStudioProps) {
  const patientMass = useAssessmentStore((s) => s.patientMass);
  const setPatientMass = useAssessmentStore((s) => s.setPatientMass);
  const legLength = useAssessmentStore((s) => s.legLength);
  const setLegLength = useAssessmentStore((s) => s.setLegLength);
  const runSpeed = useAssessmentStore((s) => s.runSpeed);
  const setRunSpeed = useAssessmentStore((s) => s.setRunSpeed);

  // ── Derive tc/tf from events ──────────────────────────────────────────────
  const tcTfPair = useMemo(() => deriveTcTf(events, fps), [events, fps]);

  // ── Compute metrics ───────────────────────────────────────────────────────
  const computedMetrics = useMemo(() => {
    if (!tcTfPair || !patientMass || !legLength) return null;
    return calcGaitMetrics({
      tcSec: tcTfPair.tcSec,
      tfSec: tcTfPair.tfSec,
      massKg: patientMass,
      legLengthM: legLength,
      speedMs: runSpeed,
    });
  }, [tcTfPair, patientMass, legLength, runSpeed]);

  // Notify parent when metrics change
  React.useEffect(() => {
    if (computedMetrics?.valid) {
      onMetricsChange(computedMetrics);
    }
  }, [computedMetrics, onMetricsChange]);

  const metricsValid = computedMetrics?.valid === true ? computedMetrics : null;
  const metricsError =
    computedMetrics?.valid === false ? computedMetrics.reason : null;

  // ── Local input state ─────────────────────────────────────────────────────
  const [massInput, setMassInput] = React.useState<string>(
    patientMass != null ? String(patientMass) : "",
  );
  const [massError, setMassError] = React.useState<string | null>(null);

  const [legLenInput, setLegLenInput] = React.useState<string>(
    legLength != null ? String(legLength) : "",
  );
  const [legLenError, setLegLenError] = React.useState<string | null>(null);

  const [speedInput, setSpeedInput] = React.useState<string>(String(runSpeed));
  const [speedError, setSpeedError] = React.useState<string | null>(null);

  const handleMassChange = (v: string) => {
    setMassInput(v);
    const n = parseFloat(v);
    if (isNaN(n) || n < 20 || n > 300) {
      setMassError("Massa deve estar entre 20 e 300 kg");
      setPatientMass(null);
    } else {
      setMassError(null);
      setPatientMass(n);
    }
  };

  const handleLegLenChange = (v: string) => {
    setLegLenInput(v);
    const n = parseFloat(v);
    if (isNaN(n) || n < 0.5 || n > 1.5) {
      setLegLenError("Comprimento deve estar entre 0.5 e 1.5 m");
      setLegLength(null);
    } else {
      setLegLenError(null);
      setLegLength(n);
    }
  };

  const handleSpeedChange = (v: string) => {
    setSpeedInput(v);
    const n = parseFloat(v);
    if (isNaN(n) || n < 0) {
      setSpeedError("Velocidade deve ser ≥ 0 m/s");
    } else {
      setSpeedError(null);
      setRunSpeed(n);
    }
  };

  const hasTcTf = tcTfPair !== null;
  const speedIsZero = runSpeed === 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Análise de Marcha · Corrida</h3>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-2 gap-3">
        {/* Mass */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gait-mass" className="text-xs">
            Massa corporal (kg)
          </Label>
          <Input
            id="gait-mass"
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

        {/* Leg length */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gait-leg-len" className="text-xs">
            Comprimento do membro (m)
          </Label>
          <Input
            id="gait-leg-len"
            type="number"
            min={0.5}
            max={1.5}
            step={0.01}
            placeholder="Ex: 0.90"
            value={legLenInput}
            onChange={(e) => handleLegLenChange(e.target.value)}
            className={cn("h-8 text-sm", legLenError && "border-destructive")}
          />
          {legLenError && (
            <p className="text-[11px] text-destructive">{legLenError}</p>
          )}
        </div>

        {/* Run speed */}
        <div className="flex flex-col gap-1.5 col-span-2">
          <Label htmlFor="gait-speed" className="text-xs">
            Velocidade de deslocamento (m/s)
          </Label>
          <Input
            id="gait-speed"
            type="number"
            min={0}
            max={12}
            step={0.1}
            placeholder="Ex: 2.5"
            value={speedInput}
            onChange={(e) => handleSpeedChange(e.target.value)}
            className={cn("h-8 text-sm", speedError && "border-destructive")}
          />
          {speedError && (
            <p className="text-[11px] text-destructive">{speedError}</p>
          )}
        </div>
      </div>

      {/* tc / tf derived display */}
      {hasTcTf && (
        <div className="flex gap-2 text-xs text-muted-foreground bg-muted rounded-md px-3 py-2">
          <span>
            <span className="font-medium text-foreground">tc</span> ={" "}
            {tcTfPair!.tcSec.toFixed(3)} s
          </span>
          <span className="text-muted-foreground/50">·</span>
          <span>
            <span className="font-medium text-foreground">tf</span> ={" "}
            {tcTfPair!.tfSec.toFixed(3)} s
          </span>
        </div>
      )}

      {/* Warnings */}
      {speedIsZero && (
        <Alert className="py-2 border-amber-200 bg-amber-50">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700">
            Velocidade de corrida necessária para kvert e kleg. Informe a velocidade de deslocamento.
          </AlertDescription>
        </Alert>
      )}

      {!hasTcTf && (
        <Alert className="py-2 border-amber-200 bg-amber-50">
          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700">
            Marque ao menos um <strong>Contato inicial</strong> e um <strong>Toe-off</strong> na
            timeline para derivar tc e tf.
          </AlertDescription>
        </Alert>
      )}

      {!patientMass && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="h-3.5 w-3.5" />
          <AlertDescription className="text-xs">
            Informe a massa corporal para calcular as métricas.
          </AlertDescription>
        </Alert>
      )}

      {!legLength && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="h-3.5 w-3.5" />
          <AlertDescription className="text-xs">
            Informe o comprimento do membro inferior para calcular kvert e kleg.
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

      {/* Metrics */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          Resultados (Morin 2005 spring-mass)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <MetricsCard
            label="Cadência"
            value={metricsValid?.cadenceStepsPerMin ?? null}
            unit="passos/min"
            provenance="derived"
            description="120 / (tc + tf)   [bilateral]"
            variant={metricsValid ? "highlight" : "default"}
          />
          <MetricsCard
            label="Oscilação CoM"
            value={
              metricsValid ? metricsValid.deltaYM * 100 : null
            }
            unit="cm"
            provenance="derived"
            description="deltaY = g × tc² / π²   (metros → cm × 100)"
          />
          <MetricsCard
            label="Força pico GRF"
            value={metricsValid?.fmaxN ?? null}
            unit="N"
            provenance="derived"
            description="Fmax = π × m × g × (tc+tf) / tc"
          />
          <MetricsCard
            label="Rigidez vertical"
            value={metricsValid?.kvertKNm ?? null}
            unit="kN/m"
            provenance="derived"
            description="Kvert = Fmax / deltaY"
            variant={speedIsZero ? "warning" : "default"}
          />
          <MetricsCard
            label="Compressão membro"
            value={metricsValid?.deltaLM != null ? metricsValid.deltaLM * 100 : null}
            unit="cm"
            provenance="derived"
            description="deltaL = L0 − √(L0² − (v×tc/2)²)   (metros → cm × 100)"
          />
          <MetricsCard
            label="Rigidez do membro"
            value={metricsValid?.klegKNm ?? null}
            unit="kN/m"
            provenance="derived"
            description="Kleg = Fmax / deltaL"
            variant={speedIsZero ? "warning" : "default"}
          />
        </div>
      </div>
    </div>
  );
}
