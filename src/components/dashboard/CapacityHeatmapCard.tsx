import React from "react";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Flame,
  Layers,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const HOURLY_OCCUPANCY = [
  { hour: "07:00", rate: 85, status: "high" },
  { hour: "08:00", rate: 95, status: "peak" },
  { hour: "09:00", rate: 100, status: "peak" },
  { hour: "10:00", rate: 90, status: "high" },
  { hour: "11:00", rate: 65, status: "medium" },
  { hour: "12:00", rate: 35, status: "low" },
  { hour: "13:00", rate: 40, status: "low" },
  { hour: "14:00", rate: 55, status: "medium" },
  { hour: "15:00", rate: 60, status: "medium" },
  { hour: "16:00", rate: 80, status: "high" },
  { hour: "17:00", rate: 95, status: "peak" },
  { hour: "18:00", rate: 100, status: "peak" },
  { hour: "19:00", rate: 90, status: "high" },
];

export function CapacityHeatmapCard() {
  const avgOccupancy = Math.round(
    HOURLY_OCCUPANCY.reduce((acc, h) => acc + h.rate, 0) / HOURLY_OCCUPANCY.length
  );

  return (
    <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm mb-8">
      <CardHeader className="p-0 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Capacidade Instalada & Ocupação por Horário
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Distribuição de demanda ao longo do dia para otimização de agenda
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-200 text-xs font-black px-3 py-1 rounded-xl">
            Ocupação Média: {avgOccupancy}%
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-0 pt-2 space-y-5">
        {/* Heatmap Bar Grid */}
        <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-13 gap-2">
          {HOURLY_OCCUPANCY.map((slot) => {
            const isPeak = slot.rate >= 90;
            const isLow = slot.rate <= 45;

            return (
              <div
                key={slot.hour}
                className={cn(
                  "p-3 rounded-2xl border text-center transition-all duration-200 flex flex-col justify-between h-28",
                  isPeak
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                    : isLow
                    ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40"
                    : "bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-800"
                )}
              >
                <span className="text-[10px] font-black text-slate-500 dark:text-slate-400">
                  {slot.hour}
                </span>

                <div>
                  <span
                    className={cn(
                      "text-base font-black block",
                      isPeak
                        ? "text-emerald-700 dark:text-emerald-300"
                        : isLow
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-slate-900 dark:text-white"
                    )}
                  >
                    {slot.rate}%
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    {isPeak ? "Lotado" : isLow ? "Ocioso" : "Normal"}
                  </span>
                </div>

                <div className="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      isPeak ? "bg-emerald-500" : isLow ? "bg-amber-500" : "bg-primary"
                    )}
                    style={{ width: `${slot.rate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Recomendação de Alocação de Horários */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/20 flex items-start gap-2.5">
            <Flame className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                Oportunidade nos Horários Ociosos (12h - 14h)
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                A ocupação cai para 35-40% na hora do almoço. Ideal para ofertar horários para telemedicina ou planos especiais para empresas parceiras na região de São Paulo.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-start gap-2.5">
            <TrendingUp className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black text-emerald-950 dark:text-emerald-200 uppercase tracking-wider">
                Horários Nobres com Fila de Espera (08h-10h & 17h-19h)
              </p>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5 leading-relaxed">
                Ocupação média acima de 95%. Priorizar pacientes particulares e planos contínuos de alta adesão nestas janelas.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
