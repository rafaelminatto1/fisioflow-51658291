import React from "react";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Filter,
  MessageSquare,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const FUNNEL_STEPS = [
  {
    step: 1,
    name: "Contatos / Leads Recebidos",
    source: "WhatsApp & Indicações",
    count: 85,
    conversion: "100%",
    color: "bg-sky-500",
    barColor: "bg-sky-500",
  },
  {
    step: 2,
    name: "Avaliações Iniciais Agendadas",
    source: "Triagem Concluída",
    count: 52,
    conversion: "61.2%",
    dropOff: "-38.8%",
    color: "bg-blue-600",
    barColor: "bg-blue-600",
  },
  {
    step: 3,
    name: "Avaliações Realizadas (Presença)",
    source: "Comparecimento em Sala",
    count: 48,
    conversion: "92.3%",
    dropOff: "-7.7%",
    color: "bg-indigo-600",
    barColor: "bg-indigo-600",
  },
  {
    step: 4,
    name: "Planos de Tratamento Fechados",
    source: "Conversão em Pacote / Mensal",
    count: 36,
    conversion: "75.0%",
    dropOff: "-25.0%",
    color: "bg-emerald-600",
    barColor: "bg-emerald-600",
  },
  {
    step: 5,
    name: "Fidelização (> 8 sessões)",
    source: "Adesão ao Plano Terapêutico",
    count: 31,
    conversion: "86.1%",
    dropOff: "-13.9%",
    color: "bg-teal-600",
    barColor: "bg-teal-600",
  },
];

export function ConversionFunnelCard() {
  const overallConversion = ((36 / 85) * 100).toFixed(1);

  return (
    <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm mb-8">
      <CardHeader className="p-0 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Filter className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Funil Comercial & Conversão de Pacientes
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Da primeira mensagem no WhatsApp à alta clínica com fidelização
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 text-xs font-black px-3 py-1 rounded-xl">
            Conversão Global: {overallConversion}% (Leads → Planos)
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-0 pt-2 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {FUNNEL_STEPS.map((step, idx) => (
            <div
              key={step.step}
              className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850/60 flex flex-col justify-between relative overflow-hidden"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Etapa 0{step.step}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    {step.conversion}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                    {step.count}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">pacientes</span>
                </div>

                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-2 line-clamp-2">
                  {step.name}
                </p>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                  {step.source}
                </p>
              </div>

              <div className="mt-4 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <Progress
                  value={(step.count / FUNNEL_STEPS[0].count) * 100}
                  className="h-1.5 bg-slate-200 dark:bg-slate-800"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Insight de Otimização do Funil */}
        <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-xs font-black text-indigo-950 dark:text-indigo-200 uppercase tracking-wider">
              Diagnóstico de Conversão
            </p>
            <p className="text-xs text-indigo-800 dark:text-indigo-300 leading-relaxed font-medium">
              O maior gargalo está na passagem de <strong>Contatos Recebidos (85)</strong> para <strong>Avaliações Agendadas (52)</strong>, onde perdemos 38.8% dos leads. Ativar mensagens automáticas de resposta rápida no WhatsApp em menos de 5 minutos pode aumentar em até 22% os agendamentos imediatos.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
