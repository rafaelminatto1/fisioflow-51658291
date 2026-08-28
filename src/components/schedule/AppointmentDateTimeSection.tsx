import { addDays, format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, Check, ChevronDown, Wand2 } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { AppointmentFormData } from "@/types/appointment";

interface AppointmentDateTimeSectionProps {
  disabled: boolean;
  timeSlots: string[];
  isCalendarOpen: boolean;
  setIsCalendarOpen: (open: boolean) => void;
  getMinCapacityForInterval: (day: number, time: string, duration: number) => number;
  conflictCount: number;
  onAutoSchedule?: () => void;
  watchedDateStr?: string;
  watchedTime?: string;
  watchedDuration?: number;
}

export function AppointmentDateTimeSection({
  disabled,
  timeSlots,
  isCalendarOpen,
  setIsCalendarOpen,
  getMinCapacityForInterval,
  conflictCount,
  onAutoSchedule,
  watchedDateStr,
  watchedTime,
  watchedDuration,
}: AppointmentDateTimeSectionProps) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<AppointmentFormData>();

  const resolvedDateStr = watchedDateStr ?? watch("appointment_date");
  const resolvedTime = watchedTime ?? watch("appointment_time");
  const resolvedDuration = watchedDuration ?? watch("duration");

  const watchedDate = resolvedDateStr
    ? typeof resolvedDateStr === "string"
      ? parseISO(resolvedDateStr)
      : (resolvedDateStr as Date)
    : null;

  const maxCapacity =
    watchedDate && resolvedTime && resolvedDuration
      ? getMinCapacityForInterval(watchedDate.getDay(), resolvedTime, resolvedDuration)
      : 0;
  const exceedsCapacity = conflictCount >= maxCapacity;

  return (
    <div className="space-y-3">
      {/* Design manda DATA / HORA / DURAÇÃO lado a lado; o campo de data segue
          sendo popover (e não <input type=date>) para manter os atalhos
          "Hoje / Amanhã", que o mock não modela mas a recepção usa. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex h-4 items-center">
            <Label id="date-label" className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              DATA
            </Label>
          </div>

          <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "h-10 w-full items-center justify-between rounded-[10px] border border-slate-200 bg-white px-3 text-left text-[13px] font-bold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20",
                  !watchedDate && "font-medium text-slate-400",
                  errors.appointment_date && "border-red-300 bg-red-50/30 text-red-600",
                )}
                disabled={disabled}
              >
                <span className="truncate">
                  {watchedDate
                    ? format(watchedDate, "dd/MM/yyyy", { locale: ptBR })
                    : "Selecionar"}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto overflow-hidden rounded-xl border border-slate-200 p-0 shadow-lg"
              align="start"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
                <span className="text-xs font-medium text-slate-500">Selecionar data</span>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    onClick={() => {
                      setValue("appointment_date", format(new Date(), "yyyy-MM-dd"));
                      setIsCalendarOpen(false);
                    }}
                  >
                    Hoje
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    onClick={() => {
                      setValue("appointment_date", format(addDays(new Date(), 1), "yyyy-MM-dd"));
                      setIsCalendarOpen(false);
                    }}
                  >
                    Amanhã
                  </Button>
                </div>
              </div>
              <div className="p-1">
                <Calendar
                  mode="single"
                  selected={watchedDate || undefined}
                  onSelect={(date) => {
                    if (date) setValue("appointment_date", format(date, "yyyy-MM-dd"));
                    setIsCalendarOpen(false);
                  }}
                  locale={ptBR}
                  initialFocus
                />
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex h-4 items-center justify-between">
            <Label className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              HORA
            </Label>
            {onAutoSchedule && !disabled && (
              <button
                type="button"
                className="flex h-4 items-center gap-1 rounded-md px-1.5 text-[10px] font-bold leading-none text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
                onClick={onAutoSchedule}
              >
                <Wand2 className="h-3 w-3" />
                Sugerir
              </button>
            )}
          </div>
          <Select
            value={resolvedTime}
            onValueChange={(value) => setValue("appointment_time", value)}
            disabled={disabled}
          >
            <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
              <SelectValue>{resolvedTime || "Horário"}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-60 rounded-lg border-slate-200">
              {timeSlots.map((slot) => (
                <SelectItem key={slot} value={slot} className="text-sm">
                  {slot}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex h-4 items-center">
            <Label className="text-[10.5px] font-extrabold tracking-[0.06em] text-slate-500">
              DURAÇÃO
            </Label>
          </div>
          <Select
            value={resolvedDuration?.toString()}
            onValueChange={(value) => setValue("duration", Number.parseInt(value, 10))}
            disabled={disabled}
          >
            <SelectTrigger className="h-10 rounded-[10px] border-slate-200 bg-white text-[13px] font-bold text-slate-800 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
              <SelectValue>
                {resolvedDuration ? `${resolvedDuration} min` : "Duração"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-lg border-slate-200">
              <SelectItem value="30" className="text-sm">30 min</SelectItem>
              <SelectItem value="45" className="text-sm">45 min</SelectItem>
              <SelectItem value="50" className="text-sm">50 min</SelectItem>
              <SelectItem value="60" className="text-sm">60 min</SelectItem>
              <SelectItem value="90" className="text-sm">90 min</SelectItem>
              <SelectItem value="120" className="text-sm">120 min</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {errors.appointment_date && (
        <p id="date-error" className="flex items-center gap-1 text-xs text-red-500">
          <AlertTriangle className="h-3 w-3" />
          {(errors.appointment_date as { message?: string })?.message}
        </p>
      )}

      {watchedDate && resolvedTime && (
        <div
          className={cn(
            "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors",
            exceedsCapacity
              ? "border-red-200 bg-red-50 text-red-700"
              : conflictCount > 0
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700",
          )}
        >
          {exceedsCapacity ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <Check className="h-4 w-4 shrink-0" />
          )}
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-sm">
              {exceedsCapacity
                ? "Horário indisponível"
                : conflictCount > 0
                  ? "Com outros agendamentos"
                  : "Horário disponível"}
            </span>
            <span className="text-xs opacity-80">
              {exceedsCapacity
                ? "Capacidade máxima atingida"
                : conflictCount > 0
                  ? `${conflictCount}/${maxCapacity} ocupado — ainda há vaga`
                  : "Profissional sem conflitos"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
