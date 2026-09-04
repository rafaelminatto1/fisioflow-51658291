import { useState, useMemo, useEffect, lazy, Suspense } from "react";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Calendar,
  Activity,
  Clock,
  AlertCircle,
  Play,
  TrendingUp,
  Heart,
  Dumbbell,
  MessageCircle,
  Bell,
  Plus,
  Sparkles,
  CheckCircle2,
  Target,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { useAuth } from "@/contexts/AuthContext";
import {
  usePortalStats,
  usePortalProgress,
  usePortalNotifications,
  usePortalAppointmentActions,
  usePortalExercises,
  usePortalExerciseHistory,
} from "@/hooks/usePatientPortal";

// Lazy load PatientGamification (594KB) - só carrega quando a tab é acessada
const PatientGamification = lazy(() =>
  import("@/components/gamification/PatientGamification").then((m) => ({
    default: m.PatientGamification,
  })),
);
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PatientService } from "@/lib/services/PatientService";
import { useAppointments } from "@/hooks/useAppointments";
import { useAI, AIFeatureCategory } from "@/integrations/neon/ai";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { PatientHelpers } from "@/types";
import { PainMapService } from "@/lib/services/painMapService";

// Lazy load heavy components
const PainMapRegistration = lazy(() =>
  import("@/components/patient/PainMapRegistration").then((m) => ({
    default: m.PainMapRegistration,
  })),
);
const ExercisePlayer = lazy(() =>
  import("@/components/patient/ExercisePlayer").then((m) => ({
    default: m.ExercisePlayer,
  })),
);

interface PrescriptionExercise {
  id: string;
  exercise: {
    id: string;
    name: string;
    video_url?: string;
    description?: string;
    duration_seconds?: number;
    rest_seconds?: number;
  };
  sets: number;
  reps: number;
}

interface PainRecord {
  id: string;
  patient_id: string;
  pain_level: number;
  body_part?: string;
  intensity?: number;
  location?: string;
  created_at: string;
  pain_type?: string; // Optional if needed for UI but not present in service return
}

interface PatientPortalProps {
  defaultTab?: string;
}

const PatientPortal = ({ defaultTab = "overview" }: PatientPortalProps = {}) => {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [showPainReg, setShowPainReg] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<PrescriptionExercise | null>(
    null,
  );

  // Portal-specific hooks (dedicated /api/patient-portal/* endpoints)
  const { data: portalStats } = usePortalStats();
  const { data: portalProgress, isLoading: _isLoadingProgress } = usePortalProgress();
  const {
    data: portalNotifications,
    markRead,
    markAllRead,
    unreadCount,
  } = usePortalNotifications();
  const { confirm: _confirmApt, cancel: _cancelApt } = usePortalAppointmentActions();
  const {
    data: portalExercises,
    isLoading: _isLoadingExercises,
    complete: completeExercise,
  } = usePortalExercises();
  const { data: weeklyAdhesion } = usePortalExerciseHistory(patient?.id);

  // Fetch patient data linked to the profile
  const { data: patient, isLoading: isLoadingPatient } = useQuery({
    queryKey: ["patient-profile", user?.uid],
    queryFn: () => PatientService.getPatientByProfileId(user!.uid),
    enabled: !!user?.uid,
  });

  // Fetch prescriptions
  const { data: prescriptions, isLoading: isLoadingPrescriptions } = useQuery({
    queryKey: ["prescribed-exercises", patient?.id],
    queryFn: () => PatientService.getPrescribedExercises(patient!.id),
    enabled: !!patient?.id,
  });

  // Fetch appointments (using existing hook)
  const { data: allAppointments } = useAppointments();

  // Filter appointments for this patient
  const patientAppointments = useMemo(() => {
    if (!patient?.id || !allAppointments) return [];
    return allAppointments
      .filter((apt) => apt.patientId === patient.id)
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [patient?.id, allAppointments]);

  const nextAppointment = patientAppointments.find((apt) => apt.date >= new Date());

  const { generate } = useAI();
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  // Fetch pain records from pain_maps (mapa de dor)
  const { data: painMapsData = [] } = useQuery({
    queryKey: ["patient-pain-maps", patient?.id],
    queryFn: () =>
      patient?.id ? PainMapService.getPainMapsByPatientId(patient.id) : Promise.resolve([]),
    enabled: !!patient?.id,
  });

  const painRecords: PainRecord[] = useMemo(
    () =>
      painMapsData.map((pm) => {
        const raw = pm.recorded_at;
        const created_at =
          typeof raw === "string"
            ? raw
            : raw && typeof (raw as { toDate?: () => Date }).toDate === "function"
              ? (raw as { toDate: () => Date }).toDate().toISOString()
              : new Date().toISOString();
        return {
          id: pm.id,
          patient_id: pm.patient_id,
          pain_level: typeof pm.global_pain_level === "number" ? pm.global_pain_level : 0,
          body_part: pm.pain_points?.[0]?.region ?? "geral",
          intensity: typeof pm.global_pain_level === "number" ? pm.global_pain_level : undefined,
          location: pm.pain_points?.[0]?.region ?? undefined,
          created_at,
        };
      }),
    [painMapsData],
  );

  const generateHealthSummary = async () => {
    if (!patient || !painRecords) return;

    setIsGeneratingSummary(true);
    try {
      const painLevels = painRecords
        .slice(0, 5)
        .map((r) => `${r.intensity ?? r.pain_level}/10 (${r.location ?? r.body_part ?? "geral"})`)
        .join(", ");
      const prompt = `
        Aja como um fisioterapeuta motivador. Analise os dados do paciente ${patient.full_name}:
        - Níveis de dor recentes: ${painLevels || "Nenhum registro"}
        - Exercícios prescritos: ${prescriptions?.length || 0}

        Forneça um resumo de saúde curto (máximo 3 frases) encorajando o paciente e dando uma dica prática baseada nos dados.
        Responda em português brasileiro.
      `;

      const result = await generate(prompt, {
        userId: user!.uid,
        feature: AIFeatureCategory.PATIENT_CHAT,
      });

      setAiSummary(result.content);
    } catch (error) {
      logger.error("Erro ao gerar resumo de IA", error, "PatientPortal");
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  // Generate summary once when patient is loaded (painRecords may be empty)
  useEffect(() => {
    if (patient && !aiSummary && !isGeneratingSummary) {
      generateHealthSummary();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.id]);

  if (isLoadingPatient) {
    return (
      <PageLayout>
        <PageContainer>
          <div className="flex items-center justify-center h-[60vh]">
            <div className="text-center space-y-4">
              <Activity className="h-12 w-12 text-primary animate-pulse mx-auto" />
              <p className="text-muted-foreground animate-pulse">Carregando seu portal...</p>
            </div>
          </div>
        </PageContainer>
      </PageLayout>
    );
  }

  if (!patient) {
    return (
      <PageLayout>
        <PageContainer>
          <div className="flex items-center justify-center h-[60vh]">
            <Card className="max-w-md text-center">
              <CardHeader>
                <AlertCircle className="h-12 w-12 text-yellow-500 mx-auto mb-2" />
                <CardTitle>Portal não disponível</CardTitle>
                <CardDescription>
                  Seu perfil ainda não está vinculado a um registro de paciente. Entre em contato
                  com sua clínica.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => window.location.reload()}>Tentar Novamente</Button>
              </CardContent>
            </Card>
          </div>
        </PageContainer>
      </PageLayout>
    );
  }

  const completedTodayCount = portalExercises?.filter((p) => p.completed_today).length || 0;
  const exerciseProgress = portalExercises?.length
    ? (completedTodayCount / portalExercises.length) * 100
    : 0;

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader title={<>Olá, {PatientHelpers.getName(patient).split(" ")[0]}! 👋</>} />
        <div className="space-y-6 animate-fade-in pb-20 md:pb-0">
          {/* Header do Portal */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 border-4 border-primary/30">
                <AvatarImage src={profile?.avatar_url || ""} />
                <AvatarFallback className="bg-primary/20 text-primary text-xl font-bold">
                  {(() => {
                    const name = PatientHelpers.getName(patient);
                    return name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .substring(0, 2);
                  })()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-muted-foreground">
                  Que bom ver você de novo. Como estamos hoje?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="relative"
                onClick={() => setActiveTab("notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full text-xs text-white flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
              <Button variant="outline" size="sm" className="hidden sm:flex">
                <MessageCircle className="h-4 w-4 mr-2" />
                Chat
              </Button>
            </div>
          </div>

          {/* Stats Cards do Portal (dados reais via /api/patient-portal/stats) */}
          {portalStats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="border-l-4 border-l-emerald-500 bg-gradient-to-br from-white to-emerald-50/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <p className="text-xs text-muted-foreground">Consultas realizadas</p>
                  </div>
                  <p className="text-2xl font-bold text-emerald-700">
                    {portalStats.completed_appointments}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    de {portalStats.total_appointments} total
                  </p>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-blue-500 bg-gradient-to-br from-white to-blue-50/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="h-4 w-4 text-blue-500" />
                    <p className="text-xs text-muted-foreground">Próximas consultas</p>
                  </div>
                  <p className="text-2xl font-bold text-blue-700">
                    {portalStats.upcoming_appointments}
                  </p>
                  <p className="text-xs text-muted-foreground">agendadas</p>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-emerald-500 bg-gradient-to-br from-white to-emerald-50/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Dumbbell className="h-4 w-4 text-emerald-500" />
                    <p className="text-xs text-muted-foreground">Exercícios esta semana</p>
                  </div>
                  <p className="text-2xl font-bold text-emerald-700">
                    {portalStats.exercises_completed_week}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    de {portalStats.exercises_assigned} prescritos
                  </p>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-amber-500 bg-gradient-to-br from-white to-amber-50/30">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Flame className="h-4 w-4 text-amber-500" />
                    <p className="text-xs text-muted-foreground">Dias em tratamento</p>
                  </div>
                  <p className="text-2xl font-bold text-amber-700">
                    {portalStats.days_in_treatment}
                  </p>
                  <p className="text-xs text-muted-foreground">dias</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Progress Bar (dados reais via /api/patient-portal/progress) */}
          {portalProgress && (
            <Card className="border-none bg-gradient-to-r from-primary/5 to-blue-50/30">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    <span className="text-sm font-semibold">Progresso do Tratamento</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {portalProgress.streak_days > 0 && (
                      <span className="flex items-center gap-1 font-medium text-amber-600">
                        <Flame className="h-3.5 w-3.5" /> {portalProgress.streak_days} dias seguidos
                      </span>
                    )}
                    {portalProgress.pain_trend && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs",
                          portalProgress.pain_trend === "improving" &&
                            "border-emerald-300 text-emerald-700",
                          portalProgress.pain_trend === "worsening" &&
                            "border-red-300 text-red-700",
                        )}
                      >
                        {portalProgress.pain_trend === "improving"
                          ? "Melhorando"
                          : portalProgress.pain_trend === "stable"
                            ? "Estável"
                            : "Atenção"}
                      </Badge>
                    )}
                    <span>{portalProgress.progress_percentage}%</span>
                  </div>
                </div>
                <Progress value={portalProgress.progress_percentage} className="h-2" />
                {portalProgress.next_goal && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Meta: {portalProgress.next_goal}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Cards de Resumo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-l-4 border-l-primary bg-gradient-to-br from-white to-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Próxima Consulta</p>
                    <p className="text-lg font-bold">
                      {nextAppointment
                        ? format(nextAppointment.date, "dd/MM", {
                            locale: ptBR,
                          })
                        : "---"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {nextAppointment ? nextAppointment.time : "Nenhum agendamento"}
                    </p>
                  </div>
                  <Calendar className="h-8 w-8 text-primary opacity-50" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-green-500 bg-gradient-to-br from-white to-green-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Status do Plano</p>
                    <p className="text-lg font-bold">{patient.status}</p>
                    <Progress value={patient.progress || 0} className="h-1 mt-1" />
                  </div>
                  <Heart className="h-8 w-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-blue-500 bg-gradient-to-br from-white to-blue-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Sua Intensidade</p>
                    <p className="text-lg font-bold">{painRecords?.[0]?.pain_level ?? "---"}/10</p>
                    <p className="text-xs text-muted-foreground">Último registro</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-blue-500 opacity-50" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-orange-500 bg-gradient-to-br from-white to-orange-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Exercícios Hoje</p>
                    <p className="text-lg font-bold">
                      {completedTodayCount}/{prescriptions?.length || 0}
                    </p>
                    <Progress value={exerciseProgress} className="h-1 mt-1" />
                  </div>
                  <Dumbbell className="h-8 w-8 text-orange-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabs de Conteúdo */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid grid-cols-5 w-full">
              <TabsTrigger value="overview">Visão Geral</TabsTrigger>
              <TabsTrigger value="exercises">Exercícios</TabsTrigger>
              <TabsTrigger value="history">Histórico</TabsTrigger>
              <TabsTrigger value="gamification">Conquistas</TabsTrigger>
              <TabsTrigger value="notifications" className="relative">
                Notificações
                {unreadCount > 0 && (
                  <span className="ml-1 h-4 w-4 bg-red-500 rounded-full text-[10px] text-white inline-flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                {/* Card de Adesão Semanal */}
                <Card className="md:col-span-2 shadow-lg border-none bg-white overflow-hidden">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <TrendingUp className="h-5 w-5 text-primary" />
                          Sua Dedicação Semanal
                        </CardTitle>
                        <CardDescription>Acompanhe sua consistência nos exercícios</CardDescription>
                      </div>
                      <Badge
                        variant="outline"
                        className="bg-primary/5 text-primary border-primary/20"
                      >
                        Últimos 7 dias
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[200px] w-full mt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={
                            weeklyAdhesion || [
                              { day: "Seg", completed: 0 },
                              { day: "Ter", completed: 0 },
                              { day: "Qua", completed: 0 },
                              { day: "Qui", completed: 0 },
                              { day: "Sex", completed: 0 },
                              { day: "Sáb", completed: 0 },
                              { day: "Dom", completed: 0 },
                            ]
                          }
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                          <XAxis
                            dataKey="day"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 12, fill: "#888" }}
                          />
                          <YAxis hide domain={[0, 100]} />
                          <Tooltip
                            cursor={{ fill: "rgba(0,0,0,0.02)" }}
                            contentStyle={{
                              borderRadius: "12px",
                              border: "none",
                              boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)",
                            }}
                          />
                          <Bar dataKey="completed" radius={[6, 6, 0, 0]} barSize={32}>
                            {[80, 100, 60, 90, 100, 40, 0].map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={
                                  entry >= 80
                                    ? "var(--primary)"
                                    : entry >= 50
                                      ? "#94a3b8"
                                      : "#cbd5e1"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Card de Metas AI */}
                <Card className="shadow-lg border-none bg-gradient-to-br from-primary to-blue-700 text-white overflow-hidden relative">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Sparkles className="h-24 w-24" />
                  </div>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Insight da IA
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {isGeneratingSummary ? (
                      <div className="space-y-2 py-4">
                        <div className="h-3 w-full bg-white/20 animate-pulse rounded" />
                        <div className="h-3 w-3/4 bg-white/20 animate-pulse rounded" />
                        <div className="h-3 w-1/2 bg-white/20 animate-pulse rounded" />
                      </div>
                    ) : (
                      <>
                        <p className="text-sm leading-relaxed font-medium">
                          {aiSummary ||
                            "Analisando seu progresso para gerar dicas personalizadas..."}
                        </p>
                        <div className="pt-2">
                          <Badge className="bg-white/20 hover:bg-white/30 border-none text-white text-[10px]">
                            Próximo Objetivo: Amplitude de Movimento +15°
                          </Badge>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {/* Próxima Consulta */}
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-primary" />
                      Próxima Consulta
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {nextAppointment ? (
                        <div className="p-4 bg-primary/10 rounded-lg border border-primary/20">
                          <div className="flex items-center justify-between mb-3">
                            <Badge className="bg-primary">{nextAppointment.type}</Badge>
                            <span className="text-sm font-medium">
                              {format(nextAppointment.date, "dd 'de' MMMM", {
                                locale: ptBR,
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <Clock className="h-5 w-5 text-muted-foreground" />
                            <span className="font-medium">{nextAppointment.time}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-8 text-center bg-muted/20 rounded-lg border-2 border-dashed">
                          <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-50" />
                          <p className="text-sm text-muted-foreground">Nenhuma consulta agendada</p>
                          <Button variant="link" size="sm" className="mt-2">
                            Agendar agora
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Registro de Dor Rápido */}
                <Card className="shadow-lg border-primary/20 bg-primary/5">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Activity className="h-5 w-5 text-primary" />
                        Como está hoje?
                      </CardTitle>
                      <CardDescription>Registre seu nível de conforto</CardDescription>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setShowPainReg(!showPainReg)}
                    >
                      <Plus
                        className={cn("h-5 w-5 transition-transform", showPainReg && "rotate-45")}
                      />
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {showPainReg ? (
                      <Suspense
                        fallback={
                          <div className="h-[400px] flex items-center justify-center">
                            <Activity className="h-8 w-8 text-primary animate-pulse" />
                          </div>
                        }
                      >
                        <PainMapRegistration
                          patientId={patient.id}
                          onSuccess={() => {
                            setShowPainReg(false);
                            queryClient.invalidateQueries({
                              queryKey: ["pain-records"],
                            });
                          }}
                        />
                      </Suspense>
                    ) : (
                      <div className="space-y-4">
                        {painRecords?.[0] ? (
                          <div className="flex items-center gap-4 p-4 bg-white rounded-lg shadow-sm">
                            <div
                              className={cn(
                                "h-12 w-12 rounded-full flex items-center justify-center font-bold text-xl text-white",
                                painRecords[0].pain_level < 3
                                  ? "bg-green-500"
                                  : painRecords[0].pain_level < 7
                                    ? "bg-orange-500"
                                    : "bg-red-500",
                              )}
                            >
                              {painRecords[0].pain_level}
                            </div>
                            <div>
                              <p className="font-bold text-sm">
                                Última dor sentida: {painRecords[0].body_part}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {format(parseISO(painRecords[0].created_at!), "dd/MM 'às' HH:mm", {
                                  locale: ptBR,
                                })}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-center text-muted-foreground py-4">
                            Nenhum registro de dor ainda.
                          </p>
                        )}
                        <Button
                          className="w-full"
                          variant="outline"
                          onClick={() => setShowPainReg(true)}
                        >
                          Novo Registro
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Tab Exercícios */}
            <TabsContent value="exercises" className="space-y-4">
              <Card className="shadow-lg border-none bg-gradient-to-br from-white to-primary/5">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-xl">
                      <Dumbbell className="h-5 w-5 text-primary" />
                      Sua Missão de Hoje
                    </CardTitle>
                    <CardDescription>
                      {completedTodayCount === (portalExercises?.length || 0) &&
                      (portalExercises?.length || 0) > 0
                        ? "Parabéns! Você completou todos os exercícios de hoje! 🎉"
                        : `${(portalExercises?.length || 0) - completedTodayCount} exercícios restantes para hoje.`}
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-primary">
                      {Math.round(exerciseProgress)}%
                    </p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      Concluído
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoadingPrescriptions ? (
                    <div className="space-y-4">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />
                      ))}
                    </div>
                  ) : portalExercises?.length ? (
                    <div className="space-y-3">
                      {portalExercises.map((p) => {
                        const isCompleted = p.completed_today;
                        return (
                          <div
                            key={p.id}
                            className={cn(
                              "group flex items-center justify-between p-4 rounded-xl border transition-all duration-300",
                              isCompleted
                                ? "bg-emerald-50/50 border-emerald-100 opacity-80"
                                : "bg-white hover:border-primary/30 hover:shadow-md",
                            )}
                          >
                            <div className="flex items-center gap-4">
                              <button
                                onClick={() => {
                                  if (!isCompleted) {
                                    completeExercise.mutate({
                                      assignmentId: p.assignment_id,
                                      data: {
                                        sets_done: p.sets,
                                        reps_done: p.reps,
                                      },
                                    });
                                  }
                                }}
                                className={cn(
                                  "h-10 w-10 rounded-full flex items-center justify-center transition-all duration-500",
                                  isCompleted
                                    ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200"
                                    : "border-2 border-primary/20 text-primary/20 hover:border-primary hover:text-primary",
                                )}
                              >
                                {isCompleted ? (
                                  <CheckCircle2 className="h-6 w-6" />
                                ) : (
                                  <Play className="h-5 w-5 ml-1" />
                                )}
                              </button>
                              <div
                                onClick={() => setSelectedPrescription(p as any)}
                                className="cursor-pointer"
                              >
                                <p
                                  className={cn(
                                    "font-bold transition-all",
                                    isCompleted && "text-muted-foreground line-through",
                                  )}
                                >
                                  {p.name}
                                </p>
                                <div className="flex gap-3 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Activity className="h-3 w-3" /> {p.sets} séries
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Target className="h-3 w-3" /> {p.reps} reps
                                  </span>
                                  {p.frequency && (
                                    <span className="flex items-center gap-1">
                                      <Clock className="h-3 w-3" /> {p.frequency}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {!isCompleted && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={() => setSelectedPrescription(p as any)}
                                >
                                  Ver Aula
                                </Button>
                              )}
                              {isCompleted && (
                                <Badge
                                  variant="outline"
                                  className="bg-emerald-100 text-emerald-700 border-emerald-200"
                                >
                                  Concluído
                                </Badge>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-10 text-center border-2 border-dashed rounded-xl bg-muted/10">
                      <Dumbbell className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-30" />
                      <p className="font-medium text-muted-foreground">
                        Nenhum exercício prescrito
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Aguarde a próxima consulta com seu fisioterapeuta.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab Histórico (Pain Records + Exercises Logs) */}
            <TabsContent value="history" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Histórico de Dor</CardTitle>
                </CardHeader>
                <CardContent>
                  {painRecords?.length ? (
                    <div className="space-y-2">
                      {painRecords.slice(0, 10).map((record) => (
                        <div
                          key={record.id}
                          className="flex items-center justify-between p-3 border-b last:border-0"
                        >
                          <div className="flex items-center gap-3">
                            <Badge variant={record.pain_level > 6 ? "destructive" : "secondary"}>
                              Nota {record.pain_level}
                            </Badge>
                            <div>
                              <p className="text-sm font-medium">{record.body_part}</p>
                              <p className="text-xs text-muted-foreground">
                                {record.pain_type ?? "Geral"}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {format(parseISO(record.created_at!), "dd/MM", {
                              locale: ptBR,
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      Nenhum histórico disponível.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab Gamificação */}
            <TabsContent value="gamification">
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-20">
                    <div className="text-center space-y-4">
                      <Sparkles className="h-12 w-12 text-primary animate-pulse mx-auto" />
                      <p className="text-muted-foreground">Carregando conquistas...</p>
                    </div>
                  </div>
                }
              >
                <PatientGamification patientId={patient.id} />
              </Suspense>
            </TabsContent>

            {/* Tab Notificações */}
            <TabsContent value="notifications" className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  {unreadCount > 0 ? `${unreadCount} não lidas` : "Todas lidas"}
                </h3>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => markAllRead.mutate()}>
                    Marcar todas como lidas
                  </Button>
                )}
              </div>
              {!portalNotifications || portalNotifications.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Bell className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Nenhuma notificação</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {portalNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => !n.read && markRead.mutate(n.id)}
                      className={cn(
                        "p-4 rounded-xl border cursor-pointer transition-colors",
                        n.read
                          ? "bg-muted/30 text-muted-foreground"
                          : "bg-primary/5 border-primary/20 hover:bg-primary/10",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className={cn("text-sm font-medium", !n.read && "text-foreground")}>
                            {n.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(n.created_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                        {!n.read && (
                          <div className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
        {/* Modals/Overlays */}
        {selectedPrescription && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 bg-background/80 flex items-center justify-center">
                <Activity className="h-12 w-12 text-primary animate-pulse" />
              </div>
            }
          >
            <ExercisePlayer
              prescription={{
                id: selectedPrescription.id,
                title: selectedPrescription.exercise.name,
                exercises: [
                  {
                    id: selectedPrescription.exercise.id || selectedPrescription.id,
                    name: selectedPrescription.exercise.name,
                    video_url: selectedPrescription.exercise.video_url,
                    description: selectedPrescription.exercise.description,
                    sets: selectedPrescription.sets,
                    reps: selectedPrescription.reps,
                    duration_seconds: selectedPrescription.exercise.duration_seconds,
                    rest_seconds: selectedPrescription.exercise.rest_seconds,
                    // Map other necessary fields if defaults needed
                  },
                ],
              }}
              patientId={patient.id}
              onExit={() => setSelectedPrescription(null)}
              onComplete={() => {
                queryClient.invalidateQueries({
                  queryKey: ["prescribed-exercises"],
                });
              }}
            />
          </Suspense>
        )}
      </PageContainer>
    </PageLayout>
  );
};

export default PatientPortal;
