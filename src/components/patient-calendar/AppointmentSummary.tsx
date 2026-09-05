import { CalendarDays, Clock3, MapPin } from "lucide-react";

export type CalendarActionView = {
  appointmentId: string;
  clinicName: string;
  professionalName: string;
  appointmentKind: "avaliação" | "sessão";
  startsAt: string;
  endsAt: string;
  timezone: "America/Sao_Paulo";
  address: string | null;
  automatic: null | {
    mode: "google" | "ical_subscription" | "local_device";
    status: "pending" | "active" | "error";
  };
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  weekday: "long",
  timeZone: "America/Sao_Paulo",
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Sao_Paulo",
});

export function AppointmentSummary({ appointment }: { appointment: CalendarActionView }) {
  const startsAt = new Date(appointment.startsAt);
  const endsAt = new Date(appointment.endsAt);
  const kind = appointment.appointmentKind[0].toUpperCase() + appointment.appointmentKind.slice(1);

  return (
    <section aria-labelledby="calendar-action-title" className="space-y-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white">
        <CalendarDays aria-hidden="true" className="h-6 w-6" />
      </div>
      <div className="space-y-2">
        <h1
          id="calendar-action-title"
          tabIndex={-1}
          className="text-3xl font-bold tracking-tight text-slate-950 outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-4"
        >
          {kind} agendada
        </h1>
        <p className="flex items-start gap-2 text-base font-medium text-slate-800">
          <Clock3 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <span>
            {dateFormatter.format(startsAt)} · {timeFormatter.format(startsAt)}–
            {timeFormatter.format(endsAt)}
          </span>
        </p>
        <p className="text-base text-slate-700">
          {appointment.clinicName} · {appointment.professionalName}
        </p>
        {appointment.address && (
          <p className="flex items-start gap-2 text-sm text-slate-700">
            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>{appointment.address}</span>
          </p>
        )}
      </div>
    </section>
  );
}
