import { hashPatientCalendarToken, validatePatientCalendarLink } from './patientCalendarTokens';

export type CalendarLinkPurpose = 'appointment_action' | 'calendar_subscription' | 'oauth_state';

export type PatientCalendarLink = {
  organizationId: string;
  patientId: string;
  appointmentId: string | null;
  purpose: CalendarLinkPurpose;
  expiresAt: Date | string | null;
  revokedAt: Date | string | null;
};

export type CalendarAutomaticState = null | {
  mode: 'google' | 'ical_subscription' | 'local_device';
  status: 'pending' | 'active' | 'error';
};

export type PatientCalendarAppointment = {
  organizationId: string;
  patientId: string;
  appointmentId: string;
  eventUid: string;
  clinicName: string;
  professionalName: string;
  appointmentKind: 'avaliação' | 'sessão';
  startsAt: string;
  endsAt: string;
  timezone: 'America/Sao_Paulo';
  address: string | null;
  cancelled: boolean;
  automatic: CalendarAutomaticState;
};

export type CalendarActionView = Omit<
  PatientCalendarAppointment,
  'organizationId' | 'patientId' | 'eventUid' | 'cancelled'
>;

export interface PatientCalendarRepository {
  findLinkByHash(tokenHash: string): Promise<PatientCalendarLink | null>;
  findAppointmentForLink(link: PatientCalendarLink): Promise<PatientCalendarAppointment | null>;
  findAppointmentsForSubscription(link: PatientCalendarLink): Promise<PatientCalendarAppointment[]>;
}

export class CalendarLinkError extends Error {
  constructor(
    public readonly code: 'not_found' | 'gone',
    public readonly status: 404 | 410,
    public readonly reason?: 'expired' | 'revoked'
  ) {
    super(code === 'gone' ? 'Calendar link is no longer available' : 'Calendar link not found');
    this.name = 'CalendarLinkError';
  }
}

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function notFound(): CalendarLinkError {
  return new CalendarLinkError('not_found', 404);
}

function isSameTenant(link: PatientCalendarLink, appointment: PatientCalendarAppointment): boolean {
  return (
    appointment.organizationId === link.organizationId && appointment.patientId === link.patientId
  );
}

function toView(appointment: PatientCalendarAppointment): CalendarActionView {
  return {
    appointmentId: appointment.appointmentId,
    clinicName: appointment.clinicName,
    professionalName: appointment.professionalName,
    appointmentKind: appointment.appointmentKind,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    timezone: appointment.timezone,
    address: appointment.address,
    automatic: appointment.automatic,
  };
}

export function createPatientCalendarService(
  repository: PatientCalendarRepository,
  options: { now?: () => Date } = {}
) {
  const now = options.now ?? (() => new Date());

  async function resolveLink(
    token: string,
    purpose: CalendarLinkPurpose
  ): Promise<PatientCalendarLink> {
    if (!TOKEN_PATTERN.test(token)) throw notFound();
    const link = await repository.findLinkByHash(await hashPatientCalendarToken(token));
    if (!link || link.purpose !== purpose) throw notFound();

    const validity = validatePatientCalendarLink(link, now());
    if (validity !== 'valid') {
      throw new CalendarLinkError('gone', 410, validity);
    }
    return link;
  }

  return {
    async resolveAction(token: string): Promise<CalendarActionView> {
      const link = await resolveLink(token, 'appointment_action');
      if (!link.appointmentId) throw notFound();
      const appointment = await repository.findAppointmentForLink(link);
      if (
        !appointment ||
        !isSameTenant(link, appointment) ||
        appointment.appointmentId !== link.appointmentId
      ) {
        throw notFound();
      }
      return toView(appointment);
    },

    async resolveAppointmentIcs(token: string): Promise<PatientCalendarAppointment> {
      const link = await resolveLink(token, 'appointment_action');
      if (!link.appointmentId) throw notFound();
      const appointment = await repository.findAppointmentForLink(link);
      if (
        !appointment ||
        !isSameTenant(link, appointment) ||
        appointment.appointmentId !== link.appointmentId
      ) {
        throw notFound();
      }
      return appointment;
    },

    async resolveSubscription(token: string): Promise<PatientCalendarAppointment[]> {
      const link = await resolveLink(token, 'calendar_subscription');
      const appointments = await repository.findAppointmentsForSubscription(link);
      return appointments.filter((appointment) => isSameTenant(link, appointment));
    },
  };
}

export type PatientCalendarService = ReturnType<typeof createPatientCalendarService>;
