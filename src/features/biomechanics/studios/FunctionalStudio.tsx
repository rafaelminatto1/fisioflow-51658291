/**
 * FunctionalStudio — Functional movement analysis module
 *
 * Provides:
 *  - Protocol selector (CMJ, Hop Test, SL Squat, Y-Balance)
 *  - Contextual checklist of clinical checkpoints per protocol
 *  - Clinical observations textarea (free-form)
 *  - Trajectory tool activation button
 */

import * as React from "react";
import { useState, useCallback } from "react";
import { ClipboardList, Route, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCanvasStore } from "../stores/canvasStore";
import { useAssessmentStore } from "../stores/assessmentStore";
import { cn } from "@/lib/utils";

// ─── Protocol definitions ─────────────────────────────────────────────────────

interface Protocol {
  id: string;
  label: string;
  category: string;
  checkpoints: string[];
}

const PROTOCOLS: Protocol[] = [
  {
    id: "cmj",
    label: "CMJ — Countermovement Jump",
    category: "Força / potência",
    checkpoints: [
      "Posição inicial: pés na largura dos ombros",
      "Braços livres (ou fixos no quadril se protocolado)",
      "Profundidade do agachamento ≥ 90°",
      "Simetria do centro de massa na decolagem",
      "Aterrissagem suave com absorção excêntrica",
      "Assimetria esquerda/direita < 15%",
    ],
  },
  {
    id: "hop-test",
    label: "Hop Test — Single-Leg Hop for Distance",
    category: "Retorno ao esporte",
    checkpoints: [
      "Apoio unipodal estável na saída",
      "Impulsão horizontal máxima",
      "Aterrissagem unipodal com equilíbrio ≥ 2 s",
      "Tronco ereto durante toda a execução",
      "Índice de simetria (membro lesionado / saudável) ≥ 90%",
      "Sem apoio do membro contralateral na aterrissagem",
    ],
  },
  {
    id: "sl-squat",
    label: "SL Squat — Agachamento Unipodal",
    category: "Controle neuromuscular",
    checkpoints: [
      "Avaliar valgismo dinâmico do joelho",
      "Deslocamento do tronco lateral < 10°",
      "Altura de descida padronizada (cadeira / fita no chão)",
      "Pelve nivelada durante todo o movimento",
      "Retroversão pélvica ausente na descida",
      "Controle excêntrico na descida (3–4 s)",
    ],
  },
  {
    id: "y-balance",
    label: "Y-Balance Test",
    category: "Equilíbrio dinâmico",
    checkpoints: [
      "Apoio unipodal no centro da plataforma",
      "Alcance anterior sem perda de equilíbrio",
      "Alcance posteromedial: calcanhar não levanta",
      "Alcance posterolateral: pelve controlada",
      "Diferença bilateral < 4 cm no alcance anterior",
      "Diferença bilateral < 6 cm nos alcances posteriores",
    ],
  },
];

// ─── Props ────────────────────────────────────────────────────────────────────

export interface FunctionalStudioProps {
  fps: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FunctionalStudio({ fps: _fps }: FunctionalStudioProps) {
  const setActiveTool = useCanvasStore((s) => s.setActiveTool);
  const activeTool = useCanvasStore((s) => s.activeTool);
  const queueChange = useAssessmentStore((s) => s.queueChange);

  const [selectedProtocolId, setSelectedProtocolId] = useState<string>("cmj");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [observations, setObservations] = useState<string>("");

  const selectedProtocol = PROTOCOLS.find((p) => p.id === selectedProtocolId);

  const toggleCheckpoint = useCallback(
    (key: string) => {
      setChecked((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        // Persist checklist state as pending change
        queueChange({
          analysisData: {
            protocol: {
              id: selectedProtocolId,
              checklist: next,
            },
          },
        });
        return next;
      });
    },
    [selectedProtocolId, queueChange],
  );

  const handleProtocolChange = useCallback((id: string) => {
    setSelectedProtocolId(id);
    setChecked({}); // reset checklist on protocol switch
  }, []);

  const handleObservationsBlur = useCallback(() => {
    queueChange({ observations });
  }, [observations, queueChange]);

  const checkedCount = Object.values(checked).filter(Boolean).length;
  const totalCount = selectedProtocol?.checkpoints.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <ClipboardList className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">Análise Funcional</h3>
      </div>

      {/* Protocol selector */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="functional-protocol" className="text-xs">
          Protocolo
        </Label>
        <Select value={selectedProtocolId} onValueChange={handleProtocolChange}>
          <SelectTrigger id="functional-protocol" className="h-8 text-sm">
            <SelectValue placeholder="Selecionar protocolo…" />
          </SelectTrigger>
          <SelectContent>
            {PROTOCOLS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                <div className="flex flex-col">
                  <span className="font-medium">{p.label}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {p.category}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Trajectory tool */}
      <Button
        variant={activeTool === "trajectory" ? "default" : "outline"}
        size="sm"
        className="w-full text-xs gap-1.5"
        onClick={() =>
          setActiveTool(activeTool === "trajectory" ? "select" : "trajectory")
        }
      >
        <Route className="h-3.5 w-3.5" />
        {activeTool === "trajectory" ? "Trajetória ativa" : "Ativar trajetória"}
      </Button>

      <Separator />

      {/* Checklist */}
      {selectedProtocol && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Checkpoints de avaliação
            </Label>
            <span
              className={cn(
                "text-[11px] font-medium",
                checkedCount === totalCount
                  ? "text-emerald-600"
                  : "text-muted-foreground",
              )}
            >
              {checkedCount}/{totalCount}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {selectedProtocol.checkpoints.map((checkpoint, idx) => {
              const key = `${selectedProtocolId}-${idx}`;
              const isChecked = !!checked[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleCheckpoint(key)}
                  className={cn(
                    "flex items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    isChecked
                      ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "hover:bg-muted text-foreground",
                  )}
                  aria-pressed={isChecked}
                >
                  {isChecked ? (
                    <CheckSquare className="h-3.5 w-3.5 mt-px shrink-0 text-emerald-600" />
                  ) : (
                    <Square className="h-3.5 w-3.5 mt-px shrink-0 text-muted-foreground" />
                  )}
                  <span className={cn(isChecked && "line-through opacity-70")}>
                    {checkpoint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Separator />

      {/* Clinical observations */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="functional-obs" className="text-xs">
          Observações clínicas
        </Label>
        <Textarea
          id="functional-obs"
          placeholder="Descreva compensações, assimetrias, dor referida ou outros achados clínicos observados durante a avaliação…"
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          onBlur={handleObservationsBlur}
          rows={5}
          className="text-sm resize-none"
          maxLength={5000}
        />
        <p className="text-[11px] text-muted-foreground text-right">
          {observations.length}/5000
        </p>
      </div>
    </div>
  );
}
