/**
 * MetricsCard — Displays a single biomechanical metric with label, value,
 * unit and a provenance badge.
 *
 * Decimal formatting rules:
 *   - Angles (deg, °): 1 decimal place
 *   - Distances (m, cm, mm): 2 decimal places
 *   - Forces (N, kN, kN/m): 0 decimal places
 *   - Everything else: 2 decimal places
 */

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// ─── Provenance config ────────────────────────────────────────────────────────

type Provenance =
  | "device_pose"
  | "container_pose"
  | "manual"
  | "patient_reported"
  | "derived"
  | "synthetic_demo"
  | string;

const PROVENANCE_CONFIG: Record<
  string,
  { label: string; className: string; description: string }
> = {
  device_pose: {
    label: "Pose AI",
    className: "bg-blue-100 text-blue-700 border-blue-200",
    description: "Estimado por modelo de pose no dispositivo",
  },
  container_pose: {
    label: "Workers AI",
    className: "bg-violet-100 text-violet-700 border-violet-200",
    description: "Estimado pelo pipeline Workers AI (server-side)",
  },
  manual: {
    label: "Manual",
    className: "bg-emerald-100 text-emerald-700 border-emerald-200",
    description: "Medido manualmente pelo profissional",
  },
  patient_reported: {
    label: "Paciente",
    className: "bg-amber-100 text-amber-700 border-amber-200",
    description: "Informado pelo paciente",
  },
  derived: {
    label: "Derivado",
    className: "bg-slate-100 text-slate-600 border-slate-200",
    description: "Calculado a partir de outras métricas",
  },
  synthetic_demo: {
    label: "Demo",
    className: "bg-red-100 text-red-600 border-red-200",
    description: "Dado sintético para demonstração — não usar em laudo",
  },
};

function getProvenanceConfig(provenance: Provenance) {
  return (
    PROVENANCE_CONFIG[provenance] ?? {
      label: provenance,
      className: "bg-slate-100 text-slate-500 border-slate-200",
      description: "Procedência desconhecida",
    }
  );
}

// ─── Decimal formatting ───────────────────────────────────────────────────────

const ANGLE_UNITS = new Set(["deg", "°", "graus"]);
const DISTANCE_UNITS = new Set(["m", "cm", "mm"]);
const FORCE_UNITS = new Set(["N", "kN", "kN/m", "kNm"]);

function formatValue(value: number, unit: string | null | undefined): string {
  if (!isFinite(value) || isNaN(value)) return "—";
  const u = (unit ?? "").toLowerCase();
  if (ANGLE_UNITS.has(u) || u.includes("deg") || u.includes("°")) {
    return value.toFixed(1);
  }
  if (FORCE_UNITS.has(unit ?? "") || u.startsWith("kn") || u === "n") {
    return value.toFixed(0);
  }
  if (DISTANCE_UNITS.has(unit ?? "")) {
    return value.toFixed(2);
  }
  return value.toFixed(2);
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface MetricsCardProps {
  /** Human-readable metric label (e.g. "Altura do salto"). */
  label: string;
  /** Numeric metric value. Pass null/undefined to show "—". */
  value: number | null | undefined;
  /** Unit string (e.g. "cm", "W", "kN/m"). */
  unit?: string | null;
  /** Provenance of the metric (controls badge color). */
  provenance?: Provenance;
  /** Optional tooltip description on the label. */
  description?: string;
  /** Whether the metric has been acknowledged by a clinician. */
  acknowledged?: boolean;
  /** Visual emphasis variant. */
  variant?: "default" | "highlight" | "warning";
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function MetricsCard({
  label,
  value,
  unit,
  provenance,
  description,
  acknowledged,
  variant = "default",
  className,
}: MetricsCardProps) {
  const formattedValue = value != null ? formatValue(value, unit) : "—";
  const prov = provenance ? getProvenanceConfig(provenance) : null;

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          "flex flex-col gap-1 rounded-lg border p-3 bg-card",
          variant === "highlight" && "border-primary/40 bg-primary/5",
          variant === "warning" && "border-amber-400/40 bg-amber-50",
          className,
        )}
      >
        {/* Label row */}
        <div className="flex items-center justify-between gap-2">
          {description ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-xs font-medium text-muted-foreground cursor-help underline decoration-dotted">
                  {label}
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-56 text-xs">
                {description}
              </TooltipContent>
            </Tooltip>
          ) : (
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
          )}

          {/* Provenance badge */}
          {prov && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className={cn(
                    "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none cursor-help shrink-0",
                    prov.className,
                  )}
                  aria-label={`Procedência: ${prov.label}`}
                >
                  {prov.label}
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                {prov.description}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Value row */}
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-2xl font-bold tabular-nums leading-none",
              value == null && "text-muted-foreground",
              variant === "highlight" && "text-primary",
              variant === "warning" && "text-amber-600",
            )}
          >
            {formattedValue}
          </span>
          {unit && value != null && (
            <span className="text-xs text-muted-foreground font-medium">{unit}</span>
          )}
        </div>

        {/* Acknowledged indicator */}
        {acknowledged === false && provenance && provenance !== "synthetic_demo" && (
          <p className="text-[10px] text-amber-600 mt-0.5" role="status">
            Aguardando conferência
          </p>
        )}
      </div>
    </TooltipProvider>
  );
}
