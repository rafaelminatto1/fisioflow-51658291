import { useEffect } from "react";
import {
  AlertTriangle,
  Banknote,
  Check,
  CreditCard,
  Package,
  QrCode,
  Zap,
} from "lucide-react";
import { useFormContext } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { usePatientPackages } from "@/hooks/usePackages";
import { cn } from "@/lib/utils";
import type { AppointmentFormData } from "@/types/appointment";
import { NewPackagePopover } from "./NewPackagePopover";

const AVULSA_PRICE = 180;
const PACOTE_PRICE = 170;
export const MAX_INSTALLMENTS = 6;

const PAYMENT_METHODS = [
  { value: "pix", label: "PIX", icon: QrCode },
  { value: "dinheiro", label: "Dinheiro", icon: Banknote },
  { value: "debito", label: "Débito", icon: CreditCard },
  { value: "credito", label: "Crédito", icon: CreditCard },
] as const;

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface AppointmentPaymentTabProps {
  disabled: boolean;
  /** Atendimento anterior a migracao: o sistema antigo nao registrava pagamento. */
  paymentLegacy?: boolean;
  watchPaymentStatus: string;
  watchPaymentMethod: string;
  watchPaymentAmount: number;
  patientId?: string;
  patientName?: string;
}

export function AppointmentPaymentTab({
  disabled,
  watchPaymentStatus,
  watchPaymentMethod,
  watchPaymentAmount,
  patientId,
  patientName: _patientName,
  paymentLegacy,
}: AppointmentPaymentTabProps) {
  const { register, setValue, watch } = useFormContext<AppointmentFormData>();
  const { data: patientPackages, isLoading: isLoadingPackages } = usePatientPackages(patientId);
  const selectedPackageId = watch("session_package_id") || "";
  const installments = Number(watch("installments")) || 1;

  const activePackages =
    patientPackages?.filter((p) => p.status === "active" && (p.sessions_remaining || 0) > 0) || [];
  const selectedPackage = activePackages.find((pkg) => pkg.id === selectedPackageId) || null;
  const resolvedPackage =
    selectedPackage || (activePackages.length === 1 ? activePackages[0] : null);
  const isPaid = watchPaymentStatus !== "pending";
  const watchedStatus = watch("status");
  const isAvulsa = watchPaymentStatus === "paid_single";
  const isPacote = watchPaymentStatus === "paid_package";
  const isCredito = watchPaymentMethod === "credito";

  useEffect(() => {
    const nonChargingStatuses = [
      "cancelado",
      "faltou",
      "faltou_com_aviso",
      "faltou_sem_aviso",
      "nao_atendido",
      "nao_atendido_sem_cobranca",
      "remarcar",
    ];

    if (watchedStatus && nonChargingStatuses.includes(watchedStatus.toLowerCase())) {
      if (watchPaymentStatus !== "pending") {
        setValue("payment_status", "pending");
        setValue("payment_amount", 0);
        setValue("payment_method", "");
        setValue("installments", 1);
        setValue("session_package_id", null);
      }
    }
  }, [watchedStatus, setValue, watchPaymentStatus]);

  useEffect(() => {
    if (watchPaymentStatus !== "paid_package") return;

    if (!patientId) {
      if (selectedPackageId) {
        setValue("session_package_id", null);
      }
      return;
    }

    const packageStillValid = activePackages.some((pkg) => pkg.id === selectedPackageId);
    if (packageStillValid) return;

    if (activePackages.length === 1) {
      setValue("session_package_id", activePackages[0].id);
      return;
    }

    if (selectedPackageId) {
      setValue("session_package_id", null);
    }
  }, [activePackages, patientId, selectedPackageId, setValue, watchPaymentStatus]);

  const handlePaidChange = (checked: boolean) => {
    if (checked) {
      setValue("payment_status", "paid_single");
      setValue("payment_amount", AVULSA_PRICE);
      setValue("installments", 1);
      setValue("session_package_id", null);
    } else {
      setValue("payment_status", "pending");
      setValue("payment_amount", 0);
      setValue("payment_method", "");
      setValue("installments", 1);
      setValue("session_package_id", null);
    }
  };

  const handlePaymentTypeChange = (value: "paid_single" | "paid_package") => {
    if (value === "paid_package" && !patientId) return;
    setValue("payment_status", value);
    if (value === "paid_single") {
      setValue("payment_amount", AVULSA_PRICE);
      setValue("session_package_id", null);
    } else {
      setValue("payment_amount", PACOTE_PRICE);
      setValue("payment_method", "");
      setValue("installments", 1);
      setValue("session_package_id", activePackages.length === 1 ? activePackages[0].id : null);
    }
  };

  /** Só crédito é parcelado; qualquer outra forma volta para 1x. */
  const handleMethodChange = (method: string) => {
    setValue("payment_method", method);
    if (method !== "credito") setValue("installments", 1);
  };

  return (
    <div className="space-y-3">
      {/* Registro do pagamento */}
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5",
          isPaid ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50",
        )}
      >
        <Label htmlFor="payment-status-toggle" className="cursor-pointer">
          <span className="block text-sm font-medium text-slate-800">Sessão paga</span>
          <span className="block text-xs text-slate-500">
            {isPaid
              ? "Pagamento registrado"
              : paymentLegacy
                ? "Anterior ao registro de pagamento — sem informação"
                : "Pagamento ainda não registrado"}
          </span>
        </Label>
        <Switch
          id="payment-status-toggle"
          checked={isPaid}
          onCheckedChange={handlePaidChange}
          disabled={disabled}
          className="shrink-0 data-[state=checked]:bg-emerald-500"
        />
      </div>

      {paymentLegacy && !isPaid && (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          Este atendimento é anterior ao sistema passar a registrar pagamento — a
          maioria veio da importação do sistema antigo.{" "}
          <strong className="font-medium text-slate-700">Não é uma cobrança em aberto</strong> — é
          ausência de registro. Só marque como paga se for cobrar agora.
        </p>
      )}

      {isPaid && (
        <>
          {/* Avulso × Pacote */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500">Tipo de cobrança</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  value: "paid_single" as const,
                  label: "Avulso",
                  hint: brl(AVULSA_PRICE),
                  icon: Zap,
                  active: isAvulsa,
                  disabled: false,
                },
                {
                  value: "paid_package" as const,
                  label: "Pacote",
                  hint: patientId ? brl(PACOTE_PRICE) : "Escolha o paciente",
                  icon: Package,
                  active: isPacote,
                  disabled: !patientId,
                },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handlePaymentTypeChange(option.value)}
                  disabled={disabled || option.disabled}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
                    option.active
                      ? "border-blue-400 bg-blue-50"
                      : "border-slate-200 bg-white hover:border-slate-300",
                    (disabled || option.disabled) && "cursor-not-allowed opacity-50",
                  )}
                >
                  <option.icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      option.active ? "text-blue-600" : "text-slate-400",
                    )}
                  />
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block text-sm font-medium",
                        option.active ? "text-blue-700" : "text-slate-700",
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{option.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Valor */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500">
              {isPacote ? "Valor por sessão" : "Valor da sessão"}
            </span>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                R$
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                {...register("payment_amount", { valueAsNumber: true })}
                disabled={disabled}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold text-slate-800 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>

          {/* Forma de pagamento — apenas no avulso */}
          {isAvulsa && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-500">
                Forma de pagamento
              </span>
              <div className="grid grid-cols-4 gap-2">
                {PAYMENT_METHODS.map((method) => {
                  const isSelected = watchPaymentMethod === method.value;
                  const Icon = method.icon;
                  return (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => handleMethodChange(method.value)}
                      disabled={disabled}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-lg border px-1 py-2.5 text-xs font-medium transition-colors",
                        isSelected
                          ? "border-blue-400 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                        disabled && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <Icon
                        className={cn("h-4 w-4", isSelected ? "text-blue-600" : "text-slate-400")}
                      />
                      {method.label}
                    </button>
                  );
                })}
              </div>

              {/* Parcelamento — só crédito, até 6x */}
              {isCredito && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">Parcelas</span>
                    <span className="text-xs text-slate-500">
                      {installments}x de {brl((Number(watchPaymentAmount) || 0) / installments)}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((num) => {
                      const isSelected = installments === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setValue("installments", num)}
                          disabled={disabled}
                          className={cn(
                            "h-9 rounded-lg border text-sm font-medium transition-colors",
                            isSelected
                              ? "border-blue-400 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                            disabled && "cursor-not-allowed opacity-60",
                          )}
                        >
                          {num}x
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">Máximo de 6x sem juros.</p>
                </div>
              )}
            </div>
          )}

          {/* Pacote do paciente */}
          {isPacote && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Package className="h-3.5 w-3.5 text-slate-400" />
                  Pacote do paciente
                </span>
                {resolvedPackage && (
                  <Badge
                    variant="outline"
                    className="h-5 rounded-full border-blue-200 bg-blue-50 px-2 text-[11px] font-medium text-blue-700"
                  >
                    {resolvedPackage.sessions_remaining} restantes
                  </Badge>
                )}
              </div>

              {!patientId ? (
                <p className="text-xs text-slate-500">
                  Selecione o paciente para vincular ao pacote.
                </p>
              ) : isLoadingPackages ? (
                <div className="h-9 animate-pulse rounded-lg bg-slate-100" />
              ) : activePackages.length === 0 ? (
                <div className="space-y-2">
                  <p className="flex items-start gap-1.5 text-xs text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Nenhum pacote ativo para este paciente.
                  </p>
                  <NewPackagePopover
                    patientId={patientId}
                    triggerLabel="Registrar 10 sessões"
                    triggerClassName="h-9 w-full rounded-lg border-slate-200 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    presetPackage={{
                      name: "Pacote 10 Sessões",
                      sessionsCount: 10,
                      totalPrice: 1700,
                      validityDays: 365,
                      title: "Registrar pacote de 10 sessões",
                      description:
                        "O paciente já vem preenchido. Ao confirmar, o pacote entra no perfil e este agendamento fica vinculado ao saldo.",
                      submitLabel: "Registrar pacote",
                    }}
                    onPackageCreated={(newPackageId) => {
                      setValue("session_package_id", newPackageId);
                    }}
                  />
                </div>
              ) : activePackages.length > 1 ? (
                <Select
                  value={selectedPackageId}
                  onValueChange={(val) => setValue("session_package_id", val)}
                  disabled={disabled}
                >
                  <SelectTrigger className="h-9 rounded-lg border-slate-200 text-sm">
                    <SelectValue placeholder="Selecione o pacote a debitar" />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg border-slate-200">
                    {activePackages.map((pkg) => (
                      <SelectItem key={pkg.id} value={pkg.id} className="text-sm">
                        {pkg.package?.name} ({pkg.sessions_remaining} sessões)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  {resolvedPackage?.package?.name ?? "Pacote ativo"} — vinculado automaticamente.
                </p>
              )}

              {resolvedPackage && (resolvedPackage.sessions_remaining || 0) <= 1 && (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Última sessão deste pacote — vale oferecer renovação.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
