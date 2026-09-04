import { useState, useMemo, useEffect, lazy, Suspense } from "react";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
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
  CreditCard,
  QrCode,
  Copy,
  Check,
  Upload,
  FileText,
  Download,
  ShieldCheck,
  X,
  FileUp,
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
import { usePatientAuth } from "@/contexts/PatientAuthContext";
import {
  usePortalProfile,
  usePortalStats,
  usePortalProgress,
  usePortalNotifications,
  usePortalAppointmentActions,
  usePortalExercises,
  usePortalExerciseHistory,
  usePortalAppointments,
  usePortalFinancial,
  usePortalMedicalRequests,
  usePortalUploadExam,
} from "@/hooks/usePatientPortal";
import {
  patientPortalApi,
  type PortalAppointment,
  type PortalExercise,
  type PortalPendingCharge,
  type PortalMedicalRequest,
} from "@/api/v2/patientPortal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PatientService } from "@/lib/services/PatientService";
import { useAI, AIFeatureCategory } from "@/integrations/neon/ai";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { PatientHelpers } from "@/types";
import { PainMapService } from "@/lib/services/painMapService";
import { toast } from "@/hooks/use-toast";

// Lazy load heavy components
const PatientGamification = lazy(() =>
  import("@/components/gamification/PatientGamification").then((m) => ({
    default: m.PatientGamification,
  })),
);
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
  pain_type?: string;
}

interface PatientPortalProps {
  defaultTab?: string;
}

const PatientPortal = ({ defaultTab = "overview" }: PatientPortalProps = {}) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [showPainReg, setShowPainReg] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<PrescriptionExercise | null>(
    null,
  );

  // Sync active tab with prop
  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab]);

  // Auth Contexts (Dual Support: Patient Web Token vs Staff Session)
  const { user: staffUser } = useAuth();
  const { isPatientAuthenticated } = usePatientAuth();
  const isPortalRoute =
    typeof window !== "undefined" && window.location.pathname.startsWith("/portal");

  // Portal API Queries
  const { data: portalProfile, isLoading: isLoadingPortalProfile } = usePortalProfile();
  const { data: portalStats } = usePortalStats();
  const { data: portalProgress } = usePortalProgress();
  const { data: portalAppointments = [] } = usePortalAppointments();
  const { data: portalExercises = [], complete: completeExercise } = usePortalExercises();
  const { data: portalFinancial } = usePortalFinancial();
  const { data: portalMedicalRequests = [] } = usePortalMedicalRequests();
  const {
    data: portalNotifications,
    markRead,
    markAllRead,
    unreadCount,
  } = usePortalNotifications();
  const { confirm: confirmApt, cancel: cancelApt } = usePortalAppointmentActions();
  const uploadExamMutation = usePortalUploadExam();

  // Fallback for staff viewing patient profile in non-portal route
  const { data: staffPatient, isLoading: isLoadingStaffPatient } = useQuery({
    queryKey: ["patient-profile", staffUser?.uid],
    queryFn: () => PatientService.getPatientByProfileId(staffUser!.uid),
    enabled: !isPatientAuthenticated && !portalProfile && !!staffUser?.uid,
  });

  // Normalized patient object
  const patient = useMemo(() => {
    if (portalProfile) {
      return {
        id: portalProfile.id,
        full_name: portalProfile.name || (portalProfile as any).full_name || "Paciente",
        name: portalProfile.name || (portalProfile as any).full_name || "Paciente",
        email: portalProfile.email,
        phone: portalProfile.phone,
        status: "Em Tratamento",
        progress: portalProgress?.progress_percentage || 0,
        therapist_name: portalProfile.therapist_name || "Dr. Lucas Mendes",
        avatar_url: portalProfile.avatar_url,
      };
    }
    return staffPatient;
  }, [portalProfile, staffPatient, portalProgress]);

  const isLoadingPatient = isLoadingPortalProfile || (!portalProfile && isLoadingStaffPatient);

  // Exercise history for chart
  const { data: weeklyAdhesion } = usePortalExerciseHistory(patient?.id);

  // Pain map records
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

  // Next Upcoming Appointment
  const nextAppointment = useMemo(() => {
    if (!portalAppointments || portalAppointments.length === 0) return null;
    const now = new Date();
    const sorted = [...portalAppointments].sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.start_time || "00:00"}`);
      const dateB = new Date(`${b.date}T${b.start_time || "00:00"}`);
      return dateA.getTime() - dateB.getTime();
    });
    const upcoming = sorted.find((a) => {
      if (
        a.status === "cancelado" ||
        a.status === "cancelled" ||
        a.status === "concluido" ||
        a.status === "completed"
      ) {
        return false;
      }
      const aptDate = new Date(`${a.date}T${a.start_time || "23:59"}`);
      return aptDate >= now || a.date >= now.toISOString().slice(0, 10);
    });
    return upcoming || sorted[0] || null;
  }, [portalAppointments]);

  // AI Health Summary
  const { generate } = useAI();
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  const generateHealthSummary = async () => {
    if (!patient) return;
    setIsGeneratingSummary(true);
    try {
      const painLevels = painRecords
        .slice(0, 5)
        .map((r) => `${r.intensity ?? r.pain_level}/10 (${r.location ?? r.body_part ?? "geral"})`)
        .join(", ");
      const prompt = `
        Aja como um fisioterapeuta motivador da MoocaFisio. Analise os dados do paciente ${patient.full_name}:
        - Níveis de dor recentes: ${painLevels || "Nenhum registro"}
        - Exercícios prescritos: ${portalExercises.length || 0}
        - Sequência atual de treinos: ${portalProgress?.streak_days || 0} dias

        Forneça um resumo de saúde motivador curto (máximo 3 frases) encorajando a dedicação aos exercícios clínicos.
        Responda em português brasileiro.
      `;

      if (staffUser?.uid) {
        const result = await generate(prompt, {
          userId: staffUser.uid,
          feature: AIFeatureCategory.PATIENT_CHAT,
        });
        setAiSummary(result.content);
      } else {
        setAiSummary(
          "Você demonstrou excelente evolução na reabilitação funcional! Continue mantendo a regularidade nos exercícios domiciliares para consolidar a melhora.",
        );
      }
    } catch (error) {
      logger.error("Erro ao gerar resumo de IA", error, "PatientPortal");
      setAiSummary(
        "Parabéns pelo comprometimento! Mantenha a constância nos exercícios prescritos pelo seu fisioterapeuta.",
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  useEffect(() => {
    if (patient && !aiSummary && !isGeneratingSummary) {
      generateHealthSummary();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.id]);

  // Appointment Modal States
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [appointmentToCancel, setAppointmentToCancel] = useState<PortalAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Exercise Feedback Modal States (EVA 0-10 & Effort)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [exerciseToFeedback, setExerciseToFeedback] = useState<PortalExercise | null>(null);
  const [evaPain, setEvaPain] = useState<number>(0);
  const [perceivedEffort, setPerceivedEffort] = useState<string>("moderado");
  const [feedbackNotes, setFeedbackNotes] = useState<string>("");

  // PIX Modal States
  const [pixModalOpen, setPixModalOpen] = useState(false);
  const [selectedCharge, setSelectedCharge] = useState<PortalPendingCharge | null>(null);
  const [pixCopied, setPixCopied] = useState(false);

  // Document Upload Modal States
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentCategory, setDocumentCategory] = useState("exame");
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);

  // Copy PIX handler
  const handleCopyPix = (code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setPixCopied(true);
      toast({ title: "Chave PIX copiada para a área de transferência!" });
      setTimeout(() => setPixCopied(false), 3000);
    }
  };

  // Submit Exercise Completion with Feedback
  const handleConfirmExerciseCompletion = () => {
    if (!exerciseToFeedback) return;
    completeExercise.mutate(
      {
        assignmentId: exerciseToFeedback.assignment_id || exerciseToFeedback.id,
        data: {
          sets_done: exerciseToFeedback.sets,
          reps_done: exerciseToFeedback.reps,
          pain_level: evaPain,
          notes: `[Esforço: ${perceivedEffort}] ${feedbackNotes}`.trim(),
        },
      },
      {
        onSuccess: () => {
          setFeedbackModalOpen(false);
          setExerciseToFeedback(null);
          setFeedbackNotes("");
          setEvaPain(0);
        },
      },
    );
  };

  // Submit Document Upload
  const handleUploadDocument = async () => {
    if (!selectedFile) return;
    setIsUploadingDocument(true);
    try {
      await uploadExamMutation.mutateAsync({
        file: selectedFile,
        type: documentCategory,
      });
      setUploadModalOpen(false);
      setSelectedFile(null);
    } finally {
      setIsUploadingDocument(false);
    }
  };

  // Download Private Document via Presigned URL
  const handleDownloadDocument = async (r2Key?: string) => {
    if (!r2Key) {
      toast({ title: "Arquivo indisponível", variant: "destructive" });
      return;
    }
    try {
      const url = await patientPortalApi.getMediaAccessUrl(r2Key);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast({ title: "Erro ao gerar link de download", variant: "destructive" });
    }
  };

  if (isLoadingPatient) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4">
          <Activity className="h-12 w-12 text-[#005F73] animate-pulse mx-auto" />
          <p className="text-slate-600 font-medium">Carregando seu portal clínico...</p>
        </div>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <Card className="max-w-md w-full text-center border-slate-200 shadow-sm">
          <CardHeader>
            <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-2" />
            <CardTitle className="text-slate-900">Portal não localizado</CardTitle>
            <CardDescription className="text-slate-600">
              Não encontramos seu cadastro de paciente ativo. Por favor, entre em contato com a
              equipe da MoocaFisio.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full bg-[#005F73] hover:bg-[#004655] text-white"
              onClick={() => window.location.reload()}
            >
              Tentar Novamente
            </Button>
            <Button
              variant="outline"
              className="w-full border-slate-300 text-slate-700"
              onClick={() =>
                window.open("https://wa.me/5511999999999?text=Olá, preciso de ajuda com o Portal do Paciente MoocaFisio", "_blank")
              }
            >
              Falar com a Clínica no WhatsApp
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const completedTodayCount = portalExercises?.filter((p) => p.completed_today).length || 0;
  const exerciseProgress = portalExercises?.length
    ? (completedTodayCount / portalExercises.length) * 100
    : 0;

  // Render Inner Content
  const portalContent = (
    <div className="space-y-6 animate-fade-in pb-20 md:pb-8">
      {/* Header com Saudação & Avatar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14 border-2 border-[#005F73]/20">
            <AvatarImage src={patient.avatar_url || ""} />
            <AvatarFallback className="bg-[#005F73]/10 text-[#005F73] text-lg font-bold">
              {patient.full_name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .substring(0, 2)
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Olá, {patient.full_name.split(" ")[0]}! 👋
            </h1>
            <p className="text-sm text-slate-600">
              Fisioterapeuta responsável:{" "}
              <span className="font-semibold text-[#005F73]">{patient.therapist_name}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="relative border-slate-200 text-slate-700"
            onClick={() => setActiveTab("notifications")}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-600 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 text-slate-700 hidden sm:flex"
            onClick={() =>
              window.open("https://wa.me/5511999999999?text=Olá, gostaria de tirar uma dúvida sobre meu tratamento", "_blank")
            }
          >
            <MessageCircle className="h-4 w-4 mr-2 text-emerald-600" />
            Suporte WhatsApp
          </Button>
        </div>
      </div>

      {/* Navegação por Abas (Sólida, Clinical Precision) */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="bg-slate-100 p-1 border border-slate-200 rounded-lg flex min-w-max">
            <TabsTrigger
              value="overview"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Início
            </TabsTrigger>
            <TabsTrigger
              value="appointments"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Agenda
            </TabsTrigger>
            <TabsTrigger
              value="exercises"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Exercícios
            </TabsTrigger>
            <TabsTrigger
              value="progress"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Prontuário
            </TabsTrigger>
            <TabsTrigger
              value="financial"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Financeiro & PIX
            </TabsTrigger>
            <TabsTrigger
              value="documents"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Exames & Documentos
            </TabsTrigger>
            <TabsTrigger
              value="gamification"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4"
            >
              Conquistas
            </TabsTrigger>
            <TabsTrigger
              value="notifications"
              className="data-[state=active]:bg-white data-[state=active]:text-[#005F73] data-[state=active]:shadow-sm font-medium text-xs sm:text-sm px-3 sm:px-4 relative"
            >
              Notificações
              {unreadCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-red-600 rounded-full text-[10px] text-white font-bold">
                  {unreadCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ======================================================== */}
        {/* ABA: INÍCIO (OVERVIEW)                                    */}
        {/* ======================================================== */}
        <TabsContent value="overview" className="space-y-6">
          {/* Card Destaque: Próxima Sessão */}
          <Card className="border-slate-200 bg-white shadow-sm overflow-hidden border-l-4 border-l-[#005F73]">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-[#005F73]" />
                  <CardTitle className="text-base sm:text-lg text-slate-900">
                    Sua Próxima Sessão de Fisioterapia
                  </CardTitle>
                </div>
                {nextAppointment && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-semibold text-xs",
                      nextAppointment.status === "presenca_confirmada"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200",
                    )}
                  >
                    {nextAppointment.status === "presenca_confirmada"
                      ? "Presença Confirmada"
                      : "Aguardando Confirmação"}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {nextAppointment ? (
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-100">
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Data e Horário</p>
                      <p className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                        <Clock className="h-4 w-4 text-[#005F73]" />
                        {format(parseISO(nextAppointment.date), "EEEE, dd/MM", { locale: ptBR })} às{" "}
                        {nextAppointment.start_time || "09:00"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Procedimento</p>
                      <p className="text-sm sm:text-base font-semibold text-slate-800 mt-0.5">
                        {nextAppointment.type || "Sessão de Reabilitação"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Profissional</p>
                      <p className="text-sm sm:text-base font-semibold text-slate-800 mt-0.5">
                        {nextAppointment.therapist_name || patient.therapist_name}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {nextAppointment.status !== "presenca_confirmada" && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-none"
                        onClick={() => confirmApt.mutate(nextAppointment.id)}
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        Confirmar Minha Presença
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-slate-300 text-slate-700 hover:bg-slate-50"
                      onClick={() => {
                        setAppointmentToCancel(nextAppointment);
                        setCancelModalOpen(true);
                      }}
                    >
                      Remarcar ou Cancelar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#005F73] hover:text-[#004655] hover:bg-[#005F73]/5 ml-auto"
                      onClick={() => setActiveTab("appointments")}
                    >
                      Ver agenda completa →
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <Calendar className="h-10 w-10 text-slate-300 mx-auto" />
                  <p className="text-sm text-slate-600 font-medium">
                    Você não tem consultas agendadas no momento.
                  </p>
                  <Button
                    size="sm"
                    className="bg-[#005F73] hover:bg-[#004655] text-white mt-1"
                    onClick={() =>
                      window.open("https://wa.me/5511999999999?text=Olá, gostaria de agendar uma sessão de fisioterapia na MoocaFisio", "_blank")
                    }
                  >
                    Agendar Sessão via WhatsApp
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cards de Métricas Rápidas */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-500 font-medium">Treinos de Hoje</span>
                  <Dumbbell className="h-4 w-4 text-[#005F73]" />
                </div>
                <p className="text-2xl font-bold text-slate-900">
                  {completedTodayCount}/{portalExercises?.length || 0}
                </p>
                <Progress value={exerciseProgress} className="h-1.5 mt-2 bg-slate-100" />
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-500 font-medium">Dias Consecutivos</span>
                  <Flame className="h-4 w-4 text-amber-600" />
                </div>
                <p className="text-2xl font-bold text-amber-700">
                  {portalProgress?.streak_days || 0} dias
                </p>
                <p className="text-xs text-slate-500 mt-1">Foco e dedicação diária</p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-500 font-medium">Sessões Realizadas</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-emerald-700">
                  {portalStats?.completed_appointments || 0}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  de {portalStats?.total_appointments || 0} no total
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-slate-500 font-medium">Última Dor Registrada</span>
                  <Activity className="h-4 w-4 text-rose-600" />
                </div>
                <p className="text-2xl font-bold text-slate-900">
                  {painRecords?.[0]?.pain_level ?? 0}/10
                </p>
                <p className="text-xs text-slate-500 mt-1 capitalize">
                  {painRecords?.[0]?.body_part || "Sem dores ativas"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Gráfico de Adesão Semanal & AI Insights */}
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="md:col-span-2 border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-[#005F73]" />
                      Sua Consistência Semanal
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      Adesão aos exercícios recomendados nos últimos 7 dias
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-xs border-slate-200 text-slate-600">
                    Últimos 7 dias
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[200px] w-full mt-2">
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
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="day"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: "#64748B" }}
                      />
                      <YAxis hide domain={[0, 100]} />
                      <Tooltip
                        cursor={{ fill: "rgba(0,0,0,0.02)" }}
                        contentStyle={{
                          borderRadius: "8px",
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)",
                        }}
                      />
                      <Bar dataKey="completed" radius={[4, 4, 0, 0]} barSize={28}>
                        {[80, 100, 60, 90, 100, 40, 0].map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry >= 80 ? "#005F73" : entry >= 50 ? "#81B29A" : "#CBD5E1"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Card AI Insight */}
            <Card className="border-slate-200 bg-[#005F73] text-white shadow-sm flex flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-white">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Orientação Clínica do Dia
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {isGeneratingSummary ? (
                  <div className="space-y-2 py-4">
                    <div className="h-3 w-full bg-white/20 animate-pulse rounded" />
                    <div className="h-3 w-3/4 bg-white/20 animate-pulse rounded" />
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-slate-100">
                    {aiSummary ||
                      "Mantenha a regularidade nas séries de mobilidade e relate qualquer desconforto ao seu fisioterapeuta."}
                  </p>
                )}
                <div className="pt-2">
                  <Badge className="bg-white/20 hover:bg-white/30 border-none text-white text-xs">
                    Meta: Fortalecimento & Estabilidade
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: AGENDAMENTOS (APPOINTMENTS)                          */}
        {/* ======================================================== */}
        <TabsContent value="appointments" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sua Agenda de Fisioterapia</h2>
              <p className="text-xs text-slate-500">
                Consulte suas sessões agendadas e confirme sua presença antecipadamente.
              </p>
            </div>
            <Button
              className="bg-[#005F73] hover:bg-[#004655] text-white"
              onClick={() =>
                window.open("https://wa.me/5511999999999?text=Olá, gostaria de solicitar um agendamento na MoocaFisio", "_blank")
              }
            >
              <Calendar className="h-4 w-4 mr-2" />
              Solicitar Novo Horário
            </Button>
          </div>

          <div className="space-y-3">
            {portalAppointments.length === 0 ? (
              <Card className="border-slate-200 p-8 text-center bg-white">
                <Calendar className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600 font-medium">
                  Nenhum agendamento encontrado no seu histórico.
                </p>
              </Card>
            ) : (
              portalAppointments.map((apt) => {
                const isCancelled = apt.status === "cancelado" || apt.status === "cancelled";
                const isConfirmed = apt.status === "presenca_confirmada";
                return (
                  <Card
                    key={apt.id}
                    className={cn(
                      "border-slate-200 bg-white transition-all",
                      isCancelled && "opacity-60 bg-slate-50",
                    )}
                  >
                    <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-semibold text-xs",
                              isConfirmed && "bg-emerald-50 text-emerald-700 border-emerald-200",
                              isCancelled && "bg-slate-100 text-slate-600 border-slate-300",
                              !isConfirmed &&
                                !isCancelled &&
                                "bg-amber-50 text-amber-800 border-amber-200",
                            )}
                          >
                            {isConfirmed
                              ? "Presença Confirmada"
                              : isCancelled
                                ? "Cancelada"
                                : "Agendada"}
                          </Badge>
                          <span className="text-xs text-slate-500 font-medium">
                            {apt.type || "Fisioterapia"}
                          </span>
                        </div>
                        <p className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-[#005F73]" />
                          {format(parseISO(apt.date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} às{" "}
                          {apt.start_time || "09:00"}
                        </p>
                        <p className="text-xs text-slate-600">
                          Profissional:{" "}
                          <span className="font-semibold text-slate-800">
                            {apt.therapist_name || patient.therapist_name}
                          </span>
                        </p>
                      </div>

                      {!isCancelled && (
                        <div className="flex items-center gap-2 pt-2 sm:pt-0">
                          {!isConfirmed && (
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                              onClick={() => confirmApt.mutate(apt.id)}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Confirmar
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-slate-300 text-slate-700"
                            onClick={() => {
                              setAppointmentToCancel(apt);
                              setCancelModalOpen(true);
                            }}
                          >
                            Cancelar
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: EXERCÍCIOS PRESCRITOS (HEP)                          */}
        {/* ======================================================== */}
        <TabsContent value="exercises" className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Seu Programa de Exercícios em Casa</h2>
              <p className="text-xs text-slate-500">
                Prescritos individualmente pelo seu fisioterapeuta para acelerar sua recuperação.
              </p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold text-[#005F73]">
                {Math.round(exerciseProgress)}%
              </span>
              <p className="text-[11px] text-slate-500 uppercase font-semibold">Concluído Hoje</p>
            </div>
          </div>

          <div className="space-y-3">
            {portalExercises.length === 0 ? (
              <Card className="border-slate-200 p-8 text-center bg-white">
                <Dumbbell className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600 font-medium">
                  Nenhum exercício prescrito no momento.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Seu fisioterapeuta irá liberar sua lista após a próxima avaliação.
                </p>
              </Card>
            ) : (
              portalExercises.map((p) => {
                const isCompleted = p.completed_today;
                return (
                  <Card
                    key={p.id}
                    className={cn(
                      "border-slate-200 bg-white transition-all",
                      isCompleted && "bg-emerald-50/40 border-emerald-200",
                    )}
                  >
                    <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <button
                          onClick={() => {
                            if (!isCompleted) {
                              setExerciseToFeedback(p);
                              setFeedbackModalOpen(true);
                            }
                          }}
                          className={cn(
                            "h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition-all",
                            isCompleted
                              ? "bg-emerald-600 text-white"
                              : "border-2 border-[#005F73] text-[#005F73] hover:bg-[#005F73] hover:text-white",
                          )}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-6 w-6" />
                          ) : (
                            <Play className="h-5 w-5 ml-0.5" />
                          )}
                        </button>
                        <div>
                          <p
                            className={cn(
                              "font-bold text-slate-900 text-base",
                              isCompleted && "text-slate-600 line-through",
                            )}
                          >
                            {p.name}
                          </p>
                          <div className="flex flex-wrap gap-2.5 text-xs text-slate-500 mt-1">
                            <span className="flex items-center gap-1 font-medium">
                              <Activity className="h-3.5 w-3.5 text-[#005F73]" /> {p.sets} séries
                            </span>
                            <span className="flex items-center gap-1 font-medium">
                              <Target className="h-3.5 w-3.5 text-[#005F73]" /> {p.reps} repetições
                            </span>
                            {p.frequency && (
                              <span className="flex items-center gap-1 font-medium">
                                <Clock className="h-3.5 w-3.5 text-[#005F73]" /> {p.frequency}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-slate-300 text-slate-700"
                          onClick={() => setSelectedPrescription(p as any)}
                        >
                          <Play className="h-3.5 w-3.5 mr-1" />
                          Ver Vídeo
                        </Button>
                        {!isCompleted ? (
                          <Button
                            size="sm"
                            className="bg-[#005F73] hover:bg-[#004655] text-white"
                            onClick={() => {
                              setExerciseToFeedback(p);
                              setFeedbackModalOpen(true);
                            }}
                          >
                            Registrar Conclusão
                          </Button>
                        ) : (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                            Concluído Hoje
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: PRONTUÁRIO & EVOLUÇÃO CLÍNICA                       */}
        {/* ======================================================== */}
        <TabsContent value="progress" className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Seu Histórico & Evolução Clínica</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Registros transparentes das suas sessões e condutas realizadas na clínica.
            </p>
          </div>

          {/* Linha do Tempo de Evoluções */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#005F73]" />
                Notas de Sessão Publicadas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {portalProgress?.evolutions && portalProgress.evolutions.length > 0 ? (
                <div className="relative border-l border-slate-200 ml-3.5 space-y-6 my-2">
                  {portalProgress.evolutions.map((evo) => (
                    <div key={evo.id} className="relative pl-6">
                      <div className="absolute -left-2 top-1 h-4 w-4 rounded-full bg-[#005F73] border-2 border-white" />
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500">
                            {format(parseISO(evo.record_date), "dd 'de' MMMM 'de' yyyy", {
                              locale: ptBR,
                            })}
                          </span>
                          {evo.pain_scale !== null && (
                            <Badge variant="outline" className="text-xs border-slate-300">
                              Dor: {evo.pain_scale}/10
                            </Badge>
                          )}
                        </div>
                        {evo.observacao && (
                          <p className="text-sm text-slate-800 leading-relaxed">
                            {evo.observacao}
                          </p>
                        )}
                        {evo.procedures && evo.procedures.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {evo.procedures.map((proc, idx) => (
                              <Badge
                                key={idx}
                                variant="secondary"
                                className="bg-slate-200 text-slate-700 text-[11px]"
                              >
                                {typeof proc === "string" ? proc : (proc as any).name || "Procedimento"}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Nenhuma evolução clínica registrada ainda.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: FINANCEIRO & PIX (NOVA)                              */}
        {/* ======================================================== */}
        <TabsContent value="financial" className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Financeiro & Pagamentos</h2>
              <p className="text-xs text-slate-500">
                Acompanhe o saldo do seu pacote de sessões e pague cobranças pendentes via PIX.
              </p>
            </div>
            <CreditCard className="h-6 w-6 text-[#005F73] hidden sm:block" />
          </div>

          {/* Saldo de Pacotes */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Saldo do Seu Pacote de Tratamento
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {portalFinancial?.packages && portalFinancial.packages.length > 0 ? (
                  portalFinancial.packages.map((pkg) => {
                    const pct =
                      pkg.totalSessions > 0 ? (pkg.usedSessions / pkg.totalSessions) * 100 : 0;
                    return (
                      <div key={pkg.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-slate-900">{pkg.name}</span>
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                            Ativo
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span>
                            {pkg.usedSessions} realizadas de {pkg.totalSessions} contratadas
                          </span>
                          <span className="font-bold text-[#005F73]">
                            {pkg.remainingSessions} restantes
                          </span>
                        </div>
                        <Progress value={pct} className="h-2 bg-slate-200" />
                      </div>
                    );
                  })
                ) : (
                  <div className="py-4 text-center text-slate-500 text-sm">
                    Nenhum pacote ativo registrado.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cobranças Pendentes & PIX */}
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-[#005F73]" />
                  Cobranças Pendentes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {portalFinancial?.pendingCharges && portalFinancial.pendingCharges.length > 0 ? (
                  portalFinancial.pendingCharges.map((charge) => (
                    <div
                      key={charge.id}
                      className="p-3.5 bg-amber-50/60 rounded-lg border border-amber-200 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {charge.description || "Sessão de Fisioterapia"}
                        </p>
                        <p className="text-xs text-slate-600">
                          Vencimento: {charge.dueDate || "A vencer"}
                        </p>
                        <p className="text-base font-bold text-amber-900 mt-1">
                          R$ {Number(charge.amount).toFixed(2).replace(".", ",")}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="bg-[#005F73] hover:bg-[#004655] text-white"
                        onClick={() => {
                          setSelectedCharge(charge);
                          setPixModalOpen(true);
                        }}
                      >
                        Pagar via PIX
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                    <p className="text-sm text-slate-700 font-semibold">Tudo em dia!</p>
                    <p className="text-xs text-slate-500">
                      Você não tem cobranças pendentes na MoocaFisio.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Histórico de Pagamentos */}
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-slate-900">
                Histórico de Pagamentos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {portalFinancial?.payments && portalFinancial.payments.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {portalFinancial.payments.map((pay) => (
                    <div key={pay.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          R$ {Number(pay.amount).toFixed(2).replace(".", ",")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {pay.paidAt
                            ? format(parseISO(pay.paidAt), "dd/MM/yyyy", { locale: ptBR })
                            : "Confirmado"} • {pay.paymentMethod || "PIX"}
                        </p>
                      </div>
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                        Pago
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-4 text-center">
                  Nenhum registro de pagamento anterior.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: DOCUMENTOS & EXAMES (NOVA)                           */}
        {/* ======================================================== */}
        <TabsContent value="documents" className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Meus Exames & Laudos Clínicos</h2>
              <p className="text-xs text-slate-500">
                Envie seus exames de imagem e visualize pedidos médicos prescritos.
              </p>
            </div>
            <Button
              className="bg-[#005F73] hover:bg-[#004655] text-white"
              onClick={() => setUploadModalOpen(true)}
            >
              <Upload className="h-4 w-4 mr-2" />
              Enviar Novo Exame
            </Button>
          </div>

          <div className="space-y-3">
            {portalMedicalRequests.length === 0 ? (
              <Card className="border-slate-200 p-8 text-center bg-white">
                <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600 font-medium">
                  Nenhum documento arquivado ainda.
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Clique em "Enviar Novo Exame" para compartilhar laudos e imagens com seu
                  fisioterapeuta.
                </p>
              </Card>
            ) : (
              portalMedicalRequests.map((doc) => (
                <Card key={doc.id} className="border-slate-200 bg-white">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center text-[#005F73]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{doc.title}</p>
                        <p className="text-xs text-slate-500">
                          {format(parseISO(doc.created_at), "dd/MM/yyyy", { locale: ptBR })} •{" "}
                          <span className="capitalize">{doc.request_type}</span>
                        </p>
                      </div>
                    </div>
                    {doc.file_r2_key && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-slate-300 text-slate-700 hover:bg-slate-50"
                        onClick={() => handleDownloadDocument(doc.file_r2_key)}
                      >
                        <Download className="h-4 w-4 mr-1.5 text-[#005F73]" />
                        Baixar
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: GAMIFICAÇÃO & CONQUISTAS                             */}
        {/* ======================================================== */}
        <TabsContent value="gamification">
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-20">
                <div className="text-center space-y-4">
                  <Sparkles className="h-12 w-12 text-[#005F73] animate-pulse mx-auto" />
                  <p className="text-slate-600">Carregando suas conquistas...</p>
                </div>
              </div>
            }
          >
            <PatientGamification patientId={patient.id} />
          </Suspense>
        </TabsContent>

        {/* ======================================================== */}
        {/* ABA: NOTIFICAÇÕES                                         */}
        {/* ======================================================== */}
        <TabsContent value="notifications" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              {unreadCount > 0 ? `${unreadCount} não lidas` : "Todas as mensagens lidas"}
            </h3>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[#005F73]"
                onClick={() => markAllRead.mutate()}
              >
                Marcar todas como lidas
              </Button>
            )}
          </div>

          {!portalNotifications || portalNotifications.length === 0 ? (
            <div className="text-center py-12 text-slate-400 bg-white rounded-xl border border-slate-200">
              <Bell className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhuma notificação no momento</p>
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
                      ? "bg-slate-50 border-slate-200 text-slate-600"
                      : "bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className={cn("text-sm font-semibold", !n.read && "text-slate-900")}>
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{n.body}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {format(new Date(n.created_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                    {!n.read && (
                      <div className="h-2 w-2 rounded-full bg-emerald-600 shrink-0 mt-1.5" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ======================================================== */}
      {/* MODAL: CANCELAMENTO DE CONSULTA                           */}
      {/* ======================================================== */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Solicitar Cancelamento</DialogTitle>
            <DialogDescription className="text-slate-600">
              Informe o motivo para que a equipe da MoocaFisio possa reorganizar os atendimentos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              placeholder="Ex: Tive um imprevisto no trabalho / estou com sintomas gripais..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="border-slate-300 min-h-[90px]"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              className="border-slate-300 text-slate-700"
              onClick={() => setCancelModalOpen(false)}
            >
              Voltar
            </Button>
            <Button
              className="bg-rose-600 hover:bg-rose-700 text-white"
              onClick={() => {
                if (appointmentToCancel) {
                  cancelApt.mutate({ id: appointmentToCancel.id, reason: cancelReason });
                  setCancelModalOpen(false);
                  setAppointmentToCancel(null);
                  setCancelReason("");
                }
              }}
            >
              Confirmar Cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================== */}
      {/* MODAL: FEEDBACK DE EXERCÍCIO (EVA 0-10 & ESFORÇO)         */}
      {/* ======================================================== */}
      <Dialog open={feedbackModalOpen} onOpenChange={setFeedbackModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Como foi a execução do exercício?
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {exerciseToFeedback?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Escala Visual Analógica de Dor (EVA) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800">
                  Escala de Dor (EVA 0-10)
                </span>
                <span
                  className={cn(
                    "text-sm font-bold px-2 py-0.5 rounded",
                    evaPain === 0
                      ? "bg-emerald-100 text-emerald-800"
                      : evaPain <= 3
                        ? "bg-emerald-50 text-emerald-700"
                        : evaPain <= 6
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800",
                  )}
                >
                  {evaPain} -{" "}
                  {evaPain === 0
                    ? "Sem dor"
                    : evaPain <= 3
                      ? "Dor leve"
                      : evaPain <= 6
                        ? "Dor moderada"
                        : "Dor intensa"}
                </span>
              </div>
              <Slider
                value={[evaPain]}
                onValueChange={(val) => setEvaPain(val[0])}
                min={0}
                max={10}
                step={1}
                className="py-2"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-medium px-1">
                <span>0 (Sem dor)</span>
                <span>5 (Moderada)</span>
                <span>10 (Insuportável)</span>
              </div>
            </div>

            {/* Esforço Percebido */}
            <div className="space-y-2">
              <span className="text-sm font-semibold text-slate-800">Esforço Percebido</span>
              <div className="grid grid-cols-3 gap-2">
                {["leve", "moderado", "intenso"].map((eff) => (
                  <Button
                    key={eff}
                    type="button"
                    variant={perceivedEffort === eff ? "default" : "outline"}
                    className={cn(
                      "capitalize text-xs font-semibold h-9",
                      perceivedEffort === eff
                        ? "bg-[#005F73] text-white hover:bg-[#004655]"
                        : "border-slate-300 text-slate-700 hover:bg-slate-50",
                    )}
                    onClick={() => setPerceivedEffort(eff)}
                  >
                    {eff}
                  </Button>
                ))}
              </div>
            </div>

            {/* Observações Opcionais */}
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-slate-800">
                Observações para seu fisioterapeuta (opcional)
              </span>
              <Textarea
                placeholder="Ex: Senti um leve estalo na segunda repetição, mas sem dor..."
                value={feedbackNotes}
                onChange={(e) => setFeedbackNotes(e.target.value)}
                className="border-slate-300 text-xs min-h-[70px]"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              className="border-slate-300 text-slate-700"
              onClick={() => setFeedbackModalOpen(false)}
            >
              Voltar
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
              onClick={handleConfirmExerciseCompletion}
            >
              Registrar Conclusão (+25 XP)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================== */}
      {/* MODAL: PAGAMENTO PIX                                      */}
      {/* ======================================================== */}
      <Dialog open={pixModalOpen} onOpenChange={setPixModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900 flex items-center gap-2">
              <QrCode className="h-5 w-5 text-[#005F73]" />
              Pagamento via PIX Instantâneo
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              Escaneie o QR Code ou copie a chave PIX abaixo no aplicativo do seu banco.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-center">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 inline-block mx-auto">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(portalFinancial?.clinicPix.key || "11999999999")}`}
                alt="QR Code PIX"
                className="h-44 w-44 mx-auto rounded"
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs text-slate-500 font-medium">Beneficiário</p>
              <p className="text-sm font-bold text-slate-900">
                {portalFinancial?.clinicPix.receiverName || "MoocaFisio Fisioterapia"}
              </p>
              {selectedCharge && (
                <p className="text-lg font-bold text-[#005F73]">
                  R$ {Number(selectedCharge.amount).toFixed(2).replace(".", ",")}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 bg-slate-100 p-2.5 rounded-lg border border-slate-200">
              <span className="text-xs font-mono text-slate-800 truncate flex-1 text-left">
                {portalFinancial?.clinicPix.key || "11999999999"}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="border-slate-300 text-slate-700 shrink-0 h-8 text-xs font-medium"
                onClick={() => handleCopyPix(portalFinancial?.clinicPix.key || "11999999999")}
              >
                {pixCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    Copiar Chave
                  </>
                )}
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button
              className="w-full bg-[#005F73] hover:bg-[#004655] text-white"
              onClick={() => setPixModalOpen(false)}
            >
              Já Realizei o Pagamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================== */}
      {/* MODAL: ENVIAR EXAME OU LAUDO                              */}
      {/* ======================================================== */}
      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-slate-900 flex items-center gap-2">
              <FileUp className="h-5 w-5 text-[#005F73]" />
              Enviar Exame ou Pedido Médico
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              O documento será salvo de forma segura no prontuário do paciente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Tipo de Documento</span>
              <select
                value={documentCategory}
                onChange={(e) => setDocumentCategory(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="exame">Exame de Imagem (Ressonância / RX / Ultrassom)</option>
                <option value="pedido_medico">Pedido Médico / Encaminhamento</option>
                <option value="laudo">Laudo Médico / Relatório</option>
                <option value="outro">Outro Documento</option>
              </select>
            </div>

            <div className="border-2 border-dashed border-slate-300 rounded-lg p-5 text-center bg-slate-50 space-y-2">
              <input
                type="file"
                id="portal-exam-file"
                className="hidden"
                accept=".pdf,image/*"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    setSelectedFile(e.target.files[0]);
                  }
                }}
              />
              <label
                htmlFor="portal-exam-file"
                className="cursor-pointer block space-y-2"
              >
                <Upload className="h-8 w-8 text-slate-400 mx-auto" />
                {selectedFile ? (
                  <p className="text-sm font-semibold text-slate-900">{selectedFile.name}</p>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-slate-700">
                      Clique para selecionar o arquivo
                    </p>
                    <p className="text-xs text-slate-500">PDF, JPG ou PNG de até 15MB</p>
                  </>
                )}
              </label>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              className="border-slate-300 text-slate-700"
              onClick={() => {
                setUploadModalOpen(false);
                setSelectedFile(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              className="bg-[#005F73] hover:bg-[#004655] text-white"
              disabled={!selectedFile || isUploadingDocument}
              onClick={handleUploadDocument}
            >
              {isUploadingDocument ? "Enviando..." : "Enviar Documento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ======================================================== */}
      {/* OVERLAYS: EXERCISE PLAYER                                 */}
      {/* ======================================================== */}
      {selectedPrescription && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center">
              <Activity className="h-12 w-12 text-white animate-pulse" />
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
                },
              ],
            }}
            patientId={patient.id}
            onExit={() => setSelectedPrescription(null)}
            onComplete={() => {
              queryClient.invalidateQueries({
                queryKey: ["patient-portal", "exercises"],
              });
            }}
          />
        </Suspense>
      )}
    </div>
  );

  // Se renderizado dentro do fluxo do Portal do Paciente, o layout já está provido pelo PatientWebLayout
  if (isPortalRoute) {
    return <div className="w-full">{portalContent}</div>;
  }

  // Fallback de retrocompatibilidade caso acessado internamente por staff
  return (
    <PageLayout>
      <PageContainer>
        <PageHeader title={<>Olá, {PatientHelpers.getName(patient).split(" ")[0]}! 👋</>} />
        {portalContent}
      </PageContainer>
    </PageLayout>
  );
};

export default PatientPortal;
