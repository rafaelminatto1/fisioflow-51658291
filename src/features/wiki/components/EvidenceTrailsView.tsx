/**
 * EvidenceTrailsView - Visualização Interativa de Trilhas Clínicas Baseadas em Evidências
 * Jornadas estruturadas de reabilitação por fases, critérios de progressão e protocolos vinculados.
 */

import React from "react";
import {
  Library,
  GitBranch,
  FileText,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Activity,
  Layers,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { WikiPage } from "@/types/wiki";
import { getEvidenceTree, type EvidenceTrailNode } from "@/features/wiki/utils/evidenceTrails";

interface EvidenceTrailsViewProps {
  pages: WikiPage[];
  onPageSelect: (page: WikiPage) => void;
}

const TRAIL_METADATA: Record<
  string,
  {
    iconLabel: string;
    phases: string[];
    criteria: string;
    accentColor: string;
  }
> = {
  "trilha-lca-retorno-esporte": {
    iconLabel: "Joelho • Esporte",
    phases: ["Fase 1: Controle de Edema & Extensão", "Fase 2: Fortalecimento em Cadeia Fechada", "Fase 3: Pliometria & Corrida", "Fase 4: Retorno ao Esporte (RTS)"],
    criteria: "Y-Balance < 4cm de assimetria, LSI > 90% em Single Hop Test, Força Quadríceps > 90% membro contralateral.",
    accentColor: "text-blue-600 border-blue-200 bg-blue-50",
  },
  "trilha-artroplastia-joelho-quadril": {
    iconLabel: "Joelho & Quadril • Pós-Op",
    phases: ["Fase 1: Marcha Precoce & ADM", "Fase 2: Ganho de Força Funcional", "Fase 3: Treino de Equilíbrio & Escadas", "Fase 4: Autonomia Completa nas AVDs"],
    criteria: "Extensão total (0°), Flexão > 110°, Marcha independente sem dispositivo auxiliar, TUG < 12 segundos.",
    accentColor: "text-emerald-600 border-emerald-200 bg-emerald-50",
  },
  "trilha-ombro-ortopedico-pos-operatorio": {
    iconLabel: "Ombro • Manguito Rotador",
    phases: ["Fase 1: Proteção do Reparo & Pendular", "Fase 2: ADM Ativo-Assistida", "Fase 3: Fortalecimento de Escapulotorácicos", "Fase 4: Movimentos Acima da Cabeça"],
    criteria: "Elevação anterior > 150° sem dor compensatória, Rotação externa simétrica, Teste de Jobe indolor.",
    accentColor: "text-sky-600 border-sky-200 bg-sky-50",
  },
  "trilha-tornozelo-aquiles-instabilidade": {
    iconLabel: "Tornozelo & Aquiles",
    phases: ["Fase 1: Manejo de Carga & Isometria", "Fase 2: Carga Excêntrica Pesada (HSR)", "Fase 3: Treino Neuromuscular & Salto", "Fase 4: Agilidade & Mudança de Direção"],
    criteria: "Heel-Raise Test > 25 repetições simétricas, SEBT > 95%, Ausência de apreensão em aterrissagem unilateral.",
    accentColor: "text-amber-600 border-amber-200 bg-amber-50",
  },
};

export function EvidenceTrailsView({ pages, onPageSelect }: EvidenceTrailsViewProps) {
  const evidenceTree = getEvidenceTree(pages);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
              <GitBranch className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] font-bold uppercase tracking-wider">
                  Jornadas Clínicas Estruturadas
                </Badge>
                <Badge variant="secondary" className="text-[10px] font-semibold">
                  Faseamento & Critérios de Alta
                </Badge>
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 font-display">
                Trilhas de Tratamento Baseadas em Evidências
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Diretrizes clínicas sequenciais que orientam a progressão do paciente desde a fase aguda até a alta funcional.
              </p>
            </div>
          </div>

          {evidenceTree.root && (
            <Button
              onClick={() => onPageSelect(evidenceTree.root!)}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white shadow-sm shrink-0"
            >
              <Library className="mr-2 h-4 w-4" /> Visão Geral das Trilhas
            </Button>
          )}
        </div>
      </div>

      {/* Grid de Trilhas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {evidenceTree.trails.map(({ trail, protocols }: EvidenceTrailNode) => {
          const meta = TRAIL_METADATA[trail.slug] || {
            iconLabel: "Trilha Clínica",
            phases: ["Fase 1: Inicial", "Fase 2: Intermediária", "Fase 3: Avançada", "Fase 4: Alta"],
            criteria: "Critérios clínicos objetivos de força e amplitude articular.",
            accentColor: "text-blue-600 border-blue-200 bg-blue-50",
          };

          return (
            <Card
              key={trail.id}
              className="border-slate-200 bg-white hover:border-blue-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <CardHeader className="p-5 pb-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className={`text-[10px] font-bold uppercase tracking-wider ${meta.accentColor}`}>
                    {meta.iconLabel}
                  </Badge>
                  <Badge variant="secondary" className="text-xs font-semibold">
                    {protocols.length} {protocols.length === 1 ? "protocolo vinculado" : "protocolos vinculados"}
                  </Badge>
                </div>

                <CardTitle className="text-lg font-bold text-slate-900 leading-snug font-display">
                  {trail.title}
                </CardTitle>

                <CardDescription className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                  {(trail.content || "").replace(/[#*`>-]/g, "").slice(0, 160)}...
                </CardDescription>
              </CardHeader>

              <CardContent className="p-5 pt-0 space-y-4">
                {/* Linha do Tempo / Fases */}
                <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    <Activity className="h-3.5 w-3.5 text-blue-600" /> Fases da Reabilitação
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                    {meta.phases.map((phase, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 truncate">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-black text-blue-700">
                          {idx + 1}
                        </span>
                        <span className="truncate">{phase}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Critérios de Progressão */}
                <div className="text-xs text-slate-700 bg-emerald-50/60 border border-emerald-100 rounded-xl p-3 space-y-1">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" /> Critérios de Transição & Alta:
                  </span>
                  <p className="text-emerald-800 leading-relaxed text-[11px]">
                    {meta.criteria}
                  </p>
                </div>

                {/* Protocolos Vinculados */}
                {protocols.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Protocolos Práticos:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {protocols.map((protocol) => (
                        <Button
                          key={protocol.id}
                          variant="outline"
                          size="sm"
                          onClick={() => onPageSelect(protocol)}
                          className="h-8 text-xs font-semibold rounded-lg border-slate-200 text-slate-800 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 justify-start"
                        >
                          <FileText className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
                          <span className="truncate max-w-[200px]">{protocol.title}</span>
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ação Primária */}
                <div className="pt-2 border-t border-slate-100 flex justify-end">
                  <Button
                    onClick={() => onPageSelect(trail)}
                    className="w-full sm:w-auto rounded-xl bg-slate-900 hover:bg-slate-800 font-bold text-white text-xs"
                  >
                    Acessar Trilha Completa <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
