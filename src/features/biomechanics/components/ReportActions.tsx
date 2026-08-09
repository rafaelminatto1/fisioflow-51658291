/**
 * ReportActions — Sequential workflow controls for biomechanics assessments.
 *
 * Workflow stages: draft → validated → (pdf generated) → signed
 *
 * Rules:
 * - All controls are disabled when status === "signed" (immutable)
 * - Validate is only enabled when status === "needs_review"
 * - Generate PDF is enabled when status === "validated" or "signed"
 * - Sign is enabled when status === "validated" and a PDF exists
 * - Download link is shown when PDF URL is available in analysisData._pdf
 */

import * as React from "react";
import { CheckCircle2, Download, FileText, Lock, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BiomechanicsAssessmentRow } from "../lib/types";

// ─── Status helpers ───────────────────────────────────────────────────────────

type AssessmentStatus = string;

function isSigned(status: AssessmentStatus): boolean {
  return status === "signed";
}

function canValidate(status: AssessmentStatus): boolean {
  return status === "needs_review";
}

function canGeneratePdf(status: AssessmentStatus): boolean {
  return status === "validated" || status === "signed";
}

function canSign(status: AssessmentStatus, hasPdf: boolean): boolean {
  return status === "validated" && hasPdf;
}

// Extract PDF URL from analysisData._pdf.url (server stores it there)
function getPdfUrl(assessment: BiomechanicsAssessmentRow): string | null {
  const data = assessment.analysisData as Record<string, unknown> | null | undefined;
  if (!data) return null;
  const pdf = data["_pdf"] as Record<string, unknown> | undefined;
  return typeof pdf?.url === "string" ? pdf.url : null;
}

// ─── Step indicator ───────────────────────────────────────────────────────────

interface StepProps {
  step: number;
  label: string;
  completed: boolean;
  active: boolean;
}

function Step({ step, label, completed, active }: StepProps) {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={cn(
          "flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold shrink-0",
          completed && "border-emerald-500 bg-emerald-500 text-white",
          active && !completed && "border-primary bg-primary text-primary-foreground",
          !active && !completed && "border-muted text-muted-foreground",
        )}
        aria-hidden
      >
        {completed ? <CheckCircle2 className="h-3 w-3" /> : step}
      </div>
      <span
        className={cn(
          "text-xs",
          completed && "text-emerald-600 font-medium",
          active && !completed && "text-foreground font-medium",
          !active && !completed && "text-muted-foreground",
        )}
      >
        {label}
      </span>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ReportActionsProps {
  assessment: BiomechanicsAssessmentRow;
  patientName: string;
  onValidate: () => void;
  onGeneratePdf: () => void;
  onSign: () => void;
  /** Loading states per action for disabling + showing spinners. */
  isValidating?: boolean;
  isGeneratingPdf?: boolean;
  isSigning?: boolean;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ReportActions({
  assessment,
  patientName: _patientName,
  onValidate,
  onGeneratePdf,
  onSign,
  isValidating = false,
  isGeneratingPdf = false,
  isSigning = false,
  className,
}: ReportActionsProps) {
  const status = assessment.status ?? "draft";
  const pdfUrl = getPdfUrl(assessment);
  const signed = isSigned(status);
  const loading = isValidating || isGeneratingPdf || isSigning;

  // Step completion
  const step1Done = ["validated", "signed"].includes(status);
  const step2Done = step1Done && pdfUrl != null;
  const step3Done = status === "signed";

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {/* Workflow steps indicator */}
      <div className="flex items-center gap-3 flex-wrap">
        <Step step={1} label="Validar" completed={step1Done} active={canValidate(status)} />
        <div className="h-px w-4 bg-border shrink-0" aria-hidden />
        <Step
          step={2}
          label="Gerar PDF"
          completed={step2Done}
          active={canGeneratePdf(status) && !step2Done}
        />
        <div className="h-px w-4 bg-border shrink-0" aria-hidden />
        <Step step={3} label="Assinar" completed={step3Done} active={canSign(status, pdfUrl != null)} />
      </div>

      {/* Signed banner */}
      {signed && (
        <div
          className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
          role="status"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            Laudo assinado em{" "}
            {assessment.signedAt
              ? new Date(assessment.signedAt).toLocaleString("pt-BR")
              : "data desconhecida"}
            . Nenhuma alteração é permitida.
          </span>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        {/* Validate */}
        <Button
          size="sm"
          variant={canValidate(status) ? "default" : "outline"}
          disabled={!canValidate(status) || signed || loading}
          onClick={onValidate}
          aria-label="Validar avaliação"
        >
          <CheckCircle2 className="h-4 w-4 mr-1.5" aria-hidden />
          {isValidating ? "Validando…" : "Validar avaliação"}
        </Button>

        {/* Generate PDF */}
        <Button
          size="sm"
          variant={canGeneratePdf(status) && !step2Done ? "default" : "outline"}
          disabled={!canGeneratePdf(status) || signed || loading}
          onClick={onGeneratePdf}
          aria-label="Gerar PDF"
        >
          <FileText className="h-4 w-4 mr-1.5" aria-hidden />
          {isGeneratingPdf ? "Gerando…" : pdfUrl ? "Regenerar PDF" : "Gerar PDF"}
        </Button>

        {/* Sign */}
        <Button
          size="sm"
          variant={canSign(status, pdfUrl != null) ? "default" : "outline"}
          disabled={!canSign(status, pdfUrl != null) || signed || loading}
          onClick={onSign}
          aria-label="Assinar laudo"
        >
          <PenLine className="h-4 w-4 mr-1.5" aria-hidden />
          {isSigning ? "Assinando…" : "Assinar laudo"}
        </Button>
      </div>

      {/* PDF download link */}
      {pdfUrl && (
        <a
          href={pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className={cn(
            "inline-flex items-center gap-1.5 text-sm text-primary underline-offset-2 hover:underline",
            "transition-opacity",
          )}
          aria-label="Baixar laudo em PDF"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden />
          Baixar laudo PDF
        </a>
      )}

      {/* Warning when no PDF yet and signed controls are blocked */}
      {!signed && canGeneratePdf(status) && !pdfUrl && (
        <p className="text-xs text-muted-foreground">
          Gere o PDF antes de assinar o laudo.
        </p>
      )}
    </div>
  );
}
