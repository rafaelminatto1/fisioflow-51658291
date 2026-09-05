import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO, addDays, addWeeks, startOfDay, isBefore, isAfter } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { useOrganizations } from "@/hooks/useOrganizations";
import { appointmentsApi } from "@/api/v2";
import { toLocalYMD, getAdjustedTodayYMD } from "@/lib/date-utils";

import {
  type AppointmentBase,
  type AppointmentFormData,
  type RecurringConfig,
} from "@/types/appointment";
import { appointmentFormSchema } from "@/lib/validations/agenda";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { ErrorHandler } from "@/lib/errors/ErrorHandler";
import { isAppointmentConflictError } from "@/utils/appointmentErrors";
import { checkAppointmentConflict } from "@/utils/appointmentValidation";
import {
  checkPatientProximityConflicts,
  type PatientProximityConflict,
} from "@/utils/appointmentProximity";
import { useScheduleCapacity } from "@/hooks/useScheduleCapacity";
import { upsertAppointmentIntoScheduleCache } from "@/hooks/useSchedulePage";
import type { DuplicateConfig } from "../../DuplicateAppointmentDialog";

interface UseAppointmentFormProps {
  appointment?: AppointmentBase | null;
  defaultDate?: Date;
  defaultTime?: string;
  defaultPatientId?: string;
  onClose: () => void;
  onOpenCapacityDialog: (data: AppointmentFormData, check: any) => void;
  onOpenProximityDialog?: (
    data: AppointmentFormData,
    recurringConfig: RecurringConfig,
    conflicts: PatientProximityConflict[],
  ) => void;
  /** Recebido do modal para expor a verificacao de conflitos em tempo real. */
  onConflictCheckChange?: (check: ReturnType<typeof checkAppointmentConflict> | null) => void;
  appointments: AppointmentBase[];
  effectiveTherapistId: string;
}

/**
 * Converte o `payment_status` do banco (enum `pending | paid | partial |
 * refunded`) para o vocabulario do formulario, que distingue avulso de pacote.
 */
export const normalizePaymentStatusParaFormulario = (
  status?: string | null,
  sessionPackageId?: string | null,
): string => {
  if (status === "paid") return sessionPackageId ? "paid_package" : "paid_single";
  return status || "pending";
};

const normalizeTime = (time?: string): string => {
  if (!time) return "";
  const match = String(time)
    .trim()
    .match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(time).trim();
  return `${match[1].padStart(2, "0")}:${match[2]}`;
};

type AppointmentWithPatientFallback = AppointmentBase & {
  patient_id?: string;
  intern_id?: string | null;
  internId?: string | null;
  patient_name?: string;
  patient?: {
    name?: string;
    full_name?: string;
  };
};

const getAppointmentPatientId = (
  appointment?: AppointmentWithPatientFallback | null,
  fallbackPatientId?: string,
) => appointment?.patientId || appointment?.patient_id || fallbackPatientId || "";

/**
 * Le o profissional do agendamento nas duas grafias.
 *
 * A API devolve `therapist_id`; ler so `therapistId` deixava o Select em
 * "Escolher fisioterapeuta" ao abrir a edicao de um atendimento que ja tinha
 * profissional — o mesmo tropeco que o estagiario ja tratava.
 */
export function resolverTherapistIdDoAgendamento(apt: unknown): string {
  const a = apt as Record<string, unknown> | null | undefined;
  return String(a?.therapist_id || a?.therapistId || "");
}

export const shouldApplyDelayedTherapistDefault = ({
  hasAppointment,
  currentTherapistId,
  effectiveTherapistId,
  isDirty,
}: {
  hasAppointment: boolean;
  currentTherapistId: string;
  effectiveTherapistId: string;
  isDirty: boolean;
}) => !hasAppointment && !currentTherapistId && Boolean(effectiveTherapistId) && !isDirty;

async function invalidateAppointmentsCache(
  queryClient: ReturnType<typeof useQueryClient>,
  date?: string | Date,
  organizationId?: string,
) {
  const { invalidateAppointmentsComprehensive } = await import("@/utils/cacheInvalidation");
  return invalidateAppointmentsComprehensive(queryClient, date, organizationId);
}

export const useAppointmentForm = ({
  appointment,
  defaultDate,
  defaultTime,
  defaultPatientId,
  onClose,
  onOpenCapacityDialog,
  onOpenProximityDialog,
  appointments,
  effectiveTherapistId,
  // Faltava desestruturar: a prop era declarada em UseAppointmentFormProps e
  // passada pelo index.tsx, mas o corpo do hook a referenciava sem que ela
  // existisse no escopo. Dava `ReferenceError: onConflictCheckChange is not
  // defined` e derrubava o modal de agendamento inteiro no error boundary.
  onConflictCheckChange,
}: UseAppointmentFormProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const { currentOrganization } = useOrganizations();

  const { getMinCapacityForInterval } = useScheduleCapacity();
  const scheduleOnlyRef = useRef(false);
  const appointmentsRef = useRef(appointments);
  appointmentsRef.current = appointments;

  const getInitialFormData = useCallback(
    (
      apt: AppointmentBase | null | undefined,
      defaults: { date?: Date; time?: string; patientId?: string },
    ): AppointmentFormData => {
      const normalizedApt = apt as AppointmentWithPatientFallback | null | undefined;
      let formattedDate = getAdjustedTodayYMD();
      if (apt?.date) {
        if (typeof apt.date === "string") {
          if (/^\d{4}-\d{2}-\d{2}$/.test(apt.date)) {
            formattedDate = apt.date;
          } else {
            formattedDate = toLocalYMD(parseISO(apt.date));
          }
        } else if (apt.date instanceof Date) {
          formattedDate = toLocalYMD(apt.date);
        }
      } else if (defaults.date) {
        formattedDate = toLocalYMD(defaults.date);
      }

      if (apt) {
        return {
          patient_id: getAppointmentPatientId(normalizedApt, defaults.patientId),
          appointment_date: formattedDate,
          appointment_time: normalizeTime(apt.time || defaults.time || "00:00"),
          duration: apt.duration || 60,
          type: "Fisioterapia",
          status: apt.status || "agendado",
          notes: apt.notes || "",
          therapist_id: resolverTherapistIdDoAgendamento(normalizedApt),
          intern_id: normalizedApt?.intern_id || normalizedApt?.internId || "",
          room: apt.room || "",
          // O banco guarda o enum ("paid"); o formulario usa paid_single /
          // paid_package para saber se foi avulso ou pacote. Sem traduzir, um
          // atendimento pago reabria com o toggle ligado mas sem tipo nem forma
          // de pagamento — e salvar de novo o devolvia para "pendente".
          payment_status: normalizePaymentStatusParaFormulario(
            apt.payment_status,
            apt.session_package_id,
          ),
          // Sem pagamento registrado o valor e 0, nao 170: o card do modal
          // mostra o valor do proprio paciente enquanto esta "nao paga", e um
          // 170 fantasma aqui fazia as duas telas discordarem.
          payment_amount: apt.payment_amount || 0,
          payment_method: apt.payment_method || "",
          installments: apt.installments || 1,
          is_recurring: apt.is_recurring || false,
          session_package_id: apt.session_package_id || "",
        };
      }

      return {
        patient_id: defaults.patientId || "",
        appointment_date: formattedDate,
        appointment_time: normalizeTime(defaults.time || ""),
        duration: 60,
        type: "Fisioterapia",
        status: "agendado",
        notes: "",
        therapist_id: effectiveTherapistId,
        intern_id: "",
        payment_status: "pending",
        payment_amount: 0,
        payment_method: "",
        installments: 1,
        is_recurring: false,
        session_package_id: "",
      };
    },
    [],
  );

  const methods = useForm<AppointmentFormData>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: getInitialFormData(appointment, {
      date: defaultDate,
      time: defaultTime,
      patientId: defaultPatientId,
    }),
  });

  useEffect(() => {
    const currentTherapistId = methods.getValues("therapist_id");
    const isDirty = methods.getFieldState("therapist_id").isDirty;
    if (
      shouldApplyDelayedTherapistDefault({
        hasAppointment: Boolean(appointment),
        currentTherapistId,
        effectiveTherapistId,
        isDirty,
      })
    ) {
      methods.setValue("therapist_id", effectiveTherapistId, { shouldDirty: false });
    }
  }, [appointment, effectiveTherapistId, methods]);

  /**
   * Verificacao de conflitos em tempo real. O banner de disponibilidade do
   * modal so recebia o resultado do `checkAppointmentConflict` no momento do
   * salvamento (via `onOpenCapacityDialog`), entao ficava verde ("Horario
   * disponivel") mesmo quando o horario ja estava cheio. Aqui recomputamos a
   * cada alteracao de data/horario/duracao/terapeuta e repassamos ao pai para
   * atualizar o estado exibido.
   */
  const watchedDate = methods.watch("appointment_date");
  const watchedTime = methods.watch("appointment_time");
  const watchedDuration = methods.watch("duration");
  const watchedTherapistId = methods.watch("therapist_id");

  const onConflictCheckChangeRef = useRef(onConflictCheckChange);
  onConflictCheckChangeRef.current = onConflictCheckChange;

  useEffect(() => {
    const cb = onConflictCheckChangeRef.current;
    if (!cb) return;
    if (!watchedDate || !watchedTime) {
      cb(null);
      return;
    }
    const selectedDate = parseISO(watchedDate);
    const selectedDuration = (watchedDuration as number) || 60;
    const freshConflictCheck = checkAppointmentConflict({
      date: selectedDate,
      time: watchedTime as string,
      duration: selectedDuration,
      excludeId: appointment?.id,
      therapistId: (watchedTherapistId as string) || effectiveTherapistId,
      appointments: appointmentsRef.current,
    });
    cb(freshConflictCheck);
  }, [watchedDate, watchedTime, watchedDuration, watchedTherapistId, appointment?.id, effectiveTherapistId]);

  const buildRecurringDates = useCallback(
    (startDate: Date, config: RecurringConfig): { date: Date; time: string }[] => {
      if (config.days.length === 0) return [];
      const sorted = [...config.days].sort((a, b) => a.day - b.day);
      const maxSessions = config.endType === "sessions" ? config.sessions : 200;
      const endDate = config.endType === "date" && config.endDate ? parseISO(config.endDate) : null;
      const results: { date: Date; time: string }[] = [];
      const startDay = startDate.getDay();
      let weekStart = startOfDay(addDays(startDate, -startDay));
      let weeksChecked = 0;
      while (results.length < maxSessions && weeksChecked < 200) {
        for (const d of sorted) {
          const date = addDays(weekStart, d.day);
          if (isBefore(startOfDay(date), startOfDay(startDate))) continue;
          if (endDate && isAfter(startOfDay(date), startOfDay(endDate))) return results;
          results.push({ date, time: d.time });
          if (results.length >= maxSessions) break;
        }
        weekStart = addWeeks(weekStart, 1);
        weeksChecked++;
      }
      return results;
    },
    [],
  );

  const persistAppointment = async (
    appointmentData: AppointmentFormData,
    recurringConfig: RecurringConfig,
    ignoreCapacity: boolean = false,
  ) => {
    // Sessão avulsa marcada como paga exige forma de pagamento registrada.
    if (appointmentData.payment_status === "paid_single" && !appointmentData.payment_method) {
      toast({
        variant: "destructive",
        title: "Forma de pagamento obrigatória",
        description: "Selecione como o paciente pagou (PIX, dinheiro, débito ou crédito).",
      });
      return;
    }

    const endTime = new Date(
      new Date(
        `${appointmentData.appointment_date}T${appointmentData.appointment_time}`,
      ).getTime() +
        appointmentData.duration * 60000,
    );
    const endTimeString = format(endTime, "HH:mm");

    // O enum do banco e `pending | paid | partial | refunded` — nao existe
    // "overdue". Mandar essa string derrubava o INSERT com erro de enum.
    let dbPaymentStatus: "pending" | "paid" | "partial" = "pending";
    if (
      appointmentData.payment_status === "paid_single" ||
      appointmentData.payment_status === "paid_package" ||
      appointmentData.payment_status === "paid"
    ) {
      dbPaymentStatus = "paid";
    } else if (appointmentData.payment_status === "partial") {
      dbPaymentStatus = "partial";
    }

    const formattedData: any = {
      patient_id: appointmentData.patient_id,
      therapist_id: appointmentData.therapist_id || effectiveTherapistId,
      intern_id: appointmentData.intern_id || null,
      date: appointmentData.appointment_date,
      start_time: appointmentData.appointment_time,
      end_time: endTimeString,
      duration: appointmentData.duration,
      status: appointmentData.status as any,
      type: appointmentData.type,
      payment_status: dbPaymentStatus,
      payment_amount:
        dbPaymentStatus === "pending" ? null : (Number(appointmentData.payment_amount) || null),
      notes: String(appointmentData.notes || ""),
      session_type: (appointmentData.type === "Fisioterapia" ? "individual" : "group") as
        | "individual"
        | "group",
      // `room` e `is_recurring` existiam no formulário e nunca chegavam ao
      // banco — a sala se perdia na criação e nenhum atendimento nascia
      // marcado como recorrente, apesar das colunas existirem no schema.
      room: appointmentData.room || null,
      is_recurring: Boolean(appointmentData.is_recurring),
      session_package_id: appointmentData.session_package_id || null,
      payment_method:
        appointmentData.payment_status === "paid_package"
          ? "package"
          : appointmentData.payment_method || null,
      installments:
        appointmentData.payment_method === "credito"
          ? Math.min(Math.max(Number(appointmentData.installments) || 1, 1), 6)
          : 1,
    };

    // Clean up keys with empty string values to avoid DB constraint issues
    Object.keys(formattedData).forEach((key) => {
      if (formattedData[key] === "") {
        formattedData[key] = null;
      }
    });

    const appointmentId = appointment?.id;

    if (appointmentData.is_recurring && !appointmentId && recurringConfig.days.length > 0) {
      const startDate = parseISO(appointmentData.appointment_date ?? "");
      const occurrences = buildRecurringDates(startDate, recurringConfig);

      if (occurrences.length === 0) {
        toast({
          variant: "destructive",
          description: "Nenhuma data gerada para a recorrência. Verifique os dias selecionados.",
        });
        return;
      }

      // Uma chamada só: o servidor grava a série inteira num INSERT, sob um
      // mesmo recurrence_group_id, e só a primeira sessão carrega o pagamento.
      setIsCreating(true);
      try {
        const enviarSerie = (forcar: boolean) =>
          appointmentsApi.createBatch({
            ...formattedData,
            organizationId: currentOrganization?.id,
            recurrence_pattern: "weekly",
            occurrences: occurrences.map((occ) => ({
              date: format(occ.date, "yyyy-MM-dd"),
              start_time: occ.time,
            })),
            ignoreCapacity: ignoreCapacity || forcar,
          });

        let resposta: Awaited<ReturnType<typeof enviarSerie>>;
        try {
          resposta = await enviarSerie(false);
        } catch (erro: any) {
          // 409 do lote traz TODAS as datas lotadas de uma vez; nada foi criado.
          // Pergunta uma única vez em vez de falhar sessão a sessão.
          const conflitos = erro?.payload?.conflicts as { date: string }[] | undefined;
          if (erro?.status !== 409 || !conflitos?.length) throw erro;

          const datas = conflitos
            .map((c) => `${c.date.slice(8, 10)}/${c.date.slice(5, 7)}`)
            .join(", ");
          const confirmar = window.confirm(
            `${conflitos.length} de ${occurrences.length} datas estão com a capacidade cheia (${datas}).\n\n` +
              "Deseja agendar a série mesmo assim?",
          );
          if (!confirmar) return;
          resposta = await enviarSerie(true);
        }

        const criados = Array.isArray(resposta?.data) ? resposta.data.length : occurrences.length;
        toast({
          title: "Série criada",
          description: `${criados} sessões agendadas a partir de ${format(occurrences[0].date, "dd/MM/yyyy")}.`,
        });

        await invalidateAppointmentsCache(
          queryClient,
          appointmentData.appointment_date,
          currentOrganization?.id,
        );
      } finally {
        setIsCreating(false);
      }
      scheduleOnlyRef.current = false;
      onClose();
      return;
    }

    if (appointmentId) {
      setIsUpdating(true);
      try {
        const updated = await appointmentsApi.update(appointmentId, {
          ...formattedData,
          organizationId: currentOrganization?.id,
          ignoreCapacity,
        } as any);
        // Atualiza o cache da agenda imediatamente (sem esperar refetch)
        if (updated?.data) {
          upsertAppointmentIntoScheduleCache(queryClient, updated.data);
        }
        // Reconciliação em background — não bloqueia o fechamento do modal
        void invalidateAppointmentsCache(
          queryClient,
          appointmentData.appointment_date,
          currentOrganization?.id,
        );
      } finally {
        setIsUpdating(false);
      }
    } else {
      setIsCreating(true);
      try {
        const created = await appointmentsApi.create({
          ...formattedData,
          organizationId: currentOrganization?.id,
          ignoreCapacity,
        });
        // Insere o novo agendamento no cache da agenda para aparecer
        // INSTANTANEAMENTE no FullCalendar, sem aguardar o round-trip do refetch
        if (created?.data) {
          upsertAppointmentIntoScheduleCache(queryClient, created.data);
        }
        // Reconciliação em background — não bloqueia o fechamento do modal
        void invalidateAppointmentsCache(
          queryClient,
          appointmentData.appointment_date,
          currentOrganization?.id,
        );
      } finally {
        setIsCreating(false);
      }
    }

    // O débito do pacote é feito pelo servidor (rota de agendamentos), junto da
    // gravação — antes rodava aqui e só na edição, então agendamento criado já
    // pago nunca debitava. Idempotente por package_usage.appointment_id.

    if (appointmentData.status === "avaliacao" && appointmentId && !scheduleOnlyRef.current) {
      const navPath = `/patients/${appointmentData.patient_id}/evaluations/new?appointmentId=${appointmentId}`;
      navigate(navPath);
    }
    scheduleOnlyRef.current = false;
    onClose();
  };

  const handleSave = async (
    data: AppointmentFormData,
    recurringConfig: RecurringConfig,
    skipProximityCheck: boolean = false,
  ) => {
    const normalizedData: AppointmentFormData = {
      ...data,
      appointment_time: normalizeTime(data.appointment_time),
      type: "Fisioterapia",
    };

    if (!normalizedData.appointment_time) {
      toast({
        variant: "destructive",
        description: "Horário do agendamento é obrigatório",
      });
      return;
    }

    if (!normalizedData.patient_id) {
      toast({
        variant: "destructive",
        description: "ID do paciente é obrigatório",
      });
      return;
    }

    if (!normalizedData.appointment_date) {
      toast({
        variant: "destructive",
        description: "Data do agendamento é obrigatória",
      });
      return;
    }

    const selectedDate = parseISO(normalizedData.appointment_date);
    const selectedTime = normalizedData.appointment_time;
    const selectedDuration = normalizedData.duration || 60;

    // Checagem de proximidade: mesmo dia ou dias consecutivos para o mesmo paciente
    if (!skipProximityCheck && onOpenProximityDialog) {
      const proximityResult = checkPatientProximityConflicts({
        patientId: normalizedData.patient_id,
        targetDate: selectedDate,
        targetTime: selectedTime,
        appointments: appointmentsRef.current,
        excludeAppointmentId: appointment?.id,
      });

      if (proximityResult.hasConflict) {
        onOpenProximityDialog(normalizedData, recurringConfig, proximityResult.conflicts);
        return;
      }
    }

    const isSameSlot =
      appointment &&
      normalizedData.appointment_date ===
        (typeof appointment.date === "string"
          ? appointment.date
          : format(appointment.date, "yyyy-MM-dd")) &&
      normalizedData.appointment_time === normalizeTime(appointment.time) &&
      normalizedData.duration === appointment.duration;

    const freshConflictCheck = checkAppointmentConflict({
      date: selectedDate,
      time: selectedTime,
      duration: selectedDuration,
      excludeId: appointment?.id,
      therapistId: normalizedData.therapist_id || effectiveTherapistId,
      appointments: appointmentsRef.current,
    });

    const maxCapacity = getMinCapacityForInterval(
      selectedDate.getDay(),
      selectedTime,
      selectedDuration,
    );
    const currentCount = freshConflictCheck.totalConflictCount || 0;

    // Solo abre el diálogo de capacidad si no es el mismo horario o si realmente hay un nuevo conflicto
    if (!isSameSlot && currentCount >= maxCapacity) {
      onOpenCapacityDialog(normalizedData, freshConflictCheck);
      return;
    }

    try {
      await persistAppointment(normalizedData, recurringConfig);
    } catch (error: unknown) {
      if (isAppointmentConflictError(error)) {
        onOpenCapacityDialog(normalizedData, freshConflictCheck);
        ErrorHandler.handle(error, "useAppointmentForm:handleSave", {
          showNotification: false,
        });
      } else {
        ErrorHandler.handle(error, "useAppointmentForm:handleSave");
      }
    }
  };

  const handleDelete = async () => {
    if (appointment?.id) {
      if (!window.confirm("Tem certeza que deseja excluir este agendamento? Esta ação não pode ser desfeita.")) {
        return;
      }
      try {
        await appointmentsApi.delete(appointment.id);
        await invalidateAppointmentsCache(
          queryClient,
          appointment.date,
          currentOrganization?.id,
        );
      } catch (err) {
        logger.error("Error deleting appointment", err, "useAppointmentForm");
        toast({ variant: "destructive", description: "Erro ao excluir agendamento." });
      }
      onClose();
    }
  };

  const handleDuplicate = async (config: DuplicateConfig) => {
    if (appointment && config.dates.length > 0) {
      try {
        for (const date of config.dates) {
          const newTime = config.newTime || appointment.time;
          const newDate = format(date, "yyyy-MM-dd");
          const duration = appointment.duration || 60;
          const endTime = new Date(new Date(`${newDate}T${newTime}`).getTime() + duration * 60000);
          const endTimeString = format(endTime, "HH:mm");

          const duplicateData = {
            patient_id: appointment.patientId,
            therapist_id: appointment.therapistId || null,
            date: newDate,
            start_time: newTime,
            end_time: endTimeString,
            status: appointment.status,
            payment_status: appointment.payment_status || "pending",
            notes: appointment.notes || "",
            session_type: (appointment.type === "Fisioterapia" ? "individual" : "group") as
              | "individual"
              | "group",
          };

          await appointmentsApi.create(duplicateData);
        }

        await invalidateAppointmentsCache(
          queryClient,
          config.dates[0],
          currentOrganization?.id,
        );
        toast({
          title: "Agendamentos duplicados",
          description: `${config.dates.length} agendamento(s) duplicado(s) com sucesso.`,
        });
      } catch (err) {
        logger.error("Error duplicating appointment", err, "useAppointmentForm");
        toast({
          variant: "destructive",
          description: "Erro ao duplicar agendamento(s).",
        });
      }
    }
  };

  return {
    methods,
    isCreating,
    isUpdating,
    handleSave,
    handleDelete,
    handleDuplicate,
    persistAppointment,
    scheduleOnlyRef,
    getInitialFormData,
  };
};
