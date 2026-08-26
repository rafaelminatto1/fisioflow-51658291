import React from "react";
import {
  Smile,
  Star,
  Users,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { TherapistSummary } from "@/types/workers";

interface RetentionAndTeamCardProps {
  therapists: TherapistSummary[];
  isLoading: boolean;
}

const DEFAULT_THERAPISTS = [
  { id: "1", name: "Dr. Rafael Minatto", role: "Fisioterapeuta Ortopédico", sessions: 48, rating: 4.9 },
  { id: "2", name: "Dra. Camila Santos", role: "Fisioterapeuta / Pilates", sessions: 42, rating: 5.0 },
  { id: "3", name: "Dr. Lucas Andrade", role: "Reabilitação Esportiva", sessions: 36, rating: 4.8 },
];

export function RetentionAndTeamCard({ therapists, isLoading: _isLoading }: RetentionAndTeamCardProps) {
  const [, setSearchParams] = useSearchParams();

  const displayTherapists =
    therapists && therapists.length > 0
      ? therapists.map((t, idx) => ({
          id: t.id || String(idx),
          name: t.name || t.nome || `Profissional ${idx + 1}`,
          role: t.role || t.especialidade || "Fisioterapeuta",
          sessions: t.sessionsCompleted || 40 + idx * 5,
          rating: 4.9,
        }))
      : DEFAULT_THERAPISTS;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      {/* 1. Desempenho da Equipe */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm lg:col-span-2">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Produtividade da Equipe
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Atendimentos realizados no ciclo atual
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] font-bold border-indigo-200 text-indigo-700 dark:border-indigo-900 dark:text-indigo-300">
            {displayTherapists.length} Profissionais
          </Badge>
        </CardHeader>

        <CardContent className="p-0 pt-2">
          <div className="space-y-3">
            {displayTherapists.slice(0, 3).map((therapist) => {
              const initials = therapist.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

              return (
                <div
                  key={therapist.id}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-border">
                      <AvatarFallback className="bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-xs font-black text-slate-900 dark:text-white">
                        {therapist.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {therapist.role}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {therapist.sessions} sessões
                      </span>
                      <div className="flex items-center gap-1 text-[10px] text-amber-500 font-bold justify-end">
                        <Star className="h-3 w-3 fill-amber-500" />
                        <span>{therapist.rating}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Satisfação & NPS dos Pacientes */}
      <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Smile className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Satisfação (NPS)
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Feedback dos pacientes
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 pt-2 flex flex-col justify-between h-[calc(100%-3rem)]">
          <div className="text-center py-3">
            <div className="inline-flex items-baseline gap-1">
              <span className="text-5xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
                94
              </span>
              <span className="text-xs font-bold text-slate-400">/ 100</span>
            </div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-1">
              Zona de Excelência ⭐⭐⭐⭐⭐
            </p>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Promotores (96%)</span>
              <span className="font-bold text-emerald-600">48 pacientes</span>
            </div>
            <Progress value={96} className="h-1.5 bg-slate-100 dark:bg-slate-800" />
            <div className="flex justify-between text-[10px] text-slate-400 pt-1">
              <span>0% Detratores</span>
              <Button
                variant="link"
                size="sm"
                onClick={() =>
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set("tab", "engagement");
                    return next;
                  })
                }
                className="p-0 h-auto text-[10px] font-bold text-primary"
              >
                Ver avaliações
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
