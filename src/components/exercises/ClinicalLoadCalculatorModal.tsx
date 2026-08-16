import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Calculator,
  Copy,
  Check,
  Zap,
  ShieldCheck,
  Dumbbell,
  Activity,
  Info,
} from "lucide-react";
import { toast } from "sonner";

interface ClinicalLoadCalculatorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialWeight?: number;
  initialReps?: number;
  exerciseName?: string;
}

export const ClinicalLoadCalculatorModal: React.FC<ClinicalLoadCalculatorModalProps> = ({
  open,
  onOpenChange,
  initialWeight = 20,
  initialReps = 8,
  exerciseName,
}) => {
  const [weight, setWeight] = useState<number>(initialWeight);
  const [reps, setReps] = useState<number>(initialReps);
  const [rpe, setRpe] = useState<number>(8); // Borg CR10 (default 8 = 2 reps in reserve)
  const [copied, setCopied] = useState<boolean>(false);

  // Cálculos de 1RM
  const calculated1RM = useMemo(() => {
    if (weight <= 0 || reps <= 0) return { brzycki: 0, epley: 0, average: 0 };

    // Brzycki: 1RM = Weight / (1.0278 - (0.0278 * Reps))
    const brzycki = reps < 30 ? weight / (1.0278 - 0.0278 * reps) : weight;

    // Epley: 1RM = Weight * (1 + 0.0333 * Reps)
    const epley = weight * (1 + 0.0333 * reps);

    const avg = Math.round(((brzycki + epley) / 2) * 10) / 10;
    return {
      brzycki: Math.round(brzycki * 10) / 10,
      epley: Math.round(epley * 10) / 10,
      average: avg,
    };
  }, [weight, reps]);

  // Zonas de Dosagem Clínica em Fisioterapia
  const clinicalZones = useMemo(() => {
    const rm = calculated1RM.average;
    return [
      {
        category: "Isometria Analgésica / Tendinopatia",
        percentage: "65–75%",
        load: `${Math.round(rm * 0.65)} – ${Math.round(rm * 0.75)} kg`,
        protocol: "5 séries × 45 seg sustentado (descanso 2 min)",
        indication: "Alívio de dor e inibição cortical em tendinopatias reativas (Ebaugh / Rio et al.)",
        badgeColor: "bg-amber-500/10 text-amber-600 border-amber-500/30",
      },
      {
        category: "Heavy Slow Resistance (HSR)",
        percentage: "75–85%",
        load: `${Math.round(rm * 0.75)} – ${Math.round(rm * 0.85)} kg`,
        protocol: "3 a 4 séries × 6 a 8 reps (3s excêntrico + 3s concêntrico)",
        indication: "Remodelamento da matriz de colágeno e ganho de rigidez tendínea (Kongsgaard et al.)",
        badgeColor: "bg-blue-500/10 text-blue-600 border-blue-500/30",
      },
      {
        category: "Hipertrofia & Força Geral",
        percentage: "65–80%",
        load: `${Math.round(rm * 0.65)} – ${Math.round(rm * 0.8)} kg`,
        protocol: "3 séries × 8 a 12 reps (RIR 1-2)",
        indication: "Reconstrução de volume muscular e simetria pós-lesão",
        badgeColor: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30",
      },
      {
        category: "Resistência & Controle Motor",
        percentage: "40–55%",
        load: `${Math.round(rm * 0.4)} – ${Math.round(rm * 0.55)} kg`,
        protocol: "3 séries × 15 a 20 reps",
        indication: "Fase inicial, pós-operatório precoce e recrutamento postural",
        badgeColor: "bg-slate-500/10 text-slate-600 border-slate-500/30",
      },
    ];
  }, [calculated1RM.average]);

  const handleCopySummary = () => {
    const text = `📊 Parâmetros de Carga & 1RM (${exerciseName || "Exercício"}):
- Teste Base: ${weight}kg para ${reps} reps (RPE ${rpe})
- 1RM Estimado: ~${calculated1RM.average}kg (Brzycki: ${calculated1RM.brzycki}kg | Epley: ${calculated1RM.epley}kg)
- Zonas de Dosagem:
  • HSR (75-85%): ${Math.round(calculated1RM.average * 0.75)}-${Math.round(calculated1RM.average * 0.85)}kg (6-8 reps lentas)
  • Isometria (65-75%): ${Math.round(calculated1RM.average * 0.65)}-${Math.round(calculated1RM.average * 0.75)}kg (45s)
  • Resistência (40-55%): ${Math.round(calculated1RM.average * 0.4)}-${Math.round(calculated1RM.average * 0.55)}kg (15-20 reps)`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Parâmetros de dosagem copiados para a área de transferência!");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-card border-border/80 text-foreground p-6 rounded-2xl shadow-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand-blue/10 flex items-center justify-center text-brand-blue">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                Calculadora Clínica de Carga & 1RM
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Estimativa científica de 1RM e zonas terapêuticas baseadas em evidências.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          {/* Inputs */}
          <div className="space-y-3 bg-muted/40 p-4 rounded-xl border border-border/60">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Carga Testada (kg)</Label>
              <Input
                type="number"
                min={1}
                max={500}
                value={weight || ""}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="h-9 bg-card text-sm font-bold"
                placeholder="Ex: 30"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Repetições Executadas</Label>
              <Input
                type="number"
                min={1}
                max={30}
                value={reps || ""}
                onChange={(e) => setReps(Number(e.target.value))}
                className="h-9 bg-card text-sm font-bold"
                placeholder="Ex: 8"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Esforço Percebido (RPE)</Label>
                <span className="text-[11px] font-bold text-brand-blue">{rpe}/10</span>
              </div>
              <input
                type="range"
                min={5}
                max={10}
                step={0.5}
                value={rpe}
                onChange={(e) => setRpe(Number(e.target.value))}
                className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-brand-blue"
              />
              <p className="text-[10px] text-muted-foreground">
                {rpe >= 9.5 ? "Esforço Máximo (0 RIR)" : rpe >= 8 ? "Submáximo (2 RIR)" : "Moderado (3+ RIR)"}
              </p>
            </div>
          </div>

          {/* Resultado 1RM */}
          <div className="md:col-span-2 flex flex-col justify-between bg-card p-4 rounded-xl border border-border/80">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                1RM Estimado Médio
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-black text-brand-blue tracking-tight">
                  {calculated1RM.average} <span className="text-sm font-bold text-muted-foreground">kg</span>
                </span>
                <Badge variant="outline" className="text-[10px] border-border/60">
                  Brzycki: {calculated1RM.brzycki}kg • Epley: {calculated1RM.epley}kg
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                Com base em {reps} repetições com {weight}kg a RPE {rpe}, a capacidade de força máxima estimada orienta as zonas seguras de sobrecarga abaixo.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopySummary}
              className="mt-3 w-full gap-1.5 text-xs font-semibold border-border/80 hover:bg-muted"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiado para o Prontuário!" : "Copiar Parâmetros de Dosagem"}
            </Button>
          </div>
        </div>

        {/* Tabela de Zonas Terapêuticas */}
        <div className="space-y-2 mt-1">
          <span className="text-xs font-bold text-foreground">Zonas de Prescrição Fisioterapêutica:</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {clinicalZones.map((zone, idx) => (
              <Card key={idx} className="bg-card border-border/70 p-3 rounded-xl shadow-none">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-foreground truncate">{zone.category}</span>
                  <Badge variant="outline" className={`text-[10px] font-bold px-1.5 py-0 ${zone.badgeColor}`}>
                    {zone.percentage}
                  </Badge>
                </div>
                <div className="text-sm font-black text-brand-blue">{zone.load}</div>
                <div className="text-[11px] font-medium text-foreground/90 mt-1">{zone.protocol}</div>
                <div className="text-[10px] text-muted-foreground mt-1 line-clamp-2">{zone.indication}</div>
              </Card>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
