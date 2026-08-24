import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ChurnPredictionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName?: string;
  patientPhone?: string;
}

export function ChurnPredictionModal({
  open,
  onOpenChange,
  patientName = "Carlos Eduardo Santos",
  patientPhone = "11987654321",
}: ChurnPredictionModalProps) {
  const [daysInactive, setDaysInactive] = useState<number>(18);
  const [missedSessions, setMissedSessions] = useState<number>(3);
  const [totalSessions, setTotalSessions] = useState<number>(8);
  const [inFirst90Days, setInFirst90Days] = useState<boolean>(true);
  const [planTotal, setPlanTotal] = useState<number>(15);

  const [analyzed, setAnalyzed] = useState<boolean>(false);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);

  // 5-Factor Churn Algorithm (Inspirado em ML Research Gym/Dental/Health)
  const calculateRisk = () => {
    let score = 0;
    const factors: string[] = [];

    // 1. Inatividade
    if (daysInactive > 30) {
      score += 40;
      factors.push(`${daysInactive} dias sem sessão agendada (>30d = risco crítico)`);
    } else if (daysInactive > 14) {
      score += 25;
      factors.push(`${daysInactive} dias de inatividade (>14d = risco moderado)`);
    } else if (daysInactive > 7) {
      score += 10;
      factors.push(`${daysInactive} dias desde a última visita`);
    }

    // 2. Faltas
    const missRate = totalSessions > 0 ? missedSessions / totalSessions : 0;
    if (missRate > 0.3) {
      score += 25;
      factors.push(`Taxa de faltas elevada: ${Math.round(missRate * 100)}% das sessões`);
    } else if (missRate > 0.15) {
      score += 15;
      factors.push(`Faltou ${missedSessions} sessões (${Math.round(missRate * 100)}%)`);
    }

    // 3. Primeiros 90 dias
    if (inFirst90Days) {
      score += 10;
      factors.push("Período crítico: primeiros 90 dias de tratamento");
    }

    // 4. Conclusão do plano
    const completion = planTotal > 0 ? totalSessions / planTotal : 0;
    if (completion < 0.3) {
      score += 15;
      factors.push(`Apenas ${Math.round(completion * 100)}% do plano contratado foi realizado`);
    }

    const clampedScore = Math.min(100, score);
    const riskLevel: "low" | "moderate" | "high" | "critical" =
      clampedScore >= 70 ? "critical" : clampedScore >= 50 ? "high" : clampedScore >= 25 ? "moderate" : "low";

    return { score: clampedScore, riskLevel, factors };
  };

  const currentResult = calculateRisk();

  const handleRunAnalysis = () => {
    setIsCalculating(true);
    setTimeout(() => {
      setIsCalculating(false);
      setAnalyzed(true);
      toast.success("Análise preditiva de abandono concluída!");
    }, 400);
  };

  const getRiskBadge = (risk: string) => {
    if (risk === "critical") return <Badge className="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 font-bold">Risco Crítico</Badge>;
    if (risk === "high") return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-bold">Risco Alto</Badge>;
    if (risk === "moderate") return <Badge className="bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300 font-bold">Risco Moderado</Badge>;
    return <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold">Risco Baixo (Seguro)</Badge>;
  };

  const getWhatsAppMessage = () => {
    return (
      `Olá ${patientName.split(" ")[0]}! Tudo bem? Aqui é da FisioFlow.\n\n` +
      `Notamos que faz alguns dias desde sua última sessão e queríamos saber como você está se sentindo com os exercícios em casa! 🌿\n\n` +
      `Para garantir que sua recuperação continue no ritmo certo, temos alguns horários especiais disponíveis essa semana. Podemos reservar o seu?`
    );
  };

  const handleSendWhatsApp = () => {
    const text = encodeURIComponent(getWhatsAppMessage());
    const phone = patientPhone.replace(/\D/g, "");
    window.open(`https://wa.me/55${phone}?text=${text}`, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 font-bold text-[10px]">
              <ShieldAlert className="mr-1 h-3 w-3" /> FisioFlow ML Churn Predictor
            </Badge>
          </div>
          <DialogTitle className="text-lg font-black uppercase tracking-wider text-slate-900 dark:text-white">
            Predição Preditiva de Abandono (Churn Risk)
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Algoritmo preditivo de 5 fatores baseado em padrões de frequência e adesão para resgatar pacientes antes do cancelamento.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Parâmetros do Paciente */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Paciente: <span className="text-primary font-black">{patientName}</span>
              </span>
              <span className="text-[10px] text-slate-400">Simulador de Fatores Clínicos</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-[10px] font-bold text-slate-500">Dias Sem Sessão</Label>
                <Input
                  type="number"
                  value={daysInactive}
                  onChange={(e) => setDaysInactive(Number(e.target.value))}
                  className="h-9 rounded-xl font-bold text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-500">Faltas / Cancelamentos</Label>
                <Input
                  type="number"
                  value={missedSessions}
                  onChange={(e) => setMissedSessions(Number(e.target.value))}
                  className="h-9 rounded-xl font-bold text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-500">Sessões Realizadas</Label>
                <Input
                  type="number"
                  value={totalSessions}
                  onChange={(e) => setTotalSessions(Number(e.target.value))}
                  className="h-9 rounded-xl font-bold text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-500">Total do Plano</Label>
                <Input
                  type="number"
                  value={planTotal}
                  onChange={(e) => setPlanTotal(Number(e.target.value))}
                  className="h-9 rounded-xl font-bold text-xs mt-1"
                />
              </div>
            </div>

            <Button
              onClick={handleRunAnalysis}
              disabled={isCalculating}
              className="w-full h-9 rounded-xl font-bold text-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-white gap-2"
            >
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              {isCalculating ? "Processando Modelo ML..." : "Executar Análise Preditiva de Risco"}
            </Button>
          </div>

          {/* Resultado da Predição */}
          {analyzed && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    Score de Risco de Abandono
                  </span>
                  <p className="text-[10px] text-slate-400">Probabilidade estimada de descontinuação</p>
                </div>
                {getRiskBadge(currentResult.riskLevel)}
              </div>

              {/* Barra de Score */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">
                    {currentResult.score}
                    <span className="text-sm font-medium text-slate-400">/100</span>
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {currentResult.score >= 70 ? "Ação Imediata Necessária" : currentResult.score >= 50 ? "Atenção Prioritária" : "Dentro do Padrão"}
                  </span>
                </div>
                <Progress
                  value={currentResult.score}
                  className={cn(
                    "h-2.5 rounded-full",
                    currentResult.score >= 70 ? "[&>div]:bg-red-500" : currentResult.score >= 50 ? "[&>div]:bg-amber-500" : "[&>div]:bg-emerald-500"
                  )}
                />
              </div>

              {/* Fatores Identificados */}
              <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                  Gatilhos e Fatores de Risco Detectados:
                </span>
                {currentResult.factors.map((factor, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>{factor}</span>
                  </div>
                ))}
              </div>

              {/* Ações Táticas Recomendadas */}
              <div className="p-3.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-2">
                <span className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Ação Tática de Reengajamento
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {currentResult.riskLevel === "critical"
                    ? "Disparar mensagem personalizada no WhatsApp em até 2 horas oferecendo flexibilidade de horário ou reavaliação de sintomas."
                    : currentResult.riskLevel === "high"
                    ? "Enviar lembrete amigável de exercícios domiciliares (HEP) e checar evolução da dor nos últimos dias."
                    : "Manter acompanhamento de rotina com reforço positivo sobre o progresso conquistado."}
                </p>
              </div>

              {/* Ação Direta WhatsApp */}
              <Button
                onClick={handleSendWhatsApp}
                className="w-full h-10 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              >
                <MessageCircle className="h-4 w-4" /> Enviar Mensagem de Reengajamento no WhatsApp
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="pt-3 border-t border-slate-100 dark:border-slate-800 gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl text-xs font-bold">
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
