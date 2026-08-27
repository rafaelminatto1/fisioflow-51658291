import React from "react";
import {
  AlertTriangle,
  Banknote,
  Check,
  CreditCard,
  FileText,
  Layers,
  QrCode,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePatientPackages } from "@/hooks/usePackages";
import { cn, formatCurrency } from "@/lib/utils";
import { NewPackagePopover } from "../NewPackagePopover";
import { MAX_PARCELAS } from "@/config/pricing";
import { useClinicPricing } from "@/hooks/useClinicPricing";

export { AVULSA_PRICE, PACOTE_PRICE, PIX_PRICE } from "@/config/pricing";
export const MAX_INSTALLMENTS = MAX_PARCELAS;

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  debito: "Cartão de débito",
  credito: "Cartão de crédito",
};

const PAYMENT_METHODS = [
  { value: "dinheiro", label: "DINHEIRO", icon: Banknote },
  { value: "pix", label: "PIX", icon: QrCode },
  { value: "debito", label: "DÉBITO", icon: CreditCard },
  { value: "credito", label: "CRÉDITO", icon: CreditCard },
] as const;

export interface PaymentDraft {
  status: string;
  amount: number;
  method: string;
  installments: number;
  packageId: string | null;
}

interface AppointmentPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: PaymentDraft;
  onConfirm: (draft: PaymentDraft) => void;
  onClear: () => void;
  patientId?: string;
  patientName?: string;
  /** Valor avulso próprio do paciente; cai no padrão da clínica quando ausente. */
  sessionValue?: number;
  subtitle?: string;
  disabled?: boolean;
}

export const AppointmentPaymentDialog: React.FC<AppointmentPaymentDialogProps> = ({
  open,
  onOpenChange,
  value,
  onConfirm,
  onClear,
  patientId,
  patientName,
  sessionValue,
  subtitle,
  disabled,
}) => {
  // A tabela da clínica manda; o valor do paciente vence sobre a avulsa.
  const { precos } = useClinicPricing();
  const avulsaPrice = sessionValue ?? precos.avulsa;
  const { data: patientPackages, isLoading: isLoadingPackages } = usePatientPackages(patientId);
  const activePackages =
    patientPackages?.filter((p) => p.status === "active" && (p.sessions_remaining || 0) > 0) || [];

  const [draft, setDraft] = React.useState<PaymentDraft>(value);
  /** Uma vez que o usuário digita o valor, paramos de sobrescrevê-lo com o padrão. */
  const [touchedAmount, setTouchedAmount] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setTouchedAmount(false);
    setDraft({
      ...value,
      status: value.status === "pending" ? "paid_single" : value.status,
      amount: value.status === "pending" ? avulsaPrice : value.amount,
    });
  }, [open, value, avulsaPrice]);

  const isPacote = draft.status === "paid_package";
  const isParcial = draft.status === "partial";
  const isCredito = draft.method === "credito";
  /** Quanto ainda falta, quando o paciente pagou só uma parte. */
  const falta = Math.max(0, avulsaPrice - (draft.amount || 0));

  const defaultUnit = (status: string, method: string) => {
    if (method === "pix") return precos.pix;
    return status === "paid_package" ? precos.pacote : avulsaPrice;
  };

  const setMode = (status: "paid_single" | "paid_package") => {
    if (status === "paid_package" && !patientId) return;
    setDraft((d) => ({
      ...d,
      status,
      amount: touchedAmount ? d.amount : defaultUnit(status, d.method),
      method: status === "paid_package" ? "" : d.method,
      installments: status === "paid_package" ? 1 : d.installments,
      packageId:
        status === "paid_package"
          ? (d.packageId ?? (activePackages.length === 1 ? activePackages[0].id : null))
          : null,
    }));
  };

  const setMethod = (method: string) =>
    setDraft((d) => ({
      ...d,
      method,
      amount: touchedAmount ? d.amount : defaultUnit(d.status, method),
      installments: method === "credito" ? d.installments : 1,
    }));

  const alternarParcial = () =>
    setDraft((d) => ({
      ...d,
      status: d.status === "partial" ? "paid_single" : "partial",
      // Pacote e parcial nao se combinam: o pacote debita a sessao inteira.
      packageId: null,
    }));

  const total = draft.amount || 0;
  const economy = Math.max(0, avulsaPrice - total);
  const canConfirm = !disabled && total > 0 && (isPacote ? Boolean(draft.packageId) : true);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[548px] gap-0 overflow-hidden rounded-[20px] border-slate-200 p-0">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Wallet className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-[17px] font-bold tracking-tight text-slate-800">
              Registrar Pagamento
            </DialogTitle>
            <DialogDescription className="mt-0.5 truncate text-[11.5px] font-semibold text-slate-500">
              {[patientName, subtitle].filter(Boolean).join(" · ") || "Sessão de fisioterapia"}
            </DialogDescription>
          </div>
        </div>

        <div className="flex max-h-[62vh] flex-col gap-3 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                mode: "paid_single" as const,
                title: "Sessão avulsa",
                icon: FileText,
                price: formatCurrency(avulsaPrice, 0),
                sub: "valor padrão por sessão",
                disabled: false,
              },
              {
                mode: "paid_package" as const,
                title: "Pacote",
                icon: Layers,
                price: formatCurrency(precos.pacote, 0),
                sub: patientId ? "debita do pacote do paciente" : "escolha o paciente",
                disabled: !patientId,
              },
            ].map((option) => {
              const on = draft.status === option.mode;
              return (
                <button
                  key={option.mode}
                  type="button"
                  disabled={disabled || option.disabled}
                  onClick={() => setMode(option.mode)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left transition-colors",
                    on ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white",
                    (disabled || option.disabled) && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center gap-1.5 text-xs font-extrabold",
                      on ? "text-blue-700" : "text-slate-700",
                    )}
                  >
                    <option.icon className="h-3.5 w-3.5" />
                    {option.title}
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 block text-[15px] font-extrabold tabular-nums",
                      on ? "text-blue-700" : "text-slate-800",
                    )}
                  >
                    {option.price}
                  </span>
                  <span className="mt-0.5 block text-[10px] font-bold text-slate-500">
                    {option.sub}
                  </span>
                </button>
              );
            })}
          </div>

          {!isPacote && (
            <button
              type="button"
              disabled={disabled}
              onClick={alternarParcial}
              className={cn(
                "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                isParcial ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white",
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border-2",
                  isParcial ? "border-amber-500 bg-amber-500" : "border-slate-300",
                )}
              >
                {isParcial && <Check className="h-2.5 w-2.5 text-white" />}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-slate-800">
                  Pagamento parcial
                </span>
                <span className="block text-[10px] font-bold text-slate-500">
                  O paciente pagou só uma parte agora
                </span>
              </span>
            </button>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              {isPacote
                ? "VALOR DA SESSÃO NO PACOTE"
                : isParcial
                  ? "VALOR RECEBIDO AGORA"
                  : "VALOR AVULSO DA SESSÃO"}
            </span>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-400">
                R$
              </span>
              <input
                type="number"
                min={0}
                step={5}
                value={draft.amount}
                disabled={disabled}
                onChange={(e) => {
                  setTouchedAmount(true);
                  setDraft((d) => ({ ...d, amount: Math.max(0, Number(e.target.value) || 0) }));
                }}
                className="h-10 w-full rounded-[10px] border border-slate-200 bg-white pl-9 pr-3 text-[13px] font-extrabold tabular-nums text-slate-800 outline-none focus:border-blue-400 focus:ring-[3px] focus:ring-blue-500/15"
              />
            </div>
            <span className="text-[10.5px] font-bold text-slate-500">
              Padrão da clínica: <b className="text-blue-600">{formatCurrency(avulsaPrice, 0)}</b>{" "}
              avulsa · <b className="text-blue-600">{formatCurrency(precos.pacote, 0)}</b> em pacote ·{" "}
              <b className="text-blue-600">{formatCurrency(precos.pix, 0)}</b> no Pix
            </span>
          </div>

          {!isPacote && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
                FORMA DE PAGAMENTO
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((m) => {
                  const on = draft.method === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setMethod(m.value)}
                      className={cn(
                        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3 py-2 text-[11.5px] font-extrabold tracking-wide transition-colors",
                        on
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600",
                      )}
                    >
                      <m.icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!isPacote && isCredito && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
                PARCELAMENTO (ATÉ {precos.maxParcelas}×)
              </span>
              <Select
                value={String(draft.installments || 1)}
                onValueChange={(v) => setDraft((d) => ({ ...d, installments: Number(v) }))}
                disabled={disabled}
              >
                <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  {Array.from({ length: precos.maxParcelas }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n === 1 ? "1× sem juros" : `${n}× de ${formatCurrency(total / n)}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {isPacote && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
                PACOTE DO PACIENTE
              </span>
              {isLoadingPackages ? (
                <div className="h-10 animate-pulse rounded-[10px] bg-slate-100" />
              ) : activePackages.length === 0 ? (
                <div className="flex flex-col gap-2">
                  <p className="flex items-start gap-1.5 text-xs font-semibold text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Nenhum pacote ativo para este paciente.
                  </p>
                  {patientId && (
                    <NewPackagePopover
                      patientId={patientId}
                      triggerLabel="Registrar 10 sessões"
                      triggerClassName="h-10 w-full rounded-[10px] border-slate-200 text-xs font-bold text-blue-700 hover:bg-blue-50"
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
                      onPackageCreated={(newPackageId) =>
                        setDraft((d) => ({ ...d, packageId: newPackageId }))
                      }
                    />
                  )}
                </div>
              ) : (
                <Select
                  value={draft.packageId ?? ""}
                  onValueChange={(v) => setDraft((d) => ({ ...d, packageId: v }))}
                  disabled={disabled}
                >
                  <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800">
                    <SelectValue placeholder="Selecione o pacote a debitar" />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg border-slate-200">
                    {activePackages.map((pkg) => (
                      <SelectItem key={pkg.id} value={pkg.id}>
                        {pkg.package?.name} ({pkg.sessions_remaining} sessões)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2.5 rounded-[14px] bg-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center text-[11.5px] font-bold text-slate-400">
              Cobrança
              <b className="ml-auto font-extrabold text-white">
                {isPacote ? "Pacote" : isParcial ? "Parcial" : "Sessão avulsa"}
              </b>
            </div>
            <div className="flex items-center text-[11.5px] font-bold text-slate-400">
              Forma
              <b className="ml-auto font-extrabold text-white">
                {isPacote
                  ? "Debitado do pacote"
                  : draft.method
                    ? `${PAYMENT_METHOD_LABELS[draft.method]}${
                        isCredito && draft.installments > 1
                          ? ` · ${draft.installments}× de ${formatCurrency(total / draft.installments)}`
                          : ""
                      }`
                    : "—"}
              </b>
            </div>
            <div className="flex items-end border-t border-white/15 pt-2.5">
              <span className="text-[10px] font-extrabold tracking-[0.12em] text-slate-400">
                TOTAL
              </span>
              <span className="ml-auto text-[28px] font-extrabold leading-none tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
            {isParcial && falta > 0 && (
              <span className="text-[11px] font-extrabold text-amber-400">
                Falta {formatCurrency(falta)} de {formatCurrency(avulsaPrice)}
              </span>
            )}
            {!isParcial && economy > 0 && (
              <span className="text-[11px] font-extrabold text-emerald-400">
                Economia de {formatCurrency(economy)} vs. o valor avulso cheio
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-100 px-5 py-3.5">
          {value.status !== "pending" && (
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                onClear();
                onOpenChange(false);
              }}
              className="text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            >
              Marcar como não paga
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="ml-auto"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              onConfirm(draft);
              onOpenChange(false);
            }}
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            <Check className="mr-2 h-4 w-4" />
            Confirmar pagamento
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
