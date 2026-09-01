import React from "react";
import { parseISO } from "date-fns";
import {
  CheckCircle2,
  Clock,
  NotebookPen,
  Pencil,
  Repeat,
  Stethoscope,
  User,
  Wallet,
} from "lucide-react";
import { Controller, useWatch, UseFormReturn } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MagicTextarea } from "@/components/ai/MagicTextarea";
import { cn, formatCurrency } from "@/lib/utils";
import { useStatusConfig } from "@/hooks/useStatusConfig";
import {
  formatTherapistLabel,
  THERAPIST_SELECT_NONE,
  THERAPIST_PLACEHOLDER,
} from "@/hooks/useTherapists";
import { useInterns, INTERN_SELECT_NONE, INTERN_PLACEHOLDER } from "@/hooks/useInterns";
import { type Patient } from "@/types";
import { type AppointmentFormData, type RecurringConfig } from "@/types/appointment";
import { AppointmentDateTimeSection } from "../AppointmentDateTimeSection";
import { AppointmentPatientSelectionSection } from "../AppointmentPatientSelectionSection";
import {
  AppointmentPaymentDialog,
  PAYMENT_METHOD_LABELS,
  type PaymentDraft,
} from "./AppointmentPaymentDialog";
import { useClinicPricing } from "@/hooks/useClinicPricing";
import { AppointmentRecurrenceDialog, describeRecurrence } from "./AppointmentRecurrenceDialog";

interface AppointmentInfoTabProps {
  methods: UseFormReturn<AppointmentFormData>;
  /** Atendimento veio do sistema antigo, que nao registrava pagamento. */
  paymentLegacy?: boolean;
  currentMode: "create" | "edit" | "view";
  patients: Patient[];
  patientsLoading: boolean;
  defaultPatientId?: string;
  onQuickPatientCreate: (searchTerm: string) => void;
  lastCreatedPatient: { id: string; name: string } | null;
  normalizedAppointmentPatientName: string;
  selectedPatientName: string;
  timeSlots: string[];
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  getMinCapacityForInterval: (day: number, time: string, duration: number) => number;
  conflictCount: number;
  therapists: any[];
  therapistsLoading: boolean;
  recurringConfig: RecurringConfig;
  setRecurringConfig: (config: RecurringConfig) => void;
  /** Presente quando a sessão aberta nasceu de uma recorrência já criada. */
  recurrenceGroupId?: string | null;
}

/** Rótulo de seção — versalete discreto com ícone, sem caixa em volta. */
const SectionLabel = ({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) => (
  <div className="flex items-center gap-1.5 text-[9.5px] font-extrabold tracking-[0.12em] text-slate-500">
    <Icon className="h-3.5 w-3.5" />
    {children}
  </div>
);

const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="mb-1.5 block text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
    {children}
  </span>
);

/** Status que nunca geram cobrança — o pagamento é zerado ao cair neles. */
const NON_CHARGING_STATUSES = [
  "cancelado",
  "faltou",
  "faltou_com_aviso",
  "faltou_sem_aviso",
  "nao_atendido",
  "nao_atendido_sem_cobranca",
  "remarcar",
];

export const AppointmentInfoTab: React.FC<AppointmentInfoTabProps> = ({
  methods,
  currentMode,
  patients,
  patientsLoading,
  defaultPatientId,
  onQuickPatientCreate,
  lastCreatedPatient,
  normalizedAppointmentPatientName,
  selectedPatientName,
  timeSlots,
  isCalendarOpen,
  setIsCalendarOpen,
  getMinCapacityForInterval,
  conflictCount,
  therapists,
  therapistsLoading,
  paymentLegacy,
  recurringConfig,
  setRecurringConfig,
  recurrenceGroupId,
}) => {
  const { statusConfig, allStatuses } = useStatusConfig();
  const { interns, isLoading: internsLoading } = useInterns();
  const { setValue, watch, control } = methods;

  const [payOpen, setPayOpen] = React.useState(false);
  const [recOpen, setRecOpen] = React.useState(false);

  /* `useWatch` (e nao `watch()`) porque so ele assina o campo NESTE componente
   * e forca o re-render quando o valor muda. Com `watch()` o gatilho do Select
   * ficava preso no placeholder mesmo com a escolha ja gravada no formulario. */
  const therapistId = useWatch({ control, name: "therapist_id" });
  const internId = useWatch({ control, name: "intern_id" });

  /* O rotulo do <SelectValue> e calculado dentro do <Controller> de cada campo,
   * a partir do `field.value`. Derivar de `watch()` aqui no componente pai NAO
   * funciona: o watch nao re-renderiza este componente quando o valor muda,
   * entao o gatilho ficava preso no placeholder mesmo com a escolha ja gravada
   * no formulario. (O <SelectValue> precisa dos children porque o Radix so
   * injeta o texto do item sozinho quando o valor e ""/undefined, e aqui o
   * valor vazio e a sentinela "__none__".) */

  const watchedPatientId = watch("patient_id");
  const watchedDateStr = watch("appointment_date");
  const watchedTime = watch("appointment_time");
  const watchedDuration = watch("duration");
  const watchedStatus = watch("status") || "agendado";
  const isRecurring = Boolean(watch("is_recurring"));

  const paymentStatus = watch("payment_status") || "pending";
  const paymentMethod = watch("payment_method") || "";
  const paymentAmount = Number(watch("payment_amount")) || 0;
  const installments = Number(watch("installments")) || 1;
  const packageId = watch("session_package_id") || null;

  const isViewMode = currentMode === "view";
  const isPaid = paymentStatus !== "pending";
  const isParcial = paymentStatus === "partial";

  const { precos } = useClinicPricing();
  const selectedPatient = patients?.find((p) => p.id === watchedPatientId);
  const sessionValue =
    selectedPatient?.session_value ?? (selectedPatient as any)?.sessionValue ?? precos.avulsa;

  /** Status sem cobrança limpa o pagamento — mesma regra do fluxo anterior. */
  React.useEffect(() => {
    if (!watchedStatus || !NON_CHARGING_STATUSES.includes(watchedStatus.toLowerCase())) return;
    if (paymentStatus === "pending") return;
    setValue("payment_status", "pending");
    setValue("payment_amount", 0);
    setValue("payment_method", "");
    setValue("installments", 1);
    setValue("session_package_id", null);
  }, [watchedStatus, paymentStatus, setValue]);

  const applyPayment = (draft: PaymentDraft) => {
    setValue("payment_status", draft.status);
    setValue("payment_amount", draft.amount);
    setValue("payment_method", draft.status === "paid_package" ? "" : draft.method);
    setValue("installments", draft.method === "credito" ? draft.installments : 1);
    setValue("session_package_id", draft.status === "paid_package" ? draft.packageId : null);
  };

  const clearPayment = () => {
    setValue("payment_status", "pending");
    setValue("payment_amount", 0);
    setValue("payment_method", "");
    setValue("installments", 1);
    setValue("session_package_id", null);
  };

  const startDate = React.useMemo(() => {
    if (!watchedDateStr) return new Date();
    try {
      return parseISO(watchedDateStr);
    } catch {
      return new Date();
    }
  }, [watchedDateStr]);

  const payDescription = isParcial
    ? `Falta ${formatCurrency(Math.max(0, sessionValue - paymentAmount))}${
        paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[paymentMethod]}` : ""
      }`
    : isPaid
    ? [
        paymentStatus === "paid_package"
          ? "Debitado do pacote"
          : paymentMethod
            ? PAYMENT_METHOD_LABELS[paymentMethod]
            : "Forma não informada",
        paymentMethod === "credito" && installments > 1
          ? `${installments}× de ${formatCurrency(paymentAmount / installments)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : paymentLegacy
      ? "Anterior ao registro de pagamento — sem informação"
      : // O design mostra o desconto do Pix aqui: e a informacao que a recepcao
        // usa na hora de oferecer a forma de pagamento, antes de abrir o dialogo.
        `Valor padrão do paciente · ${formatCurrency(precos.pix)} no Pix`;

  return (
    <>
      <div className="grid grid-cols-1 items-stretch gap-x-6 gap-y-3 lg:grid-cols-2">
        {/* ── Coluna esquerda: quem, quando e o que anotar ── */}
        <div className="flex min-w-0 flex-col gap-3">
          <SectionLabel icon={User}>PACIENTE</SectionLabel>
          <AppointmentPatientSelectionSection
            patients={patients}
            isLoading={patientsLoading}
            disabled={isViewMode || currentMode === "edit" || !!defaultPatientId}
            onCreateNew={onQuickPatientCreate}
            inline={true}
            fallbackPatientName={
              lastCreatedPatient?.id === watchedPatientId
                ? lastCreatedPatient.name
                : normalizedAppointmentPatientName?.trim()
                  ? normalizedAppointmentPatientName
                  : selectedPatientName || undefined
            }
            fallbackDescription={
              lastCreatedPatient?.id === watchedPatientId ? "Recém-cadastrado" : undefined
            }
          />

          <SectionLabel icon={Clock}>DATA E HORA</SectionLabel>
          <AppointmentDateTimeSection
            disabled={isViewMode}
            timeSlots={timeSlots}
            isCalendarOpen={isCalendarOpen}
            setIsCalendarOpen={setIsCalendarOpen}
            getMinCapacityForInterval={getMinCapacityForInterval}
            conflictCount={conflictCount}
            watchedDateStr={watchedDateStr}
            watchedTime={watchedTime}
            watchedDuration={watchedDuration}
          />

          <SectionLabel icon={NotebookPen}>OBSERVAÇÕES</SectionLabel>
          <MagicTextarea
            value={watch("notes") || ""}
            onValueChange={(val) => setValue("notes", val)}
            placeholder="Notas para a equipe, restrições, materiais necessários..."
            rows={3}
            disabled={isViewMode}
            className="min-h-[84px] flex-1 resize-none rounded-[10px] border-slate-200 bg-white text-sm leading-relaxed placeholder:text-slate-400 focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-500/20"
          />
        </div>

        {/* ── Coluna direita: status, recorrência, equipe e pagamento ── */}
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <FieldLabel>STATUS DO AGENDAMENTO</FieldLabel>
            <Select
              value={watchedStatus}
              onValueChange={(value) => setValue("status", value as AppointmentFormData["status"])}
              disabled={isViewMode}
            >
              <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                <SelectValue>
                  {(statusConfig[watchedStatus] || statusConfig.agendado).label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-[280px] rounded-lg border-slate-200">
                {allStatuses.map((key) => {
                  const config = statusConfig[key] || statusConfig.agendado;
                  return (
                    <SelectItem key={key} value={key} className="text-sm">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: (config as any).color }}
                        />
                        <span className="text-slate-700">{config.label}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <button
            type="button"
            disabled={isViewMode || Boolean(recurrenceGroupId)}
            onClick={() => setRecOpen(true)}
            className={cn(
              "flex items-center gap-2.5 rounded-[11px] border px-3 py-2 text-left transition-colors",
              isRecurring
                ? "border-blue-300 bg-blue-50"
                : "border-slate-200 bg-white hover:border-blue-300",
              isViewMode && "cursor-not-allowed opacity-60",
            )}
          >
            <Repeat
              className={cn(
                "h-4 w-4 shrink-0",
                isRecurring || recurrenceGroupId ? "text-blue-600" : "text-slate-400",
              )}
            />
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="whitespace-nowrap text-xs font-extrabold text-slate-800">
                {recurrenceGroupId ? "Faz parte de uma série" : "Agendamento recorrente"}
              </span>
              <span className="truncate text-[11px] font-bold text-slate-500">
                {recurrenceGroupId
                  ? "Salvar ou excluir pergunta o escopo"
                  : isRecurring
                    ? describeRecurrence(recurringConfig)
                    : "Sessão única — sem repetição"}
              </span>
            </span>
            {!recurrenceGroupId && (
              <span className="ml-auto shrink-0 text-[10.5px] font-extrabold tracking-[0.06em] text-blue-600">
                {isRecurring ? "EDITAR" : "DEFINIR"}
              </span>
            )}
          </button>

          <SectionLabel icon={Stethoscope}>EQUIPE</SectionLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>PROFISSIONAL RESPONSÁVEL</FieldLabel>
              {/*
                Controller, e nao watch() + setValue().
                `therapist_id` nao e registrado por nenhum input: com
                setValue() o valor era gravado em _formValues, mas o componente
                nao re-renderizava, entao o Select continuava exibindo o
                placeholder e voltava para "__none__". Medido no navegador: o
                setValue acontecia com o id certo, nenhum reset o desfazia, e
                mesmo assim a UI nao atualizava. O Controller registra o campo e
                fecha esse ciclo.
              */}
              <Controller
                name="therapist_id"
                control={control}
                render={({ field }) => (
              <Select
                value={field.value || THERAPIST_SELECT_NONE}
                onValueChange={(value) =>
                  field.onChange(value === THERAPIST_SELECT_NONE ? "" : value)
                }
                disabled={isViewMode || therapistsLoading}
              >
                <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                  <SelectValue>
                    {(() => {
                      // Deriva do `field.value` do Controller, NAO de um
                      // `watch()` do componente pai. O Controller re-renderiza
                      // sozinho quando o campo muda; o watch do pai nao, entao
                      // o rotulo ficava preso no placeholder mesmo com o valor
                      // ja gravado no formulario -- era exatamente este o bug
                      // de "escolhi o fisioterapeuta e nao aparece".
                      const escolhido = therapists.find((t) => t.id === (field.value || therapistId));
                      if (escolhido) return formatTherapistLabel(escolhido);
                      return therapistsLoading ? "Carregando..." : THERAPIST_PLACEHOLDER;
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  <SelectItem value={THERAPIST_SELECT_NONE} className="text-sm">
                    {THERAPIST_PLACEHOLDER}
                  </SelectItem>
                  {therapists.map((t) => (
                    <SelectItem
                      key={t.id}
                      value={t.id}
                      disabled={t.selectable === false}
                      className="text-sm"
                    >
                      {formatTherapistLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
                )}
              />
            </div>

            <div>
              <FieldLabel>ESTAGIÁRIO(A)</FieldLabel>
              <Controller
                name="intern_id"
                control={control}
                render={({ field }) => (
              <Select
                value={field.value || INTERN_SELECT_NONE}
                onValueChange={(value) =>
                  field.onChange(value === INTERN_SELECT_NONE ? "" : value)
                }
                disabled={isViewMode || internsLoading}
              >
                <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                  <SelectValue>
                    {(() => {
                      const escolhido = interns.find((i) => i.id === (field.value || internId));
                      if (escolhido) {
                        return escolhido.selectable === false
                          ? `${escolhido.name} — inativo`
                          : escolhido.name;
                      }
                      return internsLoading ? "Carregando..." : INTERN_PLACEHOLDER;
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  <SelectItem value={INTERN_SELECT_NONE} className="text-sm">
                    {INTERN_PLACEHOLDER}
                  </SelectItem>
                  {interns.map((i) => (
                    <SelectItem
                      key={i.id}
                      value={i.id}
                      disabled={i.selectable === false}
                      className="text-sm"
                    >
                      {i.selectable === false ? `${i.name} — inativo` : i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
                )}
              />
            </div>
          </div>

          {/* Rótulo e card andam juntos: com o `mt-auto` só no card, o rótulo
              ficava órfão no topo e abria um vazio no meio da coluna. */}
          <div className="mt-auto flex flex-col gap-3">
          <SectionLabel icon={Wallet}>PAGAMENTO DESTA SESSÃO</SectionLabel>
          <div
            className={cn(
              "flex items-center gap-3.5 rounded-[14px] border px-4 py-3",
              isParcial
                ? "border-amber-200 bg-amber-50"
                : isPaid
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-slate-200 bg-slate-50",
            )}
          >
            <div className="flex min-w-0 flex-col gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-[0.09em]",
                  isParcial
                    ? "bg-amber-100 text-amber-700"
                    : isPaid
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700",
                )}
              >
                {isPaid && !isParcial ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {isParcial ? "PARCIAL" : isPaid ? "PAGA" : "NÃO PAGA"}
              </span>
              <span className="text-[19px] font-extrabold tabular-nums tracking-tight text-slate-800">
                {formatCurrency(isPaid ? paymentAmount : sessionValue)}
                <span className="ml-1.5 text-[11.5px] font-bold tracking-normal text-slate-500">
                  {paymentStatus === "paid_package"
                    ? "pacote"
                    : isParcial
                      ? `recebido de ${formatCurrency(sessionValue)}`
                      : "sessão avulsa"}
                </span>
              </span>
              <span className="truncate text-[11px] font-bold text-slate-500">{payDescription}</span>
            </div>
            <button
              type="button"
              disabled={isViewMode}
              onClick={() => setPayOpen(true)}
              className={cn(
                "ml-auto inline-flex shrink-0 items-center gap-2 rounded-[11px] bg-blue-600 px-4 py-2.5 text-[13px] font-extrabold tracking-wide text-white transition-colors hover:bg-blue-700",
                isViewMode && "cursor-not-allowed opacity-60",
              )}
            >
              {isPaid ? <Pencil className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
              {isPaid ? "EDITAR" : "PAGAR"}
            </button>
          </div>
          </div>
        </div>
      </div>

      <AppointmentPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        disabled={isViewMode}
        value={{
          status: paymentStatus,
          amount: paymentAmount,
          method: paymentMethod,
          installments,
          packageId,
        }}
        onConfirm={applyPayment}
        onClear={clearPayment}
        patientId={watchedPatientId}
        patientName={selectedPatientName || normalizedAppointmentPatientName}
        sessionValue={sessionValue}
        subtitle={
          watchedTime && watchedDateStr
            ? `sessão de ${watchedDateStr.slice(8, 10)}/${watchedDateStr.slice(5, 7)} às ${watchedTime}`
            : undefined
        }
      />

      <AppointmentRecurrenceDialog
        open={recOpen}
        onOpenChange={setRecOpen}
        disabled={isViewMode}
        config={recurringConfig}
        isRecurring={isRecurring}
        startDate={startDate}
        defaultTime={watchedTime || "09:00"}
        duration={watchedDuration || 60}
        status={watchedStatus}
        patientName={selectedPatientName || normalizedAppointmentPatientName}
        onApply={(config) => {
          setRecurringConfig(config);
          setValue("is_recurring", true);
        }}
        onRemove={() => setValue("is_recurring", false)}
      />
    </>
  );
};
