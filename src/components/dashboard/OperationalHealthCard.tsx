import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  ClipboardCheck,
  FileCheck,
  FileSpreadsheet,
  Heart,
  Shield,
  Smile,
  Sparkles,
  ThumbsUp,
  Timer,
  TrendingUp,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ClinicBenchmarkAuditModal } from "./dialogs/ClinicBenchmarkAuditModal";

interface TherapistHealth {
  name: string;
  initials: string;
  productivity: number;
  caseload: number;
  sameDayDocs: number;
  burnoutRisk: "low" | "medium" | "high";
}

const THERAPISTS: TherapistHealth[] = [
  { name: "Dr. Rafael S.", initials: "RS", productivity: 78, caseload: 32, sameDayDocs: 98, burnoutRisk: "low" },
  { name: "Dra. Camila L.", initials: "CL", productivity: 85, caseload: 36, sameDayDocs: 95, burnoutRisk: "medium" },
  { name: "Dr. Bruno M.", initials: "BM", productivity: 72, caseload: 28, sameDayDocs: 100, burnoutRisk: "low" },
];

interface RoomUtilization {
  name: string;
  utilization: number;
  hoursUsed: number;
  hoursAvailable: number;
}

const ROOMS: RoomUtilization[] = [
  { name: "Sala 1 — Avaliação", utilization: 88, hoursUsed: 7.9, hoursAvailable: 9 },
  { name: "Sala 2 — Eletroterapia", utilization: 72, hoursUsed: 6.5, hoursAvailable: 9 },
  { name: "Sala 3 — Pilates/RPG", utilization: 95, hoursUsed: 8.6, hoursAvailable: 9 },
  { name: "Sala 4 — Cinesioterapia", utilization: 81, hoursUsed: 7.3, hoursAvailable: 9 },
];

export function OperationalHealthCard() {
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  const avgProductivity = Math.round(
    THERAPISTS.reduce((acc, t) => acc + t.productivity, 0) / THERAPISTS.length
  );
  const avgSameDayDocs = Math.round(
    THERAPISTS.reduce((acc, t) => acc + t.sameDayDocs, 0) / THERAPISTS.length
  );
  const avgRoomUtil = Math.round(
    ROOMS.reduce((acc, r) => acc + r.utilization, 0) / ROOMS.length
  );
  const treatmentAcceptance = 83;

  const burnoutColor = (risk: string) => {
    if (risk === "low") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300";
    if (risk === "medium") return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
    return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
  };

  const burnoutLabel = (risk: string) => {
    if (risk === "low") return "Baixo";
    if (risk === "medium") return "Moderado";
    return "Alto";
  };

  return (
    <div className="space-y-6">
      {/* Clinic Benchmark Audit Modal */}
      <ClinicBenchmarkAuditModal
        open={auditModalOpen}
        onOpenChange={setAuditModalOpen}
        clinicMetrics={{
          visitsPerEpisode: 7.8,
          rebookingRate: 0.82,
          completionRate: 0.68,
          productivity: avgProductivity / 100,
          sameDayDocs: avgSameDayDocs / 100,
          noShowRate: 0.08,
          hepAdherence: 0.68,
          nps: 74,
        }}
      />

      {/* Header com botão de auditoria */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-border/60 shadow-sm">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
            Painel de Eficiência Operacional & Equipe
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitoramento de sobrecarga, produtividade sustentável e uso da infraestrutura
          </p>
        </div>
        <Button
          onClick={() => setAuditModalOpen(true)}
          className="h-9 px-4 rounded-xl font-bold text-xs bg-sky-600 hover:bg-sky-700 text-white gap-2 shadow-sm shrink-0"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Auditoria de Benchmarks com IA (MCP)
        </Button>
      </div>

      {/* Top Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Produtividade Média",
            value: `${avgProductivity}%`,
            benchmark: "75-85% = sustentável",
            icon: <Activity className="h-4 w-4" />,
            color: avgProductivity >= 75 && avgProductivity <= 85 ? "emerald" : "amber",
          },
          {
            label: "Documentação Same-Day",
            value: `${avgSameDayDocs}%`,
            benchmark: ">95% = alta performance",
            icon: <FileCheck className="h-4 w-4" />,
            color: avgSameDayDocs >= 95 ? "emerald" : "amber",
          },
          {
            label: "Utilização de Salas",
            value: `${avgRoomUtil}%`,
            benchmark: "Cadeira vazia = custo",
            icon: <BedDouble className="h-4 w-4" />,
            color: avgRoomUtil >= 80 ? "emerald" : "amber",
          },
          {
            label: "Aceitação de Plano",
            value: `${treatmentAcceptance}%`,
            benchmark: "80-90% = excelente",
            icon: <ThumbsUp className="h-4 w-4" />,
            color: treatmentAcceptance >= 80 ? "emerald" : "amber",
          },
        ].map((card) => (
          <Card key={card.label} className={cn(
            "rounded-2xl border p-4 shadow-sm",
            `bg-${card.color}-50/30 dark:bg-${card.color}-950/15 border-${card.color}-200/60 dark:border-${card.color}-900/40`
          )}>
            <div className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg mb-3",
              `bg-${card.color}-100 dark:bg-${card.color}-900/40 text-${card.color}-600`
            )}>
              {card.icon}
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-white">{card.value}</p>
            <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
              {card.label}
            </p>
            <p className="text-[9px] text-slate-400 mt-1">{card.benchmark}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Therapist Health Dashboard */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <CardHeader className="p-0 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600">
                <Heart className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Saúde da Equipe & Risco de Burnout
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Carga de trabalho por terapeuta — produtividade &gt;85% = risco
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 space-y-3">
            {THERAPISTS.map((t) => (
              <div
                key={t.name}
                className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-850"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black shrink-0">
                    {t.initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {t.name}
                      </p>
                      <Badge className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded-md", burnoutColor(t.burnoutRisk))}>
                        {t.burnoutRisk === "high" && <AlertTriangle className="h-2.5 w-2.5 mr-0.5 inline" />}
                        Burnout: {burnoutLabel(t.burnoutRisk)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                      <span className="text-[10px] text-slate-500">
                        Produtividade: <span className="font-black text-slate-700 dark:text-slate-200">{t.productivity}%</span>
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Caseload: <span className="font-black text-slate-700 dark:text-slate-200">{t.caseload}/sem</span>
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Docs Same-Day: <span className="font-black text-slate-700 dark:text-slate-200">{t.sameDayDocs}%</span>
                      </span>
                    </div>
                  </div>
                </div>
                <Progress
                  value={t.productivity}
                  className="h-1.5 mt-2"
                />
              </div>
            ))}

            <p className="text-[10px] text-slate-400 pt-1">
              Benchmark: 25-39 visitas/semana; produtividade sustentável 75-85%
            </p>
          </CardContent>
        </Card>

        {/* Room/Maca Utilization */}
        <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <CardHeader className="p-0 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                <BedDouble className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  Utilização de Salas & Macas
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Sala vazia é o "móvel" mais caro da clínica (benchmark dental)
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 space-y-3">
            {ROOMS.map((room) => (
              <div
                key={room.name}
                className={cn(
                  "p-3 rounded-xl border",
                  room.utilization >= 90
                    ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900/40"
                    : room.utilization >= 75
                    ? "bg-slate-50/40 dark:bg-slate-850 border-slate-200/80 dark:border-slate-800"
                    : "bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40"
                )}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {room.name}
                  </span>
                  <span className={cn(
                    "text-sm font-black",
                    room.utilization >= 90
                      ? "text-emerald-700 dark:text-emerald-300"
                      : room.utilization >= 75
                      ? "text-slate-900 dark:text-white"
                      : "text-amber-700 dark:text-amber-300"
                  )}>
                    {room.utilization}%
                  </span>
                </div>
                <Progress value={room.utilization} className="h-1.5" />
                <p className="text-[9px] text-slate-400 mt-1">
                  {room.hoursUsed}h usadas de {room.hoursAvailable}h disponíveis
                </p>
              </div>
            ))}

            {/* Average bar */}
            <div className="p-3 rounded-xl border border-sky-200/60 dark:border-sky-900/40 bg-sky-50/40 dark:bg-sky-950/20 flex items-center justify-between">
              <span className="text-xs font-black text-sky-700 dark:text-sky-300 uppercase tracking-wider">
                Média Geral de Utilização
              </span>
              <span className="text-lg font-black text-sky-700 dark:text-sky-300">
                {avgRoomUtil}%
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
