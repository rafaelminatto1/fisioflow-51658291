/**
 * ProtocolPanel — Protocol guide for the active biomechanics module.
 *
 * Renders an Accordion with three sections derived from biomechanicsProtocols:
 *   1. Preparação — preparationChecklist (checkboxes, persisted in assessmentStore)
 *   2. Ângulos de captura — captureAngles (checklist)
 *   3. Passos de execução — executionSteps (numbered steps)
 *
 * Also renders scientific references for the protocol with DOI links.
 *
 * Checkbox state is stored in assessmentStore via queueChange so it is
 * auto-saved and survives page reloads via localDraft.
 */

import * as React from "react";
import { useCallback, useMemo } from "react";
import { ExternalLink } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { biomechanicsProtocols, type BiomechanicsEvidenceMode } from "@/data/biomechanicsEvidence";
import { useAssessmentStore } from "../stores/assessmentStore";
import type { BiomechanicsModule } from "../lib/types";

// ─── Module → evidence mode mapping ──────────────────────────────────────────

const MODULE_TO_EVIDENCE: Record<BiomechanicsModule, BiomechanicsEvidenceMode> = {
  gait: "gait",
  jump: "jump",
  posture: "posture",
  functional: "functional",
};

// ─── Checklist key helpers ────────────────────────────────────────────────────

/**
 * Reads checklist state from the assessmentStore's persisted localDraft / analysisData.
 * Stored under analysisData.checklist as Record<string, boolean>.
 */
function makeChecklistKey(section: string, index: number): string {
  return `${section}_${index}`;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ProtocolPanelProps {
  activeModule: BiomechanicsModule;
  /** Whether the assessment is signed (disables all inputs). */
  disabled?: boolean;
  className?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ProtocolPanel({
  activeModule,
  disabled = false,
  className,
}: ProtocolPanelProps) {
  const evidenceMode = MODULE_TO_EVIDENCE[activeModule];
  const protocol = biomechanicsProtocols[evidenceMode];

  const queueChange = useAssessmentStore((s) => s.queueChange);
  const pendingChanges = useAssessmentStore((s) => s.pendingChanges);
  const localDraft = useAssessmentStore((s) => s.localDraft);

  // Checklist state: merge localDraft > pendingChanges as the source of truth
  const checklistState = useMemo<Record<string, boolean>>(() => {
    const fromPending =
      (pendingChanges?.analysisData?.["checklist"] as Record<string, boolean>) ?? {};
    const fromDraft =
      (localDraft?.analysisData?.["checklist"] as Record<string, boolean>) ?? {};
    return { ...fromDraft, ...fromPending };
  }, [pendingChanges, localDraft]);

  const handleCheck = useCallback(
    (key: string, checked: boolean) => {
      const current =
        (pendingChanges?.analysisData?.["checklist"] as Record<string, boolean>) ?? {};
      queueChange({
        analysisData: {
          ...pendingChanges?.analysisData,
          checklist: { ...current, [key]: checked },
        },
      });
    },
    [pendingChanges, queueChange],
  );

  if (!protocol) return null;

  const completedPrep = protocol.preparationChecklist.filter(
    (_, i) => checklistState[makeChecklistKey("prep", i)],
  ).length;
  const completedCapture = protocol.captureAngles.filter(
    (_, i) => checklistState[makeChecklistKey("capture", i)],
  ).length;

  return (
    <aside
      className={cn("flex flex-col gap-4", className)}
      aria-label={`Protocolo: ${protocol.title}`}
    >
      {/* Protocol header */}
      <div>
        <h2 className="text-sm font-semibold">{protocol.title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{protocol.subtitle}</p>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          {protocol.description}
        </p>
      </div>

      <Separator />

      {/* Accordion sections */}
      <Accordion type="multiple" defaultValue={["preparation"]} className="space-y-1">
        {/* 1. Preparation checklist */}
        <AccordionItem value="preparation" className="border rounded-md px-3">
          <AccordionTrigger className="text-sm font-medium py-3">
            <span className="flex items-center gap-2">
              Preparação
              <span
                className={cn(
                  "text-xs font-normal rounded-full px-1.5 py-0.5 border",
                  completedPrep === protocol.preparationChecklist.length
                    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {completedPrep}/{protocol.preparationChecklist.length}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="flex flex-col gap-2.5 pb-1" role="list">
              {protocol.preparationChecklist.map((item, i) => {
                const key = makeChecklistKey("prep", i);
                const id = `prep-check-${i}`;
                return (
                  <li key={key} className="flex items-start gap-2">
                    <Checkbox
                      id={id}
                      checked={!!checklistState[key]}
                      onCheckedChange={(v) => handleCheck(key, !!v)}
                      disabled={disabled}
                      className="mt-0.5 shrink-0"
                    />
                    <Label
                      htmlFor={id}
                      className={cn(
                        "text-xs leading-relaxed cursor-pointer",
                        checklistState[key] && "line-through text-muted-foreground",
                        disabled && "cursor-default",
                      )}
                    >
                      {item}
                    </Label>
                  </li>
                );
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>

        {/* 2. Capture angles */}
        <AccordionItem value="angles" className="border rounded-md px-3">
          <AccordionTrigger className="text-sm font-medium py-3">
            <span className="flex items-center gap-2">
              Ângulos de captura
              <span
                className={cn(
                  "text-xs font-normal rounded-full px-1.5 py-0.5 border",
                  completedCapture === protocol.captureAngles.length
                    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {completedCapture}/{protocol.captureAngles.length}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="flex flex-col gap-2.5 pb-1" role="list">
              {protocol.captureAngles.map((item, i) => {
                const key = makeChecklistKey("capture", i);
                const id = `capture-check-${i}`;
                return (
                  <li key={key} className="flex items-start gap-2">
                    <Checkbox
                      id={id}
                      checked={!!checklistState[key]}
                      onCheckedChange={(v) => handleCheck(key, !!v)}
                      disabled={disabled}
                      className="mt-0.5 shrink-0"
                    />
                    <Label
                      htmlFor={id}
                      className={cn(
                        "text-xs leading-relaxed cursor-pointer",
                        checklistState[key] && "line-through text-muted-foreground",
                        disabled && "cursor-default",
                      )}
                    >
                      {item}
                    </Label>
                  </li>
                );
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>

        {/* 3. Execution steps */}
        <AccordionItem value="steps" className="border rounded-md px-3">
          <AccordionTrigger className="text-sm font-medium py-3">
            Passos de execução
          </AccordionTrigger>
          <AccordionContent>
            <ol className="flex flex-col gap-2 pb-1" role="list">
              {protocol.executionSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold mt-0.5"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <p className="text-xs leading-relaxed text-muted-foreground">{step}</p>
                </li>
              ))}
            </ol>
          </AccordionContent>
        </AccordionItem>

        {/* 4. Scientific references */}
        {protocol.articles.length > 0 && (
          <AccordionItem value="references" className="border rounded-md px-3">
            <AccordionTrigger className="text-sm font-medium py-3">
              Referências científicas
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                ({protocol.articles.length})
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <ul className="flex flex-col gap-3 pb-1" role="list">
                {protocol.articles.map((article) => (
                  <li
                    key={article.id}
                    className="flex flex-col gap-0.5 rounded-md border bg-muted/30 p-2.5"
                  >
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-primary hover:underline inline-flex items-start gap-1 leading-tight"
                      aria-label={`Abrir artigo: ${article.title}`}
                    >
                      <span className="flex-1">{article.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 mt-0.5" aria-hidden />
                    </a>
                    <p className="text-[10px] text-muted-foreground">
                      {article.authors} — {article.journal}, {article.year}
                      {article.doi && (
                        <>
                          {" · "}
                          <a
                            href={`https://doi.org/${article.doi}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline"
                            aria-label={`DOI: ${article.doi}`}
                          >
                            DOI: {article.doi}
                          </a>
                        </>
                      )}
                    </p>
                    <p className="text-[10px] text-muted-foreground italic mt-0.5">
                      {article.clinicalTakeaway}
                    </p>
                  </li>
                ))}
              </ul>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>

      {/* Key points */}
      {protocol.keyPoints.length > 0 && (
        <div className="rounded-md border bg-primary/5 p-3">
          <p className="text-xs font-semibold text-primary mb-1.5">Pontos-chave</p>
          <ul className="space-y-1" role="list">
            {protocol.keyPoints.map((point, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <span className="mt-1.5 h-1 w-1 rounded-full bg-primary shrink-0" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
