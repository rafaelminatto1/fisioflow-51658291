import React, { useState } from "react";
import {
  ArrowRight,
  Cake,
  Clock,
  Flame,
  Globe,
  HeartHandshake,
  MessageCircle,
  Percent,
  Phone,
  Repeat,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Star,
  Stethoscope,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ChurnPredictionModal } from "./dialogs/ChurnPredictionModal";

interface ReferralSource {
  name: string;
  icon: React.ReactNode;
  patients: number;
  pct: number;
  trend: "up" | "down" | "stable";
  color: string;
}

const REFERRAL_SOURCES: ReferralSource[] = [
  { name: "Médico Ortopedista", icon: <Stethoscope className="h-3.5 w-3.5" />, patients: 28, pct: 33, trend: "up", color: "bg-sky-500" },
  { name: "Google / Busca Orgânica", icon: <Search className="h-3.5 w-3.5" />, patients: 22, pct: 26, trend: "up", color: "bg-emerald-500" },
  { name: "Indicação de Paciente", icon: <Users className="h-3.5 w-3.5" />, patients: 18, pct: 21, trend: "stable", color: "bg-amber-500" },
  { name: "WhatsApp / Redes Sociais", icon: <MessageCircle className="h-3.5 w-3.5" />, patients: 9, pct: 11, trend: "up", color: "bg-teal-500" },
  { name: "Convênio / Plano de Saúde", icon: <HeartHandshake className="h-3.5 w-3.5" />, patients: 5, pct: 6, trend: "down", color: "bg-slate-400" },
  { name: "Outros", icon: <Globe className="h-3.5 w-3.5" />, patients: 3, pct: 3, trend: "stable", color: "bg-slate-300" },
];

const ENGAGEMENT_EVENTS = [
  { event: "Comparecimento a Sessões", weight: 40, score: 85 },
  { event: "Adesão ao HEP (Exercícios Casa)", weight: 25, score: 68 },
  { event: "Reagendamento Imediato", weight: 15, score: 80 },
  { event: "Responde Pesquisa NPS", weight: 10, score: 72 },
  { event: "Interage WhatsApp <24h", weight: 10, score: 91 },
];

export function PatientEngagementCard() {
  const [churnModalOpen, setChurnModalOpen] = useState(false);

  const totalEngagementScore = Math.round(
    ENGAGEMENT_EVENTS.reduce((acc, e) => acc + (e.weight * e.score) / 100, 0)
  );

  const first90DaysRetention = 78;
  const rebookingRate = 82;
  const reactivationRate = 24;
  const hepAdherence = 68;
  const whatsappResponseTime = 3.2;

  return (
    <div className="space-y-6">
      {/* Churn Prediction Modal */}
      <ChurnPredictionModal
        open={churnModalOpen}
        onOpenChange={setChurnModalOpen}
      />

      {/* Patient Engagement Score + First 90 Days */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Engagement Score Composto */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <CardHeader className="p-0 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Patient Engagement Score (PES)
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Score composto ponderado de engajamento do paciente
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 space-y-4">
            {/* Big Score */}
            <div className="flex items-end gap-3">
              <span className="text-5xl font-black text-slate-900 dark:text-white">
                {totalEngagementScore}
              </span>
              <span className="text-lg font-bold text-slate-400 pb-1">/100</span>
              <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-black px-2.5 py-0.5 rounded-lg mb-1.5 ml-auto">
                Bom
              </Badge>
            </div>

            <Progress value={totalEngagementScore} className="h-2" />

            {/* Breakdown */}
            <div className="space-y-2.5 pt-1">
              {ENGAGEMENT_EVENTS.map((ev) => (
                <div key={ev.event} className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 w-6 text-right shrink-0">
                    {ev.weight}%
                  </span>
                  <span className="text-[11px] text-slate-700 dark:text-slate-300 flex-1 truncate">
                    {ev.event}
                  </span>
                  <div className="w-20 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        ev.score >= 80 ? "bg-emerald-500" : ev.score >= 60 ? "bg-amber-500" : "bg-red-400"
                      )}
                      style={{ width: `${ev.score}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-black text-slate-900 dark:text-white w-8 text-right">
                    {ev.score}%
                  </span>
                </div>
              ))}
            </div>

            <p className="text-[10px] text-slate-400 pt-1">
              Fórmula: Σ(Peso × Score) — Inspirado em Customer Engagement Score (Gym/SaaS)
            </p>
          </CardContent>
        </Card>

        {/* Retenção & Métricas de Fidelização */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <CardHeader className="p-0 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Retenção & Fidelização
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Métricas críticas dos primeiros 90 dias e além
                </p>
              </div>
            </div>
            <Button
              onClick={() => setChurnModalOpen(true)}
              className="h-8 px-3 rounded-xl font-bold text-[11px] bg-amber-500 hover:bg-amber-600 text-white gap-1.5 shrink-0 shadow-sm"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Predizer Churn (IA/MCP)
            </Button>
          </CardHeader>

          <CardContent className="p-0 space-y-3">
            {[
              {
                label: "Retenção nos Primeiros 90 Dias",
                value: first90DaysRetention,
                benchmark: ">70% = saudável",
                icon: <Flame className="h-4 w-4" />,
                color: first90DaysRetention >= 70 ? "emerald" : "amber",
              },
              {
                label: "Taxa de Reagendamento Imediato",
                value: rebookingRate,
                benchmark: "Mediana: 80%; Média: 74%",
                icon: <Repeat className="h-4 w-4" />,
                color: rebookingRate >= 80 ? "emerald" : "amber",
              },
              {
                label: "Adesão HEP (Exercícios Casa)",
                value: hepAdherence,
                benchmark: "68% = high-persistent (PubMed n=14.097)",
                icon: <Star className="h-4 w-4" />,
                color: hepAdherence >= 65 ? "emerald" : "amber",
              },
              {
                label: "Reativação de Inativos (>90d)",
                value: reactivationRate,
                benchmark: "Monitorar campanhas mensais",
                icon: <Zap className="h-4 w-4" />,
                color: reactivationRate >= 20 ? "sky" : "amber",
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className={cn(
                  "p-3 rounded-xl border flex items-center gap-3",
                  `bg-${metric.color}-50/40 dark:bg-${metric.color}-950/20 border-${metric.color}-200/60 dark:border-${metric.color}-900/40`
                )}
              >
                <div className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                  `bg-${metric.color}-100 dark:bg-${metric.color}-900/40 text-${metric.color}-600 dark:text-${metric.color}-400`
                )}>
                  {metric.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                    {metric.label}
                  </p>
                  <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                    {metric.benchmark}
                  </p>
                </div>
                <span className="text-lg font-black text-slate-900 dark:text-white shrink-0">
                  {metric.value}%
                </span>
              </div>
            ))}

            {/* WhatsApp Response Time */}
            <div className="p-3 rounded-xl border bg-teal-50/40 dark:bg-teal-950/20 border-teal-200/60 dark:border-teal-900/40 flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0 bg-teal-100 dark:bg-teal-900/40 text-teal-600">
                <Clock className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tempo Médio Resposta WhatsApp
                </p>
                <p className="text-[9px] text-slate-500 dark:text-slate-400">
                  &lt;5 min = +22% conversão (benchmark)
                </p>
              </div>
              <span className="text-lg font-black text-teal-700 dark:text-teal-300 shrink-0">
                {whatsappResponseTime} min
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referral Source Tracking */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Rastreamento de Origem dos Pacientes
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                De onde vêm seus novos pacientes — últimos 30 dias
              </p>
            </div>
          </div>
          <Badge className="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-200 text-xs font-black px-3 py-1 rounded-xl">
            85 novos pacientes este mês
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {REFERRAL_SOURCES.map((source) => (
              <div
                key={source.name}
                className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-850 flex items-center gap-3"
              >
                <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0", source.color)}>
                  {source.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                    {source.name}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {source.patients} pacientes ({source.pct}%)
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {source.trend === "up" && <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />}
                  {source.trend === "down" && <TrendingUp className="h-3.5 w-3.5 text-red-400 rotate-180" />}
                  {source.trend === "stable" && <ArrowRight className="h-3.5 w-3.5 text-slate-400" />}
                </div>
              </div>
            ))}
          </div>

          {/* Visual bar */}
          <div className="flex h-3 rounded-full overflow-hidden mt-4">
            {REFERRAL_SOURCES.map((source) => (
              <div
                key={source.name}
                className={cn("h-full", source.color)}
                style={{ width: `${source.pct}%` }}
                title={`${source.name}: ${source.pct}%`}
              />
            ))}
          </div>

          <p className="text-[10px] text-slate-400 mt-2">
            ROI de Marketing: rastrear receita gerada por cada canal vs. custo de aquisição
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
