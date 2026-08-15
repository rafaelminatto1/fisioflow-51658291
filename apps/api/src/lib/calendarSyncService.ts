/**
 * Calendar Sync Service (DEC-019)
 *
 * Suporte a sincronização contínua e unidirecional de agendamentos do paciente:
 * - Feed iCalendar (Apple Calendar / CalDAV / Assinatura Webcal)
 * - Provedor Google Calendar (OAuth / Calendário secundário)
 * - Provedor Microsoft Outlook
 * - Modo Discreto por padrão (sem expor dados clínicos/diagnósticos sensíveis)
 */

export interface CalendarAppointmentItem {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm:ss ou HH:mm
  endTime: string; // HH:mm:ss ou HH:mm
  status: string;
  clinicName?: string;
  clinicAddress?: string;
  updatedAt?: string | Date;
}

export interface IcalFeedOptions {
  clinicName: string;
  clinicAddress?: string;
  appointments: CalendarAppointmentItem[];
  discreteMode?: boolean; // Padrão: true (modo discreto)
}

function formatIcsDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = (dateStr || "").slice(0, 10).replace(/-/g, "");
  const timeParts = (timeStr || "00:00:00").split(":");
  const hours = (timeParts[0] || "00").padStart(2, "0");
  const minutes = (timeParts[1] || "00").padStart(2, "0");
  const seconds = (timeParts[2] || "00").slice(0, 2).padStart(2, "0");
  return `${cleanDate}T${hours}${minutes}${seconds}`;
}

function formatIcsTimestamp(date?: string | Date): string {
  const d = date ? new Date(date) : new Date();
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Gera arquivo iCalendar (.ics) canônico (RFC 5545)
 */
export function generateIcalFeed(options: IcalFeedOptions): string {
  const { clinicName, clinicAddress = "", appointments, discreteMode = true } = options;

  const nowTs = formatIcsTimestamp();

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Moocafisio//FisioFlow Calendar Sync 2.0//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:FisioFlow - ${clinicName}`,
    "X-WR-TIMEZONE:America/Sao_Paulo",
  ];

  for (const app of appointments) {
    const dtStart = formatIcsDateTime(app.date, app.startTime);
    const dtEnd = formatIcsDateTime(app.date, app.endTime);
    const lastModified = formatIcsTimestamp(app.updatedAt);

    // No modo discreto, títulos e descrições não expõem detalhes clínicos
    const summary = discreteMode
      ? `Fisioterapia: ${clinicName}`
      : `Consulta de Fisioterapia: ${clinicName}`;

    const description = discreteMode
      ? "Sessão agendada na clínica. Para detalhes ou remarcação, acesse o app Moocafisio."
      : `Sessão clínica de fisioterapia na clínica ${clinicName}. Status: ${app.status}.`;

    const location = clinicAddress || clinicName;

    lines.push(
      "BEGIN:VEVENT",
      `UID:appt-${app.id}@moocafisio.com.br`,
      `DTSTAMP:${nowTs}`,
      `LAST-MODIFIED:${lastModified}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${location}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      "STATUS:CONFIRMED",
      "TRANSP:OPAQUE",
      "BEGIN:VALARM",
      "TRIGGER:-PT2H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Lembrete de Consulta",
      "END:VALARM",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");

  return lines.join("\r\n");
}
