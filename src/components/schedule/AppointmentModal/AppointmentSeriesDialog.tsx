import React from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, CalendarRange, Check, Trash2 } from "lucide-react";
import { appointmentsApi } from "@/api/v2";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export type SeriesScope = "one" | "future" | "all";

const SCOPES: { value: SeriesScope; label: string; hint: string }[] = [
  { value: "one", label: "Só esta sessão", hint: "As outras da série ficam como estão" },
  { value: "future", label: "Esta e as futuras", hint: "A partir da data desta sessão" },
  { value: "all", label: "Toda a série", hint: "Inclusive as sessões já passadas" },
];

interface AppointmentSeriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recurrenceGroupId: string;
  /** Data da sessão aberta — vira o corte do escopo "esta e as futuras". */
  appointmentDate: string;
  /** Campos a propagar quando a ação é editar. */
  changes?: Record<string, unknown>;
  action: "edit" | "delete";
  onDone: () => void;
  /** Chamado quando o usuário escolhe "só esta sessão" — segue o fluxo normal. */
  onSingle: () => void;
}

export const AppointmentSeriesDialog: React.FC<AppointmentSeriesDialogProps> = ({
  open,
  onOpenChange,
  recurrenceGroupId,
  appointmentDate,
  changes,
  action,
  onDone,
  onSingle,
}) => {
  const [scope, setScope] = React.useState<SeriesScope>("one");
  const [total, setTotal] = React.useState<number | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setScope("one");
    let cancelado = false;
    appointmentsApi
      .getSeries(recurrenceGroupId)
      .then((r) => {
        if (!cancelado) setTotal(Array.isArray(r?.data) ? r.data.length : null);
      })
      .catch(() => {
        if (!cancelado) setTotal(null);
      });
    return () => {
      cancelado = true;
    };
  }, [open, recurrenceGroupId]);

  const dataLegivel = (() => {
    try {
      return format(new Date(`${appointmentDate}T12:00:00`), "dd/MM/yyyy", { locale: ptBR });
    } catch {
      return appointmentDate;
    }
  })();

  const confirmar = async () => {
    if (scope === "one") {
      onSingle();
      onOpenChange(false);
      return;
    }

    setEnviando(true);
    try {
      if (action === "delete") {
        const r = await appointmentsApi.deleteSeries(recurrenceGroupId, {
          scope,
          fromDate: appointmentDate,
        });
        toast({
          title: "Série atualizada",
          description: `${r?.data?.deleted ?? 0} sessões excluídas.`,
        });
      } else {
        const r = await appointmentsApi.updateSeries(recurrenceGroupId, {
          scope,
          fromDate: appointmentDate,
          ...changes,
        });
        toast({
          title: "Série atualizada",
          description: `${r?.data?.updated ?? 0} sessões alteradas.`,
        });
      }
      onDone();
      onOpenChange(false);
    } catch (erro: any) {
      toast({
        variant: "destructive",
        title: "Não deu para atualizar a série",
        description: erro?.payload?.error || erro?.message || "Tente novamente.",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] gap-0 overflow-hidden rounded-[20px] border-slate-200 p-0">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              action === "delete" ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600",
            )}
          >
            {action === "delete" ? (
              <Trash2 className="h-4 w-4" />
            ) : (
              <CalendarRange className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-[17px] font-bold tracking-tight text-slate-800">
              {action === "delete" ? "Excluir agendamento" : "Salvar alterações"}
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-[11.5px] font-semibold text-slate-500">
              Esta sessão faz parte de uma série
              {total ? ` de ${total} sessões` : ""} · {dataLegivel}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col gap-2 px-5 py-4">
          {SCOPES.map((opcao) => (
            <button
              key={opcao.value}
              type="button"
              onClick={() => setScope(opcao.value)}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors",
                scope === opcao.value
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-200 bg-white hover:border-slate-300",
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                  scope === opcao.value ? "border-blue-600 bg-blue-600" : "border-slate-300",
                )}
              >
                {scope === opcao.value && <Check className="h-2.5 w-2.5 text-white" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-extrabold text-slate-800">
                  {opcao.label}
                </span>
                <span className="block text-[11px] font-bold text-slate-500">{opcao.hint}</span>
              </span>
            </button>
          ))}

          {action === "edit" && scope !== "one" && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              Data, horário e pagamento não são propagados — cada sessão da série tem os seus.
            </p>
          )}
        </div>

        <div className="flex gap-2 border-t border-slate-100 px-5 py-3.5">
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
            disabled={enviando}
            onClick={confirmar}
            className={cn(
              "text-white",
              action === "delete"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-600 hover:bg-blue-700",
            )}
          >
            {enviando ? "Aplicando…" : action === "delete" ? "Excluir" : "Aplicar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
