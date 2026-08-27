import React from "react";
import { addDays, addWeeks, format, isAfter, isBefore, parseISO, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, Calendar as CalendarIcon, Check, Repeat, Trash2 } from "lucide-react";
import { appointmentsApi } from "@/api/v2";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { RecurringConfig } from "@/types/appointment";

const WEEKDAYS = [
  { value: 0, label: "DOM", name: "domingo" },
  { value: 1, label: "SEG", name: "segunda" },
  { value: 2, label: "TER", name: "terça" },
  { value: 3, label: "QUA", name: "quarta" },
  { value: 4, label: "QUI", name: "quinta" },
  { value: 5, label: "SEX", name: "sexta" },
  { value: 6, label: "SÁB", name: "sábado" },
];

const joinList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;

/** Datas geradas pela recorrência, a partir da data do agendamento. */
export function generateRecurringDates(startDate: Date, config: RecurringConfig): Date[] {
  if (config.days.length === 0) return [];
  const sorted = [...config.days].sort((a, b) => a.day - b.day);
  const maxSessions = config.endType === "sessions" ? config.sessions : 60;
  const endDate = config.endType === "date" && config.endDate ? parseISO(config.endDate) : null;
  const results: Date[] = [];
  let weekStart = startOfDay(addDays(startDate, -startDate.getDay()));
  let weeksChecked = 0;

  while (results.length < maxSessions && weeksChecked < 100) {
    for (const d of sorted) {
      const date = addDays(weekStart, d.day);
      if (isBefore(startOfDay(date), startOfDay(startDate))) continue;
      if (endDate && isAfter(startOfDay(date), startOfDay(endDate))) return results;
      results.push(date);
      if (results.length >= maxSessions) break;
    }
    weekStart = addWeeks(weekStart, 1);
    weeksChecked++;
  }
  return results;
}

/** Resumo em texto da recorrência — usado no botão e no card de preview. */
export function describeRecurrence(config: RecurringConfig): string {
  if (config.days.length === 0) return "Selecione ao menos um dia da semana";
  const days = joinList(
    [...config.days]
      .sort((a, b) => a.day - b.day)
      .map((d) => WEEKDAYS.find((w) => w.value === d.day)?.name ?? ""),
  );
  const time = config.days[0]?.time || "";
  const quantidade =
    config.endType === "sessions"
      ? `${config.sessions} ${config.sessions > 1 ? "sessões" : "sessão"}`
      : "Até a data limite";
  return `${quantidade} · toda ${days}${time ? ` às ${time}` : ""}`;
}

interface AppointmentRecurrenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: RecurringConfig;
  isRecurring: boolean;
  startDate: Date;
  defaultTime: string;
  patientName?: string;
  disabled?: boolean;
  /** Duração e status vão no dryRun — a capacidade do slot depende deles. */
  duration?: number;
  status?: string;
  onApply: (config: RecurringConfig) => void;
  onRemove: () => void;
}

type Conflito = { date: string; startTime: string; capacity: number; total: number };

export const AppointmentRecurrenceDialog: React.FC<AppointmentRecurrenceDialogProps> = ({
  open,
  onOpenChange,
  config,
  isRecurring,
  startDate,
  defaultTime,
  patientName,
  disabled,
  duration,
  status,
  onApply,
  onRemove,
}) => {
  const [draft, setDraft] = React.useState<RecurringConfig>(config);
  const [conflitos, setConflitos] = React.useState<Conflito[] | null>(null);
  const [checando, setChecando] = React.useState(false);

  React.useEffect(() => {
    if (open) setDraft(config);
  }, [open, config]);

  const time = draft.days[0]?.time || defaultTime || "09:00";
  const dates = React.useMemo(() => generateRecurringDates(startDate, draft), [startDate, draft]);

  /**
   * Pergunta ao servidor quais datas da série já estão lotadas, sem gravar
   * nada. Antes o usuário só descobria isso no meio da criação, com parte da
   * série já no banco.
   */
  React.useEffect(() => {
    if (!open || dates.length === 0) {
      setConflitos(null);
      return;
    }
    let cancelado = false;
    setChecando(true);
    const timer = setTimeout(async () => {
      try {
        const resposta = await appointmentsApi.createBatch({
          dryRun: true,
          duration: duration ?? 60,
          status: status ?? "agendado",
          occurrences: dates.map((d) => ({
            date: format(d, "yyyy-MM-dd"),
            start_time: draft.days.find((x) => x.day === d.getDay())?.time || time,
          })),
        });
        if (cancelado) return;
        const payload = resposta?.data as { conflicts?: Conflito[] } | undefined;
        setConflitos(payload?.conflicts ?? []);
      } catch {
        // Pré-checagem é conveniência: falhar aqui não bloqueia o usuário, o
        // servidor recusa de novo na hora de criar.
        if (!cancelado) setConflitos(null);
      } finally {
        if (!cancelado) setChecando(false);
      }
    }, 450);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [open, dates, draft.days, time, duration, status]);

  const toggleDay = (day: number) => {
    const exists = draft.days.some((d) => d.day === day);
    const days = exists
      ? draft.days.filter((d) => d.day !== day)
      : [...draft.days, { day, time }].sort((a, b) => a.day - b.day);
    setDraft({ ...draft, days });
  };

  const setTime = (value: string) =>
    setDraft({ ...draft, days: draft.days.map((d) => ({ ...d, time: value })) });

  const endDateObj = draft.endDate ? parseISO(draft.endDate) : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px] gap-0 overflow-hidden rounded-[20px] border-slate-200 p-0">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Repeat className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-[17px] font-bold tracking-tight text-slate-800">
              Agendamento Recorrente
            </DialogTitle>
            <DialogDescription className="mt-0.5 truncate text-[11.5px] font-semibold text-slate-500">
              {patientName ? `${patientName} · ` : ""}a partir de{" "}
              {format(startDate, "dd/MM/yyyy", { locale: ptBR })}
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col gap-3.5 px-5 py-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              DIAS DA SEMANA
            </span>
            <div className="flex gap-1.5">
              {WEEKDAYS.map((wd) => {
                const on = draft.days.some((d) => d.day === wd.value);
                return (
                  <button
                    key={wd.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleDay(wd.value)}
                    className={cn(
                      "flex h-10 flex-1 items-center justify-center rounded-[10px] border text-[11.5px] font-extrabold transition-colors",
                      on
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600",
                    )}
                  >
                    {wd.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
                HORÁRIO
              </span>
              <input
                type="time"
                value={time}
                disabled={disabled || draft.days.length === 0}
                onChange={(e) => setTime(e.target.value)}
                className="h-10 rounded-[10px] border border-slate-200 bg-white px-3 text-[13px] font-bold text-slate-800 outline-none focus:border-blue-400 focus:ring-[3px] focus:ring-blue-500/15 disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
                QUANTIDADE DE SESSÕES
              </span>
              <div className="flex h-10 items-center overflow-hidden rounded-[10px] border border-slate-200 bg-white">
                <button
                  type="button"
                  aria-label="Menos uma sessão"
                  disabled={disabled || draft.endType !== "sessions"}
                  onClick={() => setDraft({ ...draft, sessions: Math.max(1, draft.sessions - 1) })}
                  className="h-full w-8 text-base font-extrabold text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={draft.sessions}
                  disabled={disabled || draft.endType !== "sessions"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      sessions: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="h-full w-full min-w-0 border-0 text-center text-[13px] font-extrabold tabular-nums text-slate-800 outline-none disabled:opacity-40"
                />
                <button
                  type="button"
                  aria-label="Mais uma sessão"
                  disabled={disabled || draft.endType !== "sessions"}
                  onClick={() => setDraft({ ...draft, sessions: Math.min(200, draft.sessions + 1) })}
                  className="h-full w-8 text-base font-extrabold text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              TÉRMINO
            </span>
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={draft.endType}
                onValueChange={(v) => setDraft({ ...draft, endType: v as RecurringConfig["endType"] })}
                disabled={disabled}
              >
                <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-lg border-slate-200">
                  <SelectItem value="sessions">Após N sessões</SelectItem>
                  <SelectItem value="date">Até uma data</SelectItem>
                </SelectContent>
              </Select>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={disabled || draft.endType !== "date"}
                    className="h-10 justify-start gap-2 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800"
                  >
                    <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                    {endDateObj ? format(endDateObj, "dd/MM/yyyy", { locale: ptBR }) : "Selecionar"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDateObj}
                    onSelect={(date) =>
                      setDraft({ ...draft, endDate: date ? format(date, "yyyy-MM-dd") : "" })
                    }
                    disabled={(d) => d < startOfDay(startDate)}
                    locale={ptBR}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 rounded-[14px] bg-slate-900 px-4 py-3.5 text-white">
            <span className="text-[9.5px] font-extrabold tracking-[0.12em] text-slate-400">
              RESUMO
            </span>
            <span className="text-[15px] font-extrabold leading-snug tracking-tight">
              {describeRecurrence(draft)}
            </span>
            <span className="text-[11px] font-bold tabular-nums text-slate-400">
              {dates.length
                ? `${dates.length} sessão(ões) · de ${format(dates[0], "dd/MM/yyyy")} a ${format(
                    dates[dates.length - 1],
                    "dd/MM/yyyy",
                  )}`
                : "—"}
            </span>
          </div>

          <div aria-live="polite" className="min-h-[18px]">
            {checando && dates.length > 0 && (
              <span className="text-[11px] font-bold text-slate-400">Conferindo a agenda…</span>
            )}
            {!checando && conflitos !== null && conflitos.length === 0 && dates.length > 0 && (
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600">
                <Check className="h-3 w-3" />
                Todas as {dates.length} datas têm vaga.
              </span>
            )}
            {!checando && conflitos !== null && conflitos.length > 0 && (
              <span className="flex items-start gap-1.5 text-[11px] font-bold text-amber-700">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  {conflitos.length} de {dates.length} datas já estão lotadas:{" "}
                  {conflitos
                    .slice(0, 4)
                    .map((c) => `${c.date.slice(8, 10)}/${c.date.slice(5, 7)}`)
                    .join(", ")}
                  {conflitos.length > 4 ? ` +${conflitos.length - 4}` : ""}. Ao confirmar, o sistema
                  vai pedir autorização para agendar mesmo assim.
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-100 px-5 py-3.5">
          {isRecurring && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onRemove();
                onOpenChange(false);
              }}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remover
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
            disabled={disabled || draft.days.length === 0}
            onClick={() => {
              onApply(draft);
              onOpenChange(false);
            }}
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            <Check className="mr-2 h-4 w-4" />
            Aplicar recorrência
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
