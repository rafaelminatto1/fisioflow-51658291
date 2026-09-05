import { useState } from "react";
import { CalendarPlus2, Check, Clipboard, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CalendarActionView } from "./AppointmentSummary";
import { getWorkersApiUrl } from "@/lib/api/config";

function toGoogleDate(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function buildGoogleCalendarUrl(appointment: CalendarActionView) {
  const kind =
    appointment.appointmentKind[0].toUpperCase() + appointment.appointmentKind.slice(1);
  const parameters = new URLSearchParams({
    action: "TEMPLATE",
    text: `${kind} — ${appointment.clinicName}`,
    dates: `${toGoogleDate(appointment.startsAt)}/${toGoogleDate(appointment.endsAt)}`,
    details: `Profissional: ${appointment.professionalName}`,
  });
  if (appointment.address) parameters.set("location", appointment.address);
  return `https://calendar.google.com/calendar/render?${parameters.toString()}`;
}

function copyableDetails(appointment: CalendarActionView) {
  const date = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: appointment.timezone,
  }).format(new Date(appointment.startsAt));
  return `${appointment.appointmentKind} na ${appointment.clinicName}\n${date}\nProfissional: ${appointment.professionalName}${appointment.address ? `\n${appointment.address}` : ""}`;
}

type CalendarActionButtonsProps = {
  appointment: CalendarActionView;
  token: string;
  onAutomatic: () => void;
};

export function CalendarActionButtons({
  appointment,
  token,
  onAutomatic,
}: CalendarActionButtonsProps) {
  const [showProviders, setShowProviders] = useState(false);
  const [message, setMessage] = useState("");
  const icsUrl = `${getWorkersApiUrl()}/api/public/calendar/action/${encodeURIComponent(token)}/event.ics`;

  async function copyDetails() {
    try {
      await navigator.clipboard.writeText(copyableDetails(appointment));
      setMessage("Detalhes copiados.");
    } catch {
      setMessage("Não foi possível copiar. Selecione os detalhes manualmente.");
    }
  }

  return (
    <section className="mt-8 space-y-3" aria-label="Ações de calendário">
      <Button
        type="button"
        onClick={() => setShowProviders(true)}
        className="min-h-11 w-full bg-teal-700 px-5 text-base text-white hover:bg-teal-800 focus-visible:ring-teal-700"
      >
        <CalendarPlus2 aria-hidden="true" className="mr-2 h-5 w-5" />
        Adicionar esta sessão
      </Button>
      {appointment.automatic?.status === "active" ? (
        <div
          role="status"
          className="flex min-h-11 items-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 font-semibold text-emerald-950"
        >
          <Check aria-hidden="true" className="mr-2 h-5 w-5" />
          Sincronização automática ativa · {appointment.automatic.mode === "google"
            ? "Google Calendar"
            : appointment.automatic.mode === "ical_subscription"
              ? "Calendário assinado"
              : "Este aparelho"}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={onAutomatic}
          className="min-h-11 w-full border-slate-400 bg-white px-5 text-base text-slate-900 hover:bg-slate-100"
        >
          Adicionar todas automaticamente
        </Button>
      )}

      {showProviders && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <h2 className="font-semibold text-slate-950">Onde deseja adicionar?</h2>
          <a
            href={buildGoogleCalendarUrl(appointment)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setMessage("Google Calendar aberto em uma nova aba.")}
            className="flex min-h-11 items-center rounded-xl bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
          >
            <CalendarPlus2 aria-hidden="true" className="mr-2 h-5 w-5" />
            Google Calendar
          </a>
          <a
            href={icsUrl}
            download
            onClick={() => setMessage("Arquivo de calendário preparado para download.")}
            className="flex min-h-11 items-center rounded-xl border border-slate-400 bg-white px-4 font-semibold text-slate-950 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-700 focus-visible:ring-offset-2"
          >
            <Download aria-hidden="true" className="mr-2 h-5 w-5" />
            Apple/Outlook (.ics)
          </a>
          <Button
            type="button"
            variant="outline"
            onClick={copyDetails}
            className="min-h-11 w-full justify-start border-slate-400 bg-white px-4 text-slate-950 hover:bg-slate-100"
          >
            <Clipboard aria-hidden="true" className="mr-2 h-5 w-5" />
            Copiar detalhes
          </Button>
        </div>
      )}
      <p aria-live="polite" className="min-h-6 text-sm font-medium text-teal-800">
        {message && <><Check aria-hidden="true" className="mr-1 inline h-4 w-4" />{message}</>}
      </p>
    </section>
  );
}
