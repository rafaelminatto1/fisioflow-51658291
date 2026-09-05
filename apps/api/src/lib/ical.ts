export type CalendarAppointment = {
  uid: string;
  clinicName: string;
  professionalName: string;
  appointmentKind: 'avaliação' | 'sessão';
  startsAt: string;
  endsAt: string;
  timezone: 'America/Sao_Paulo';
  address: string | null;
  cancelled?: boolean;
};

type IcsOptions = {
  generatedAt?: Date;
};

const CRLF = '\r\n';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function formatInTimezone(isoDate: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(isoDate));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${value('year')}${value('month')}${value('day')}T${value('hour')}${value('minute')}${value('second')}`;
}

function appointmentLines(appointment: CalendarAppointment, generatedAt: Date): string[] {
  const title = `${appointment.appointmentKind[0].toUpperCase()}${appointment.appointmentKind.slice(1)} - ${appointment.clinicName}`;
  const lines = [
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(appointment.uid)}`,
    `DTSTAMP:${formatUtc(generatedAt)}`,
    `DTSTART;TZID=${appointment.timezone}:${formatInTimezone(appointment.startsAt, appointment.timezone)}`,
    `DTEND;TZID=${appointment.timezone}:${formatInTimezone(appointment.endsAt, appointment.timezone)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(`Atendimento com ${appointment.professionalName}`)}`,
  ];

  if (appointment.address) lines.push(`LOCATION:${escapeIcsText(appointment.address)}`);
  if (appointment.cancelled) lines.push('STATUS:CANCELLED');
  lines.push('END:VEVENT');
  return lines;
}

function calendarLines(method: 'PUBLISH' | 'CANCEL'): string[] {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mooca Fisio//Calendário do Paciente//PT-BR',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'X-WR-TIMEZONE:America/Sao_Paulo',
  ];
}

export function buildAppointmentIcs(
  appointment: CalendarAppointment,
  options: IcsOptions = {}
): string {
  const generatedAt = options.generatedAt ?? new Date();
  return [
    ...calendarLines(appointment.cancelled ? 'CANCEL' : 'PUBLISH'),
    ...appointmentLines(appointment, generatedAt),
    'END:VCALENDAR',
    '',
  ].join(CRLF);
}

export function buildPatientFeedIcs(
  appointments: readonly CalendarAppointment[],
  options: IcsOptions = {}
): string {
  const generatedAt = options.generatedAt ?? new Date();
  return [
    ...calendarLines('PUBLISH'),
    ...appointments.flatMap((appointment) => appointmentLines(appointment, generatedAt)),
    'END:VCALENDAR',
    '',
  ].join(CRLF);
}
