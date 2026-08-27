import { useQuery } from "@tanstack/react-query";
import { differenceInMinutes, differenceInYears, format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Edit,
  FileText,
  Loader2,
  MessageCircle,
  Phone,
  Play,
  Save,
  Trash2,
  User,
  UserCog,
  GraduationCap,
  X,
} from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { appointmentsApi } from "@/api/v2";
import { toLocalYMD } from "@/lib/date-utils";
import { prefetchRoute, RouteKeys } from "@/lib/routing/routePrefetch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useAppointmentActions } from "@/hooks/useAppointmentActions";
import { useUpdateAppointment } from "@/hooks/useAppointments";
import { useScheduleSettings } from "@/hooks/useScheduleSettings";
import { useStatusConfig } from "@/hooks/useStatusConfig";
import { formatTherapistLabel, THERAPIST_PLACEHOLDER, useTherapists } from "@/hooks/useTherapists";
import { useInterns, INTERN_SELECT_NONE, INTERN_PLACEHOLDER } from "@/hooks/useInterns";
import { cn } from "@/lib/utils";
import { PatientService } from "@/services/patientService";
import type { Appointment, AppointmentBase, AppointmentStatus } from "@/types/appointment";
import { checkAppointmentConflict, formatTimeRange } from "@/utils/appointmentValidation";
import { parseResponseDate } from "@/utils/dateUtils";

interface AppointmentQuickEditModalProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

// Status que permitem iniciar atendimento
const STARTABLE_STATUSES: Set<AppointmentStatus> = new Set([
  "presenca_confirmada",
  "agendado",
  "avaliacao",
]);

// Opções de duração padronizadas
const DURATION_OPTIONS = [30, 45, 60, 90, 120];

const DEFAULT_CANCELLATION_RULES = {
  min_hours_before: 24,
  max_cancellations_month: 3,
  charge_late_cancellation: false,
  late_cancellation_fee: 0,
};

interface PatientDetails {
  phone?: string;
  birthDate?: string;
}

interface FormData {
  appointment_date: string;
  appointment_time: string;
  duration: number;
  status: AppointmentStatus;
  notes: string;
  therapist_id: string;
  intern_id: string;
}

export const AppointmentQuickEditModal: React.FC<AppointmentQuickEditModalProps> = ({
  appointment,
  open,
  onOpenChange,
  onDeleted: _onDeleted,
}) => {
  const navigate = useNavigate();

  const { cancelAppointment, isCanceling } = useAppointmentActions();
  const { cancellationRules } = useScheduleSettings();
  const { statusConfig: appointmentStatusConfig, allStatuses } = useStatusConfig();
  const { mutateAsync: updateAppointment, isPending: isSaving } = useUpdateAppointment();

  // States
  const [isEditing, setIsEditing] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [patientDetails, setPatientDetails] = useState<PatientDetails | null>(null);
  const { therapists } = useTherapists();
  const { interns } = useInterns();
  const [formData, setFormData] = useState<FormData>({
    appointment_date: "",
    appointment_time: "",
    duration: 60,
    status: "agendado",
    notes: "",
    therapist_id: "",
    intern_id: "",
  });

  const prevAppointmentIdRef = useRef<string | null>(null);

  // Query para buscar agendamentos (verificação de conflitos)
  const { data: appointments = [] } = useQuery<AppointmentBase[]>({
    queryKey: ["appointments-for-conflict", open, appointment?.date],
    queryFn: async () => {
      if (!appointment?.date) return [];
      const appointmentDate = toLocalYMD(appointment.date);
      const responses = await Promise.all(
        ["agendado", "presenca_confirmada", "atendido"].map((status) =>
          appointmentsApi.list({
            dateFrom: appointmentDate,
            dateTo: appointmentDate,
            status,
            limit: 500,
          }),
        ),
      );

      return responses.flatMap((response) =>
        (response.data ?? []).map(
          (data) =>
            ({
              id: data.id,
              patientId: data.patient_id,
              patientName: data.patient_name || "Desconhecido",
              date: data.date ? new Date(data.date) : new Date(),
              time: data.start_time || "00:00",
              duration:
                data.start_time && data.end_time
                  ? differenceInMinutes(
                      new Date(`1970-01-01T${data.end_time}`),
                      new Date(`1970-01-01T${data.start_time}`),
                    )
                  : 60,
              status: (data.status as AppointmentStatus) || "agendado",
              therapistId: data.therapist_id,
            }) as AppointmentBase,
        ),
      );
    },
    staleTime: 30000,
    enabled: open && !!appointment?.date,
  });

  const { data: patientMonthCancellations = 0, isLoading: isLoadingPatientMonthCancellations } =
    useQuery<number>({
      queryKey: [
        "patient-cancellations-month",
        appointment?.patientId,
        formData.appointment_date,
        open,
      ],
      queryFn: async () => {
        if (!appointment?.patientId || !formData.appointment_date) return 0;

        const targetDate = parseResponseDate(formData.appointment_date);
        const monthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
        const monthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0);
        const monthStartStr = format(monthStart, "yyyy-MM-dd");
        const monthEndStr = format(monthEnd, "yyyy-MM-dd");

        const response = await appointmentsApi.list({
          patientId: appointment.patientId,
          limit: 500,
        });

        return (response.data ?? []).filter((data) => {
          const status = String(data.status || "").toLowerCase();
          if (status !== "cancelado" && status !== "cancelled") return false;
          const appointmentDate = String(data.date || "").slice(0, 10);
          return appointmentDate >= monthStartStr && appointmentDate <= monthEndStr;
        }).length;
      },
      staleTime: 30000,
      enabled: open && !!appointment?.patientId && !!formData.appointment_date,
    });

  // Carregar detalhes do paciente
  useEffect(() => {
    if (appointment?.patientId && open) {
      PatientService.getPatientById(appointment.patientId)
        .then(({ data }) => {
          if (data) {
            setPatientDetails({
              phone: (data as { phone?: string | null }).phone || undefined,
              birthDate: (data as { birth_date?: string | null }).birth_date || undefined,
            });
          }
        })
        .catch(() => {
          setPatientDetails(null);
        });
    }
  }, [appointment?.patientId, open]);

  // Inicializar formulário quando o agendamento mudar
  useEffect(() => {
    if (appointment) {
      const isDifferentAppointment = appointment.id !== prevAppointmentIdRef.current;
      prevAppointmentIdRef.current = appointment.id;

      if (isDifferentAppointment || (!isEditing && !isSaving)) {
        const dateStr =
          appointment.date instanceof Date
            ? format(appointment.date, "yyyy-MM-dd")
            : String(appointment.date);

        const aptWithTherapist = appointment as Appointment & {
          therapist_id?: string;
          intern_id?: string;
        };

        setFormData({
          appointment_date: dateStr,
          appointment_time: appointment.time,
          duration: appointment.duration || 60,
          status: appointment.status as AppointmentStatus,
          notes: appointment.notes || "",
          therapist_id: aptWithTherapist.therapist_id || "",
          intern_id: aptWithTherapist.intern_id || appointment.internId || "",
        });

        if (isDifferentAppointment) {
          setIsEditing(false);
          setConflictError(null);
        }
      }
    }
  }, [appointment, isEditing, isSaving]);

  // Verificar conflitos durante edição
  useEffect(() => {
    if (isEditing && formData.appointment_date && formData.appointment_time) {
      const result = checkAppointmentConflict({
        date: new Date(formData.appointment_date + "T00:00:00"),
        time: formData.appointment_time,
        duration: formData.duration,
        excludeId: appointment?.id,
        therapistId: formData.therapist_id,
        appointments: appointments,
      });

      setConflictError(
        result.hasConflict
          ? `Conflito com agendamento de ${result.conflictingAppointment?.patientName || "outro paciente"}`
          : null,
      );
    }
  }, [
    formData.appointment_date,
    formData.appointment_time,
    formData.duration,
    isEditing,
    appointment?.id,
    appointments,
  ]);

  // Calculos memoizados
  const patientAge = useMemo(() => {
    if (patientDetails?.birthDate) {
      try {
        return differenceInYears(new Date(), parseISO(patientDetails.birthDate));
      } catch {
        return null;
      }
    }
    return null;
  }, [patientDetails?.birthDate]);

  const canStartAttendance = useMemo(
    () => STARTABLE_STATUSES.has(formData.status),
    [formData.status],
  );

  const dateFormatted = useMemo(
    () =>
      formData.appointment_date
        ? format(parseResponseDate(formData.appointment_date), "EEEE, d 'de' MMMM 'de' yyyy", {
            locale: ptBR,
          })
        : "",
    [formData.appointment_date],
  );

  const statusConfig = appointmentStatusConfig[formData.status] || appointmentStatusConfig.agendado;

  const effectiveCancellationRules = useMemo(
    () => ({
      ...DEFAULT_CANCELLATION_RULES,
      ...cancellationRules,
    }),
    [cancellationRules],
  );

  const appointmentDateTime = useMemo(() => {
    if (!formData.appointment_date || !formData.appointment_time) return null;
    const [hours, minutes] = formData.appointment_time.split(":").map(Number);
    const parsedDate = parseResponseDate(formData.appointment_date);
    const dateTime = new Date(parsedDate);
    dateTime.setHours(
      Number.isFinite(hours) ? hours : 0,
      Number.isFinite(minutes) ? minutes : 0,
      0,
      0,
    );
    return Number.isNaN(dateTime.getTime()) ? null : dateTime;
  }, [formData.appointment_date, formData.appointment_time]);

  const minutesUntilAppointment = useMemo(() => {
    if (!appointmentDateTime) return null;
    return differenceInMinutes(appointmentDateTime, new Date());
  }, [appointmentDateTime]);

  const hoursUntilAppointment = useMemo(() => {
    if (minutesUntilAppointment === null) return null;
    return minutesUntilAppointment / 60;
  }, [minutesUntilAppointment]);

  const requiresMinHours =
    effectiveCancellationRules.min_hours_before ?? DEFAULT_CANCELLATION_RULES.min_hours_before;
  const monthlyLimit =
    effectiveCancellationRules.max_cancellations_month ??
    DEFAULT_CANCELLATION_RULES.max_cancellations_month;
  const isLateCancellation =
    hoursUntilAppointment !== null && hoursUntilAppointment < requiresMinHours;
  const exceedsMonthlyLimit = monthlyLimit > 0 && patientMonthCancellations >= monthlyLimit;
  const lateFeeApplies =
    isLateCancellation &&
    !!effectiveCancellationRules.charge_late_cancellation &&
    (effectiveCancellationRules.late_cancellation_fee || 0) > 0;
  const requiresPolicyOverride = isLateCancellation || exceedsMonthlyLimit;

  const cancellationReason = useMemo(() => {
    const reasons: string[] = [];
    if (isLateCancellation && hoursUntilAppointment !== null) {
      reasons.push(
        `fora da antecedência (${Math.max(0, hoursUntilAppointment).toFixed(1)}h < ${requiresMinHours}h)`,
      );
    }
    if (exceedsMonthlyLimit && monthlyLimit > 0) {
      reasons.push(`limite mensal atingido (${patientMonthCancellations}/${monthlyLimit})`);
    }
    if (lateFeeApplies) {
      reasons.push(
        `taxa sugerida: R$ ${(effectiveCancellationRules.late_cancellation_fee || 0).toFixed(2)}`,
      );
    }
    if (reasons.length === 0) return undefined;
    return `[Regra de cancelamento] ${reasons.join(" | ")}`;
  }, [
    effectiveCancellationRules.late_cancellation_fee,
    exceedsMonthlyLimit,
    hoursUntilAppointment,
    isLateCancellation,
    lateFeeApplies,
    monthlyLimit,
    patientMonthCancellations,
    requiresMinHours,
  ]);

  // Handlers
  const handleSave = useCallback(async () => {
    if (!appointment) return;

    if (conflictError) {
      toast.error("Resolva o conflito de horário antes de salvar");
      return;
    }

    try {
      await updateAppointment({
        appointmentId: appointment.id,
        updates: {
          appointment_date: formData.appointment_date,
          appointment_time: formData.appointment_time,
          duration: formData.duration,
          status: formData.status,
          notes: formData.notes,
          therapist_id: formData.therapist_id || null,
          intern_id: formData.intern_id || null,
        },
      });
      setIsEditing(false);
    } catch {
      // Erro já tratado pelo hook useUpdateAppointment
    }
  }, [appointment, formData, conflictError, updateAppointment]);

  const handleCancel = useCallback(() => {
    if (!appointment) return;

    cancelAppointment(
      {
        appointmentId: appointment.id,
        reason: cancellationReason,
      },
      {
        onSuccess: () => {
          setShowCancelConfirm(false);
          onOpenChange(false);
          _onDeleted?.();
        },
        onError: (error: Error) => {
          toast.error("Erro ao cancelar: " + error.message);
        },
      },
    );
  }, [appointment, cancelAppointment, cancellationReason, onOpenChange, _onDeleted]);

  const handleWhatsAppConfirm = useCallback(() => {
    if (!appointment) return;

    const phone = patientDetails?.phone?.replace(/\D/g, "");
    if (!phone) {
      toast.error("Paciente não possui telefone cadastrado");
      return;
    }

    const dateShort = formData.appointment_date
      ? format(parseResponseDate(formData.appointment_date), "dd 'de' MMMM", {
          locale: ptBR,
        })
      : "";

    const message = encodeURIComponent(
      `Olá ${appointment.patientName}! 👋\n\n` +
        `Confirmamos sua sessão para o dia *${dateShort}* às *${formData.appointment_time}*.\n\n` +
        `Por favor, confirme sua presença respondendo esta mensagem.\n\n` +
        `Activity Fisioterapia 💙`,
    );

    window.open(`https://wa.me/55${phone}?text=${message}`, "_blank");
    toast.success("WhatsApp aberto para confirmação");
  }, [appointment, patientDetails?.phone, formData.appointment_date, formData.appointment_time]);

  const handleStartAttendance = useCallback(() => {
    if (!appointment) return;

    if (formData.status === "avaliacao") {
      navigate(
        `/patients/${appointment.patientId}/evaluations/new?appointmentId=${appointment.id}`,
      );
      toast.success("Iniciando avaliação", {
        description: `Avaliação de ${appointment.patientName}`,
      });
    } else {
      // Prefetch do chunk da página + navigation state para hidratar o cabeçalho
      // na hora (sem skeleton de tela cheia). Ver useAppointmentData.placeholderData.
      prefetchRoute(() => import("../../pages/PatientEvolution"), RouteKeys.PATIENT_EVOLUTION);
      navigate(`/patient-evolution/${appointment.id}`, {
        state: {
          patientId: appointment.patientId,
          patientName: appointment.patientName,
          appointment: {
            id: appointment.id,
            patientId: appointment.patientId,
            patient_id: appointment.patientId,
            patientName: appointment.patientName,
            date:
              appointment.date instanceof Date
                ? toLocalYMD(appointment.date)
                : String(appointment.date),
            time: appointment.time,
            status: appointment.status,
          },
        },
      });
      toast.success("Iniciando atendimento", {
        description: `Atendimento de ${appointment.patientName}`,
      });
    }
    onOpenChange(false);
  }, [appointment, formData.status, navigate, onOpenChange]);

  const handleClose = useCallback(() => {
    setIsEditing(false);
    setConflictError(null);
    onOpenChange(false);
  }, [onOpenChange]);

  const handleResetForm = useCallback(() => {
    if (!appointment) return;

    const dateStr =
      appointment.date instanceof Date
        ? format(appointment.date, "yyyy-MM-dd")
        : String(appointment.date);
    const aptWithTherapist = appointment as Appointment & {
      therapist_id?: string;
      intern_id?: string;
    };

    setFormData({
      appointment_date: dateStr,
      appointment_time: appointment.time,
      duration: appointment.duration || 60,
      status: appointment.status as AppointmentStatus,
      notes: appointment.notes || "",
      therapist_id: aptWithTherapist.therapist_id || "",
      intern_id: aptWithTherapist.intern_id || appointment.internId || "",
    });
    setConflictError(null);
    setIsEditing(false);
  }, [appointment]);

  const updateFormField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  if (!appointment) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto p-0 gap-0">
          {/* Header */}
          <DialogHeader className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b bg-gradient-to-r from-primary/5 to-transparent">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-lg font-semibold truncate">
                    {isEditing ? "Editar Agendamento" : "Detalhes do Agendamento"}
                  </DialogTitle>
                  <DialogDescription className="text-xs mt-0.5 truncate">
                    {formatTimeRange(formData.appointment_time, formData.duration)}
                  </DialogDescription>
                </div>
              </div>
              <Badge
                className="text-xs shrink-0"
                style={{
                  color: (statusConfig as any).color,
                  backgroundColor: (statusConfig as any).bgColor,
                  borderColor: (statusConfig as any).borderColor,
                }}
              >
                {statusConfig.label}
              </Badge>
            </div>
          </DialogHeader>

          {/* Content */}
          <div className="px-4 sm:px-6 py-4 space-y-4">
            {/* Patient Info Card */}
            <div className="bg-muted/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground truncate">
                    {appointment.patientName}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {patientDetails?.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {patientDetails.phone}
                      </span>
                    )}
                    {patientAge !== null && <span>• {patientAge} anos</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Conflict Alert */}
            {conflictError && (
              <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <span className="text-sm text-destructive">{conflictError}</span>
              </div>
            )}

            {/* Form Fields */}
            <div className="grid gap-4">
              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Data
                  </Label>
                  {isEditing ? (
                    <Input
                      type="date"
                      value={formData.appointment_date}
                      onChange={(e) => updateFormField("appointment_date", e.target.value)}
                      className="h-9"
                      aria-label="Data do agendamento"
                    />
                  ) : (
                    <p className="text-sm font-medium py-2 capitalize">{dateFormatted}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Horário
                  </Label>
                  {isEditing ? (
                    <Input
                      type="time"
                      value={formData.appointment_time}
                      onChange={(e) => updateFormField("appointment_time", e.target.value)}
                      className="h-9"
                      aria-label="Horário do agendamento"
                    />
                  ) : (
                    <p className="text-sm font-medium py-2">{formData.appointment_time}</p>
                  )}
                </div>
              </div>

              {/* Duration & Therapist */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Duração (min)</Label>
                  {isEditing ? (
                    <Select
                      value={String(formData.duration)}
                      onValueChange={(value) => updateFormField("duration", parseInt(value))}
                    >
                      <SelectTrigger className="h-9" aria-label="Duração do agendamento">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DURATION_OPTIONS.map((duration) => (
                          <SelectItem key={duration} value={String(duration)}>
                            {duration} minutos
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm font-medium py-2">{formData.duration} minutos</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <UserCog className="h-3.5 w-3.5" />
                    Fisioterapeuta
                  </Label>
                  {isEditing ? (
                    <Select
                      value={formData.therapist_id}
                      onValueChange={(value) => updateFormField("therapist_id", value)}
                    >
                      <SelectTrigger className="h-9" aria-label={THERAPIST_PLACEHOLDER}>
                        <SelectValue placeholder={THERAPIST_PLACEHOLDER} />
                      </SelectTrigger>
                      <SelectContent>
                        {therapists.map((t) => (
                          <SelectItem key={t.id} value={t.id} disabled={t.selectable === false}>
                            {formatTherapistLabel(t)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm font-medium py-2">
                      {formData.therapist_id
                        ? (() => {
                            const t = therapists.find((t) => t.id === formData.therapist_id);
                            return t ? formatTherapistLabel(t) : "Não atribuído";
                          })()
                        : THERAPIST_PLACEHOLDER}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Estagiário
                  </Label>
                  {isEditing ? (
                    <Select
                      value={formData.intern_id || INTERN_SELECT_NONE}
                      onValueChange={(value) =>
                        updateFormField("intern_id", value === INTERN_SELECT_NONE ? "" : value)
                      }
                    >
                      <SelectTrigger className="h-9" aria-label={INTERN_PLACEHOLDER}>
                        <SelectValue placeholder={INTERN_PLACEHOLDER} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={INTERN_SELECT_NONE}>{INTERN_PLACEHOLDER}</SelectItem>
                        {interns.map((i) => (
                          <SelectItem key={i.id} value={i.id} disabled={i.selectable === false}>
                            {i.selectable === false ? `${i.name} — inativo` : i.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm font-medium py-2">
                      {interns.find((i) => i.id === formData.intern_id)?.name ??
                        INTERN_PLACEHOLDER}
                    </p>
                  )}
                </div>
              </div>

              {/* Status */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Status</Label>
                {isEditing ? (
                  <Select
                    value={formData.status}
                    onValueChange={(value) => updateFormField("status", value as AppointmentStatus)}
                  >
                    <SelectTrigger className="h-9" aria-label="Status do agendamento">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {allStatuses.map((value) => {
                        const config =
                          appointmentStatusConfig[value] || appointmentStatusConfig.agendado;
                        return (
                          <SelectItem key={value} value={value}>
                            <div className="flex items-center gap-2">
                              <div
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: config.color }}
                              />
                              {config.label}
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="flex items-center gap-2 py-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: (statusConfig as any).color }}
                    />
                    <span className="text-sm font-medium">{statusConfig.label}</span>
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  Observações
                </Label>
                {isEditing ? (
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => updateFormField("notes", e.target.value)}
                    placeholder="Observações do agendamento..."
                    className="min-h-[80px] resize-none"
                    aria-label="Observações do agendamento"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground py-2">
                    {formData.notes || "Nenhuma observação"}
                  </p>
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Footer Actions */}
          <DialogFooter className="px-4 sm:px-6 py-4 gap-2 flex-col sm:flex-row">
            {isEditing ? (
              <>
                <Button
                  variant="outline"
                  onClick={handleResetForm}
                  disabled={isSaving}
                  className="w-full sm:w-auto"
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={isSaving || !!conflictError}
                  className="w-full sm:w-auto"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Salvar Alterações
                    </>
                  )}
                </Button>
              </>
            ) : (
              <>
                <div className="flex gap-2 w-full sm:w-auto">
                  {canStartAttendance && (
                    <Button
                      onClick={handleStartAttendance}
                      className={cn(
                        "flex-1 sm:flex-none text-white",
                        formData.status === "avaliacao"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-emerald-600 hover:bg-emerald-700",
                      )}
                      aria-label={
                        formData.status === "avaliacao"
                          ? "Iniciar avaliação do paciente"
                          : "Iniciar atendimento do paciente"
                      }
                    >
                      {formData.status === "avaliacao" ? (
                        <>
                          <FileText className="h-4 w-4 mr-1.5" />
                          Iniciar Avaliação
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-1.5" />
                          Iniciar Atendimento
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCancelConfirm(true)}
                    className="flex-1 sm:flex-none text-destructive hover:text-destructive"
                    aria-label="Cancelar agendamento"
                  >
                    <Trash2 className="h-4 w-4 mr-1.5" />
                    Cancelar
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleWhatsAppConfirm}
                    className="flex-1 sm:flex-none text-green-600 hover:text-green-700"
                    aria-label="Enviar confirmação via WhatsApp"
                  >
                    <MessageCircle className="h-4 w-4 mr-1.5" />
                    WhatsApp
                  </Button>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Button variant="outline" onClick={handleClose} className="flex-1 sm:flex-none">
                    Fechar
                  </Button>
                  <Button
                    onClick={() => setIsEditing(true)}
                    className="flex-1 sm:flex-none"
                    aria-label="Editar agendamento"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Editar
                  </Button>
                </div>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Cancelar Agendamento
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja cancelar o agendamento de{" "}
              <strong>{appointment.patientName}</strong> para <strong>{dateFormatted}</strong> às{" "}
              <strong>{formData.appointment_time}</strong>?
            </AlertDialogDescription>
            <div
              className={cn(
                "rounded-lg border p-3 text-sm",
                requiresPolicyOverride
                  ? "border-destructive/40 bg-destructive/10"
                  : "border-border bg-muted/40",
              )}
            >
              <p className="font-medium mb-2">Regras aplicadas neste cancelamento</p>
              <div className="grid gap-1.5 text-muted-foreground">
                <p>
                  Antecedência mínima:{" "}
                  <strong className="text-foreground">{requiresMinHours}h</strong>
                </p>
                <p>
                  Tempo restante:{" "}
                  <strong
                    className={cn(
                      requiresPolicyOverride && isLateCancellation && "text-destructive",
                    )}
                  >
                    {hoursUntilAppointment === null
                      ? "N/A"
                      : `${Math.max(0, hoursUntilAppointment).toFixed(1)}h`}
                  </strong>
                </p>
                <p>
                  Cancelamentos no mês:{" "}
                  <strong
                    className={cn(
                      requiresPolicyOverride && exceedsMonthlyLimit && "text-destructive",
                    )}
                  >
                    {monthlyLimit > 0
                      ? `${patientMonthCancellations}/${monthlyLimit}`
                      : `${patientMonthCancellations} (ilimitado)`}
                  </strong>
                </p>
                {lateFeeApplies && (
                  <p className="text-destructive">
                    Taxa de cancelamento tardio sugerida:{" "}
                    <strong>
                      R$ {(effectiveCancellationRules.late_cancellation_fee || 0).toFixed(2)}
                    </strong>
                  </p>
                )}
                {isLoadingPatientMonthCancellations && (
                  <p className="text-xs">Verificando histórico mensal...</p>
                )}
              </div>
              {requiresPolicyOverride && (
                <p className="mt-2 text-xs font-medium text-destructive">
                  Cancelamento fora da política. Confirme somente se deseja manter o cancelamento
                  manual.
                </p>
              )}
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancel}
              disabled={isCanceling}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isCanceling ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cancelando...
                </>
              ) : requiresPolicyOverride ? (
                "Cancelar Mesmo Assim"
              ) : (
                "Sim, Cancelar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default AppointmentQuickEditModal;
