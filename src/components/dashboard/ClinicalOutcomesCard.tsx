import React, { useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Award,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Goal,
  Hash,
  HeartPulse,
  Minus,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { PromCalculatorModal } from "./dialogs/PromCalculatorModal";

interface PromScore {
  name: string;
  fullName: string;
  currentScore: number;
  maxScore: number;
  previousScore: number;
  unit: string;
  lowerIsBetter?: boolean;
  benchmark: string;
  patients: number;
}

const PROM_SCORES: PromScore[] = [
  {
    name: "EVA (Dor)",
    fullName: "Escala Visual Analógica de Dor",
    currentScore: 3.2,
    maxScore: 10,
    previousScore: 5.8,
    unit: "/10",
    lowerIsBetter: true,
    benchmark: "MDC = 2 pontos",
    patients: 47,
  },
  {
    name: "LEFS",
    fullName: "Lower Extremity Functional Scale",
    currentScore: 62,
    maxScore: 80,
    previousScore: 41,
    unit: "/80",
    benchmark: "MDC = 9 pts; >71 = sem limitações",
    patients: 23,
  },
  {
    name: "DASH",
    fullName: "Disabilities Arm/Shoulder/Hand",
    currentScore: 18.5,
    maxScore: 100,
    previousScore: 42.3,
    unit: "/100",
    lowerIsBetter: true,
    benchmark: "MCID = 10.8 pts; <15 = normal",
    patients: 15,
  },
  {
    name: "ODI",
    fullName: "Oswestry Disability Index (Lombar)",
    currentScore: 22,
    maxScore: 100,
    previousScore: 48,
    unit: "%",
    lowerIsBetter: true,
    benchmark: "0-20% = mínima; >60% = severa",
    patients: 31,
  },
];

const TREATMENT_OUTCOMES = [
  { label: "Alta Terapêutica", value: 68, color: "bg-emerald-500", textColor: "text-emerald-700 dark:text-emerald-300" },
  { label: "Em Tratamento", value: 18, color: "bg-primary", textColor: "text-primary" },
  { label: "Auto-alta / Abandono", value: 14, color: "bg-amber-500", textColor: "text-amber-700 dark:text-amber-300" },
];

export function ClinicalOutcomesCard() {
  const [promModalOpen, setPromModalOpen] = useState(false);
  const [selectedProm, setSelectedProm] = useState("LEFS");

  const avgVisitsPerEpisode = 7.8;
  const benchmarkVisits = 7.4;
  const completionRate = 68;
  const goalAttainment = 72;

  const handleOpenPromCalculator = (qId: string) => {
    setSelectedProm(qId);
    setPromModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Prom Calculator Modal */}
      <PromCalculatorModal
        open={promModalOpen}
        onOpenChange={setPromModalOpen}
        defaultQuestionnaire={selectedProm}
      />

      {/* PROM Scores Grid */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Desfechos Clínicos — PROMs (Medidas de Resultado do Paciente)
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Escalas validadas internacionalmente para mensurar eficácia terapêutica real
              </p>
            </div>
          </div>
          <Button
            onClick={() => handleOpenPromCalculator("LEFS")}
            className="h-9 px-3.5 rounded-xl font-bold text-xs bg-teal-600 hover:bg-teal-700 text-white gap-2 shadow-sm shrink-0"
          >
            <Calculator className="h-4 w-4" />
            Simular / Calcular Escore PROM (MCP)
          </Button>
        </CardHeader>

        <CardContent className="p-0 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PROM_SCORES.map((prom) => {
              const improvement = prom.lowerIsBetter
                ? prom.previousScore - prom.currentScore
                : prom.currentScore - prom.previousScore;
              const improvementPct = Math.round(
                (Math.abs(improvement) / prom.previousScore) * 100
              );
              const isImproved = improvement > 0;
              const progressPct = prom.lowerIsBetter
                ? ((prom.maxScore - prom.currentScore) / prom.maxScore) * 100
                : (prom.currentScore / prom.maxScore) * 100;

              const qKey = prom.name.startsWith("EVA") ? "EVA" : prom.name;

              return (
                <div
                  key={prom.name}
                  onClick={() => handleOpenPromCalculator(qKey)}
                  className={cn(
                    "p-4 rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-md hover:scale-[1.01] active:scale-[0.99]",
                    isImproved
                      ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40"
                      : "bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/40"
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {prom.name}
                    </span>
                    <Badge className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-lg",
                      isImproved
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    )}>
                      {isImproved ? <TrendingUp className="h-3 w-3 mr-1 inline" /> : <TrendingDown className="h-3 w-3 mr-1 inline" />}
                      {isImproved ? "+" : "-"}{improvementPct}%
                    </Badge>
                  </div>

                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {prom.currentScore}
                    <span className="text-sm font-medium text-slate-400 ml-1">{prom.unit}</span>
                  </p>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    Início: {prom.previousScore}{prom.unit} → Atual: {prom.currentScore}{prom.unit}
                  </p>

                  <Progress value={progressPct} className="h-1.5 mt-2" />

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[9px] text-slate-400">{prom.benchmark}</span>
                    <span className="text-[9px] font-bold text-slate-500">{prom.patients} pac.</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Treatment Completion + Visits per Episode */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Taxa de Conclusão */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Conclusão de Tratamento
            </span>
          </div>

          <div className="space-y-3">
            {TREATMENT_OUTCOMES.map((outcome) => (
              <div key={outcome.label}>
                <div className="flex items-center justify-between mb-1">
                  <span className={cn("text-xs font-bold", outcome.textColor)}>
                    {outcome.label}
                  </span>
                  <span className="text-sm font-black text-slate-900 dark:text-white">
                    {outcome.value}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={cn("h-full rounded-full", outcome.color)}
                    style={{ width: `${outcome.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-slate-400 mt-3">
            Benchmark: 68-72% alta terapêutica = excelente
          </p>
        </Card>

        {/* Visitas por Episódio */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Hash className="h-4 w-4" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Visitas por Episódio
            </span>
          </div>

          <p className="text-4xl font-black text-slate-900 dark:text-white mb-1">
            {avgVisitsPerEpisode}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            sessões por caso tratado
          </p>

          <div className="mt-4 p-3 rounded-xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/40">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                Benchmark Industrial
              </span>
              <span className="text-sm font-black text-sky-700 dark:text-sky-300">
                {benchmarkVisits}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2">
              <div className="text-center">
                <span className="text-[9px] text-slate-500 block">Ortopedia</span>
                <span className="text-xs font-black text-slate-700 dark:text-slate-200">~8</span>
              </div>
              <div className="text-center">
                <span className="text-[9px] text-slate-500 block">Neurologia</span>
                <span className="text-xs font-black text-slate-700 dark:text-slate-200">~11</span>
              </div>
              <div className="text-center">
                <span className="text-[9px] text-slate-500 block">Pilates</span>
                <span className="text-xs font-black text-slate-700 dark:text-slate-200">~12</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Goal Attainment */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <Target className="h-4 w-4" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Atingimento de Metas (GAS)
            </span>
          </div>

          <p className="text-4xl font-black text-slate-900 dark:text-white mb-1">
            {goalAttainment}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            dos pacientes atingiram a meta terapêutica
          </p>

          <div className="space-y-2">
            {[
              { label: "Meta superada (+2/+1)", value: 28, color: "bg-emerald-500" },
              { label: "Meta atingida (0)", value: 44, color: "bg-primary" },
              { label: "Parcial (-1)", value: 18, color: "bg-amber-500" },
              { label: "Não atingida (-2)", value: 10, color: "bg-red-400" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div className={cn("h-2.5 w-2.5 rounded-full shrink-0", item.color)} />
                <span className="text-[10px] text-slate-600 dark:text-slate-300 flex-1">
                  {item.label}
                </span>
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {item.value}%
                </span>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-slate-400 mt-3">
            GAS (Goal Attainment Scaling) — Escala -2 a +2
          </p>
        </Card>
      </div>
    </div>
  );
}
