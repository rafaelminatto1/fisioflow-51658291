import React from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarX,
  CheckCircle2,
  Clock,
  FileQuestion,
  PhoneOff,
  TrendingDown,
  UserCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  usePatientPendingFilters,
  type PatientPendingFilterKey,
} from "@/hooks/patients/usePatientPendingFilters";
import { cn } from "@/lib/utils";

const PENDING_ICON_MAP: Record<PatientPendingFilterKey, React.ElementType> = {
  ativoSemProximaSessao: CalendarX,
  atendimentoSemEvolucao: Clock,
  semAvaliacaoEmReabilitacao: FileQuestion,
  semTelefone: PhoneOff,
  candidatoAlta: UserCheck,
  platoConfirmado: TrendingDown,
};

const PENDING_COLOR_MAP: Record<
  PatientPendingFilterKey,
  { bg: string; text: string; badge: string; border: string }
> = {
  ativoSemProximaSessao: {
    bg: "bg-orange-50 dark:bg-orange-950/20",
    text: "text-orange-900 dark:text-orange-200",
    badge: "bg-orange-500 text-white",
    border: "border-orange-200/80 dark:border-orange-900/40",
  },
  atendimentoSemEvolucao: {
    bg: "bg-amber-50 dark:bg-amber-950/20",
    text: "text-amber-900 dark:text-amber-200",
    badge: "bg-amber-500 text-white",
    border: "border-amber-200/80 dark:border-amber-900/40",
  },
  semAvaliacaoEmReabilitacao: {
    bg: "bg-blue-50 dark:bg-blue-950/20",
    text: "text-blue-900 dark:text-blue-200",
    badge: "bg-blue-600 text-white",
    border: "border-blue-200/80 dark:border-blue-900/40",
  },
  semTelefone: {
    bg: "bg-slate-50 dark:bg-slate-900/40",
    text: "text-slate-900 dark:text-slate-200",
    badge: "bg-slate-700 text-white",
    border: "border-slate-200 dark:border-slate-800",
  },
  candidatoAlta: {
    bg: "bg-emerald-50 dark:bg-emerald-950/20",
    text: "text-emerald-900 dark:text-emerald-200",
    badge: "bg-emerald-600 text-white",
    border: "border-emerald-200/80 dark:border-emerald-900/40",
  },
  platoConfirmado: {
    bg: "bg-indigo-50 dark:bg-indigo-950/20",
    text: "text-indigo-900 dark:text-indigo-200",
    badge: "bg-indigo-600 text-white",
    border: "border-indigo-200/80 dark:border-indigo-900/40",
  },
};

export function ClinicPendingGrid() {
  const navigate = useNavigate();
  const { data, isLoading, isError } = usePatientPendingFilters();
  const filtros = data?.data ?? [];

  if (isError) return null;

  return (
    <section className="space-y-4 mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-amber-500" />
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Pendências Clínicas & Operacionais
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ações prioritárias para manter prontuários em dia e reter pacientes
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/patients")}
          className="text-xs font-bold text-primary hover:text-primary/80 h-8 self-start sm:self-auto"
        >
          Ver Todos os Pacientes
          <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="rounded-2xl border border-border/50 p-5">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                  <Skeleton className="h-10 w-10 rounded-xl" />
                </div>
              </Card>
            ))
          : filtros.map((filtro) => {
              const Icon = PENDING_ICON_MAP[filtro.key] || AlertCircle;
              const color = PENDING_COLOR_MAP[filtro.key] || {
                bg: "bg-slate-50 dark:bg-slate-900",
                text: "text-slate-900",
                badge: "bg-slate-700 text-white",
                border: "border-slate-200",
              };
              const isZero = filtro.count === 0;

              return (
                <Card
                  key={filtro.key}
                  onClick={() => !isZero && navigate(`/patients?pending=${filtro.key}`)}
                  className={cn(
                    "rounded-2xl border p-5 transition-all duration-200",
                    color.border,
                    color.bg,
                    !isZero
                      ? "cursor-pointer hover:shadow-md hover:-translate-y-0.5"
                      : "opacity-75 cursor-default"
                  )}
                >
                  <CardContent className="p-0 flex flex-col justify-between h-full">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          {filtro.label}
                        </span>
                        <div className="flex items-baseline gap-2 pt-1">
                          <span className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                            {filtro.count}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {filtro.count === 1 ? "paciente" : "pacientes"}
                          </span>
                        </div>
                      </div>

                      <div
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          color.badge
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1 pr-2">
                        {filtro.criterio}
                      </p>
                      {!isZero ? (
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary shrink-0 flex items-center">
                          Filtrar
                          <ArrowUpRight className="h-3 w-3 ml-0.5" />
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 flex items-center shrink-0">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Em dia
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
      </div>
    </section>
  );
}
