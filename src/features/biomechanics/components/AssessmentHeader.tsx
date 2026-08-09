/**
 * AssessmentHeader — Displays patient name, module label, and status badge
 * for the biomechanics workbench.
 *
 * Status badge colors:
 *   draft          → gray
 *   uploaded       → gray
 *   queued         → slate
 *   needs_review   → yellow/amber
 *   validated      → blue
 *   signed         → green
 *   awaiting_landmarks | failed → red
 */

import * as React from "react";
import { Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BiomechanicsAssessmentRow, BiomechanicsModule } from "../lib/types";

// ─── Status badge config ──────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; className: string }
> = {
  draft: {
    label: "Rascunho",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
  uploaded: {
    label: "Enviado",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
  queued: {
    label: "Na fila",
    className: "bg-slate-100 text-slate-500 border-slate-200",
  },
  processing: {
    label: "Processando",
    className: "bg-blue-100 text-blue-600 border-blue-200",
  },
  needs_review: {
    label: "Aguardando revisão",
    className: "bg-amber-100 text-amber-700 border-amber-200",
  },
  validated: {
    label: "Validado",
    className: "bg-blue-100 text-blue-700 border-blue-200",
  },
  signed: {
    label: "Assinado",
    className: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  awaiting_landmarks: {
    label: "Aguardando landmarks",
    className: "bg-red-100 text-red-700 border-red-200",
  },
  failed: {
    label: "Falhou",
    className: "bg-red-100 text-red-700 border-red-200",
  },
};

function getStatusConfig(status: string | null | undefined) {
  const key = status ?? "draft";
  return (
    STATUS_CONFIG[key] ?? {
      label: key,
      className: "bg-slate-100 text-slate-600 border-slate-200",
    }
  );
}

// ─── Module label map ─────────────────────────────────────────────────────────

const MODULE_LABELS: Record<BiomechanicsModule, string> = {
  gait: "Marcha / Corrida",
  jump: "Salto vertical",
  posture: "Postura",
  functional: "Gesto funcional",
};

// ─── Props ────────────────────────────────────────────────────────────────────

export interface AssessmentHeaderProps {
  assessment: BiomechanicsAssessmentRow;
  patientName: string;
  /** Active tab module (controls the subtitle). */
  activeModule?: BiomechanicsModule;
  /** Optional breadcrumb / extra context. */
  breadcrumb?: React.ReactNode;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AssessmentHeader({
  assessment,
  patientName,
  activeModule,
  breadcrumb,
  className,
}: AssessmentHeaderProps) {
  const statusCfg = getStatusConfig(assessment.status);
  const moduleLabel = activeModule ? MODULE_LABELS[activeModule] : null;

  return (
    <header
      className={cn(
        "flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between",
        "border-b pb-4",
        className,
      )}
    >
      {/* Left: patient + module */}
      <div className="flex flex-col gap-0.5">
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground mb-1">
            {breadcrumb}
          </nav>
        )}

        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary shrink-0" aria-hidden />
          <h1 className="text-lg font-semibold leading-tight">
            {patientName}
          </h1>
        </div>

        {moduleLabel && (
          <p className="text-sm text-muted-foreground ml-7">
            {moduleLabel}
            {assessment.createdAt && (
              <>
                {" · "}
                <time dateTime={new Date(assessment.createdAt).toISOString()}>
                  {new Date(assessment.createdAt).toLocaleDateString("pt-BR")}
                </time>
              </>
            )}
          </p>
        )}
      </div>

      {/* Right: status badge */}
      <div className="flex items-center gap-2 ml-7 sm:ml-0">
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold",
            statusCfg.className,
          )}
          aria-label={`Status: ${statusCfg.label}`}
        >
          {statusCfg.label}
        </span>
      </div>
    </header>
  );
}
