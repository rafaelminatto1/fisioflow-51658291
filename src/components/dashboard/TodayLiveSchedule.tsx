import React from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileEdit,
  MessageCircle,
  Play,
  User,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { buildWhatsAppUrl } from "@/lib/whatsapp/buildWhatsAppUrl";
import { cn } from "@/lib/utils";
import type { AppointmentRow } from "@/types/workers";

interface TodayLiveScheduleProps {
  appointments: AppointmentRow[];
  isLoading: boolean;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; dot: string }
> = {
  agendado: {
    label: "Agendado",
    bg: "bg-sky-50 dark:bg-sky-950/30",
    text: "text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
  },
  confirmado: {
    label: "Confirmado",
    bg: "bg-blue-50 dark:bg-blue-950/30",
    text: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-500",
  },
  em_atendimento: {
    label: "Em Atendimento",
    bg: "bg-amber-50 dark:bg-amber-950/30",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500 animate-pulse",
  },
  atendido: {
    label: "Concluído",
    bg: "bg-emerald-50 dark:bg-emerald-950/30",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  concluido: {
    label: "Concluído",
    bg: "bg-emerald-50 dark:bg-emerald-950/30",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  faltou: {
    label: "No-Show / Falta",
    bg: "bg-red-50 dark:bg-red-950/30",
    text: "text-red-700 dark:text-red-300",
    dot: "bg-red-500",
  },
  cancelado: {
    label: "Cancelado",
    bg: "bg-slate-50 dark:bg-slate-900/50",
    text: "text-slate-500 dark:text-slate-400",
    dot: "bg-slate-400",
  },
};

export function TodayLiveSchedule({ appointments, isLoading }: TodayLiveScheduleProps) {
  const navigate = useNavigate();

  const handleWhatsApp = (appointment: AppointmentRow) => {
    const phone = appointment.patient_phone || appointment.telefone;
    if (!phone) return;
    const name = appointment.patient_name || appointment.nome_paciente || "Paciente";
    const firstName = name.split(" ")[0];
    const time = appointment.start_time || appointment.horario || "hoje";
    const msg = `Olá, ${firstName}! Confirmamos seu atendimento de fisioterapia na FisioFlow hoje às ${time}. Estamos te aguardando! 😊`;
    window.open(buildWhatsAppUrl(phone, msg), "_blank");
  };

  return (
    <Card className="rounded-[2rem] border border-border/60 bg-white dark:bg-slate-900 p-6 shadow-sm">
      <CardHeader className="p-0 pb-4 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Agenda em Tempo Real
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Fluxo de atendimentos do dia
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/agenda")}
          className="rounded-xl border-slate-200 dark:border-slate-800 text-xs font-bold h-8"
        >
          Abrir Agenda
        </Button>
      </CardHeader>

      <CardContent className="p-0 pt-2">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-7 w-20 rounded-lg" />
              </div>
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">
              <Calendar className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Nenhum atendimento agendado para hoje
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Aproveite para organizar prontuários pendentes ou enviar confirmações para amanhã.
            </p>
            <Button
              size="sm"
              onClick={() => navigate("/agenda")}
              className="mt-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold h-8 px-4"
            >
              Agendar Paciente
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[380px] overflow-y-auto pr-1">
            {appointments.map((appointment) => {
              const statusKey = String(appointment.status || "agendado").toLowerCase();
              const status = STATUS_CONFIG[statusKey] || STATUS_CONFIG.agendado;
              const patientName =
                appointment.patient_name || appointment.nome_paciente || "Paciente";
              const initials = patientName
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();
              const time =
                appointment.start_time || appointment.horario || appointment.time || "09:00";
              const procedure =
                appointment.type || appointment.service_name || appointment.tipo || "Fisioterapia";

              return (
                <div
                  key={appointment.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 rounded-xl px-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="text-center shrink-0 w-12 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-black text-xs text-slate-800 dark:text-slate-200">
                      {time}
                    </div>

                    <Avatar className="h-9 w-9 shrink-0 border border-border">
                      <AvatarImage src={appointment.patient_avatar} />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                        {initials}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {patientName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {procedure}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded-lg border-0 flex items-center gap-1",
                        status.bg,
                        status.text
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
                      {status.label}
                    </Badge>

                    <div className="flex items-center gap-1">
                      {(appointment.patient_phone || appointment.telefone) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleWhatsApp(appointment)}
                          className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg"
                          title="Enviar WhatsApp"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          navigate(
                            appointment.patient_id
                              ? `/patients/${appointment.patient_id}/evolution`
                              : "/evolucao-clinica"
                          )
                        }
                        className="h-8 w-8 text-primary hover:text-primary/80 hover:bg-primary/10 rounded-lg"
                        title="Evoluir / Prontuário"
                      >
                        <FileEdit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
