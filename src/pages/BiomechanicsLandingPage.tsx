/**
 * BiomechanicsLandingPage — entry page for the Biomechanics module.
 *
 * Reached via sidebar → "Biomecânica" (/biomechanics).
 * Shows recent assessments across all patients so the professional can
 * quickly resume a pending evaluation, or navigate to a patient to
 * create a new one.
 */
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity, Zap, AlignJustify, Layout, ArrowRight, Plus, Clock, CheckCircle, AlertCircle, FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { biomechanicsApiClient } from "@/features/biomechanics/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RecentAssessment {
  id: string;
  type: string;
  status: string;
  patientId: string;
  patientName?: string;
  createdAt: string;
  updatedAt: string;
}

interface DashboardData {
  recentAssessments: RecentAssessment[];
  activeJobs: unknown[];
  needsReview: RecentAssessment[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODULE_CONFIG = {
  gait_analysis: {
    label: "Corrida & Marcha",
    icon: Activity,
    color: "text-blue-500",
    bg: "bg-blue-500/10",
    href: "/clinical/biomechanics/gait",
  },
  jump_analysis: {
    label: "Performance de Salto",
    icon: Zap,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
    href: "/clinical/biomechanics/jump",
  },
  posture_analysis: {
    label: "Postura & Escoliose",
    icon: AlignJustify,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    href: "/clinical/biomechanics/posture",
  },
  functional_analysis: {
    label: "Gesto Funcional",
    icon: Layout,
    color: "text-indigo-500",
    bg: "bg-indigo-500/10",
    href: "/clinical/biomechanics/functional",
  },
} as const;

const STATUS_CONFIG: Record<string, { label: string; icon: React.FC<{ className?: string }>; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Rascunho", icon: FileText, variant: "secondary" },
  needs_review: { label: "Aguarda revisão", icon: AlertCircle, variant: "default" },
  validated: { label: "Validado", icon: CheckCircle, variant: "default" },
  signed: { label: "Assinado", icon: CheckCircle, variant: "outline" },
  processing: { label: "Processando", icon: Clock, variant: "default" },
  queued: { label: "Na fila", icon: Clock, variant: "secondary" },
};

const QUICK_ACCESS = [
  { label: "Postura & Escoliose", icon: AlignJustify, href: "/clinical/biomechanics/posture", color: "text-amber-500", bg: "bg-amber-500/10" },
  { label: "Corrida & Marcha", icon: Activity, href: "/clinical/biomechanics/gait", color: "text-blue-500", bg: "bg-blue-500/10" },
  { label: "Performance de Salto", icon: Zap, href: "/clinical/biomechanics/jump", color: "text-emerald-500", bg: "bg-emerald-500/10" },
  { label: "Gesto Funcional", icon: Layout, href: "/clinical/biomechanics/functional", color: "text-indigo-500", bg: "bg-indigo-500/10" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}min atrás`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h atrás`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d atrás`;
  return new Date(dateStr).toLocaleDateString("pt-BR");
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function BiomechanicsLandingPage() {
  const dashQuery = useQuery({
    queryKey: ["biomechanics", "dashboard"],
    queryFn: () => biomechanicsApiClient.getDashboard(),
    staleTime: 30_000,
    retry: 1,
  });

  const dashboard = (dashQuery.data as any)?.data as DashboardData | undefined;
  const recent = dashboard?.recentAssessments ?? [];
  const needsReview = dashboard?.needsReview ?? [];

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Laboratório de Biomecânica</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Avalie marcha, salto, postura e gesto funcional com análise de vídeo e IA.
            Para criar uma nova avaliação, acesse o perfil do paciente.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="hidden sm:flex gap-2 rounded-xl">
          <Link to="/patients">
            <Plus className="h-4 w-4" />
            Ir para Pacientes
          </Link>
        </Button>
      </div>

      {/* Quick access modules */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
          Acesso rápido
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_ACCESS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                to={item.href}
                className="group flex flex-col items-center gap-2 p-4 rounded-2xl border bg-card hover:bg-muted/50 transition-all text-center"
              >
                <div className={`p-3 rounded-xl ${item.bg} group-hover:scale-110 transition-transform`}>
                  <Icon className={`h-5 w-5 ${item.color}`} />
                </div>
                <span className="text-xs font-semibold leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Needs review alert */}
      {needsReview.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              {needsReview.length} avaliação{needsReview.length > 1 ? "ões" : ""} aguardando revisão
            </span>
          </div>
          <div className="flex flex-col gap-1">
            {needsReview.slice(0, 3).map((a) => {
              const mod = MODULE_CONFIG[a.type as keyof typeof MODULE_CONFIG];
              return (
                <Link
                  key={a.id}
                  to={`/patients/${a.patientId}?tab=biomechanics`}
                  className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 hover:underline py-0.5"
                >
                  <span>{mod?.label ?? a.type} — {a.patientName ?? "Paciente"}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent assessments */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
          Avaliações recentes
        </p>

        {dashQuery.isLoading && (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        )}

        {dashQuery.isError && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 gap-2 text-center">
              <AlertCircle className="h-6 w-6 text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">
                Não foi possível carregar as avaliações. Tente novamente.
              </p>
            </CardContent>
          </Card>
        )}

        {!dashQuery.isLoading && !dashQuery.isError && recent.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 gap-3 text-center">
              <div className="p-4 rounded-full bg-muted/50">
                <Activity className="h-7 w-7 text-muted-foreground opacity-40" />
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Nenhuma avaliação ainda</p>
                <p className="text-sm text-muted-foreground/70 mt-1 max-w-xs">
                  Acesse o perfil de um paciente e clique em "Nova avaliação biomecânica" para começar.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-1 rounded-xl gap-2">
                <Link to="/patients">
                  <Plus className="h-4 w-4" />
                  Ir para Pacientes
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {recent.length > 0 && (
          <div className="flex flex-col gap-2">
            {recent.map((assessment) => {
              const mod = MODULE_CONFIG[assessment.type as keyof typeof MODULE_CONFIG];
              const status = STATUS_CONFIG[assessment.status] ?? STATUS_CONFIG.draft;
              const Icon = mod?.icon ?? Activity;
              const StatusIcon = status.icon;

              return (
                <Link
                  key={assessment.id}
                  to={`/patients/${assessment.patientId}?tab=biomechanics&assessmentId=${assessment.id}`}
                  className="group"
                >
                  <Card className="hover:shadow-md transition-all border hover:border-primary/30">
                    <CardContent className="flex items-center gap-4 p-4">
                      <div className={`p-2.5 rounded-xl ${mod?.bg ?? "bg-muted"} shrink-0`}>
                        <Icon className={`h-4 w-4 ${mod?.color ?? "text-muted-foreground"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {mod?.label ?? assessment.type}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {assessment.patientName ?? "Paciente"} · {relativeTime(assessment.updatedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={status.variant} className="gap-1 text-xs">
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </Badge>
                        <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
