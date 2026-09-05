import { Hono } from 'hono';
import type { Env } from '../types/env';
import { createPool } from '../lib/db';
import { buildAppointmentIcs, buildPatientFeedIcs } from '../lib/ical';
import {
  CalendarLinkError,
  type PatientCalendarAppointment,
  type PatientCalendarService,
} from '../lib/patientCalendarService';
import { hashPatientCalendarToken } from '../lib/patientCalendarTokens';
import { createPatientCalendarRepository } from '../lib/patientCalendarRepository';
import { createPatientCalendarService } from '../lib/patientCalendarService';

export interface PatientCalendarRateLimiter {
  allow(key: string): boolean | Promise<boolean>;
}

type Dependencies = {
  service: PatientCalendarService;
  rateLimiter?: PatientCalendarRateLimiter;
};

class FixedWindowRateLimiter implements PatientCalendarRateLimiter {
  private readonly requests = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit = 30,
    private readonly windowMs = 60_000,
    private readonly now = () => Date.now()
  ) {}

  allow(key: string): boolean {
    const timestamp = this.now();
    const entry = this.requests.get(key);
    if (!entry || entry.resetAt <= timestamp) {
      this.requests.set(key, { count: 1, resetAt: timestamp + this.windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= this.limit;
  }
}

function toCalendarAppointment(appointment: PatientCalendarAppointment) {
  return {
    uid: appointment.eventUid,
    clinicName: appointment.clinicName,
    professionalName: appointment.professionalName,
    appointmentKind: appointment.appointmentKind,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    timezone: appointment.timezone,
    address: appointment.address,
    cancelled: appointment.cancelled,
  };
}

function capabilityError(error: unknown): Response {
  if (error instanceof CalendarLinkError) {
    const code = error.code === 'gone' ? 'CALENDAR_LINK_GONE' : 'CALENDAR_LINK_NOT_FOUND';
    return Response.json({ error: { code } }, { status: error.status });
  }
  return Response.json({ error: { code: 'CALENDAR_LINK_UNAVAILABLE' } }, { status: 500 });
}

export function createPublicPatientCalendarRoutes(dependencies: Dependencies) {
  const app = new Hono();
  const rateLimiter = dependencies.rateLimiter ?? new FixedWindowRateLimiter();

  app.use('*', async (c, next) => {
    const token = c.req.path.match(/\/(?:action|subscription)\/([^/]+)/)?.[1] ?? '';
    const tokenHash = await hashPatientCalendarToken(token);
    const ip =
      c.req.header('CF-Connecting-IP') ??
      c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'unknown';
    if (!(await rateLimiter.allow(`${ip}:${tokenHash}`))) {
      return c.json({ error: { code: 'RATE_LIMITED' } }, 429);
    }
    await next();
  });

  app.get('/action/:token', async (c) => {
    try {
      const view = await dependencies.service.resolveAction(c.req.param('token'));
      c.header('Cache-Control', 'private, no-store');
      return c.json(view);
    } catch (error) {
      return capabilityError(error);
    }
  });

  app.get('/action/:token/event.ics', async (c) => {
    try {
      const appointment = await dependencies.service.resolveAppointmentIcs(c.req.param('token'));
      return new Response(buildAppointmentIcs(toCalendarAppointment(appointment)), {
        headers: {
          'Cache-Control': 'private, no-store',
          'Content-Disposition': 'attachment; filename="appointment.ics"',
          'Content-Type': 'text/calendar; charset=utf-8',
        },
      });
    } catch (error) {
      return capabilityError(error);
    }
  });

  app.get('/subscription/:token/calendar.ics', async (c) => {
    try {
      const appointments = await dependencies.service.resolveSubscription(c.req.param('token'));
      return new Response(buildPatientFeedIcs(appointments.map(toCalendarAppointment)), {
        headers: {
          'Cache-Control': 'private, no-store',
          'Content-Disposition': 'inline; filename="calendar.ics"',
          'Content-Type': 'text/calendar; charset=utf-8',
        },
      });
    } catch (error) {
      return capabilityError(error);
    }
  });

  app.post('/action/:token/automatic/google/start', (c) =>
    c.json({ error: { code: 'GOOGLE_CALENDAR_NOT_AVAILABLE' } }, 501)
  );

  return app;
}

// =====================================================================
// Export padrão para PRODUÇÃO: monta repo+service a partir de `c.env`
// (lazy, cacheado por request). Mantém `createPublicPatientCalendarRoutes`
// para testes com injeção de dependências.
// =====================================================================
export const publicPatientCalendar = new Hono<{ Bindings: Env }>();

publicPatientCalendar.use('*', async (c, next) => {
  const pool = createPool(c.env);
  const repository = createPatientCalendarRepository(pool);
  const service = createPatientCalendarService(repository);
  c.set('__calendarService' as never, service);
  await next();
});

publicPatientCalendar.get('/action/:token', async (c) => {
  const service = c.get('__calendarService' as never) as ReturnType<
    typeof createPatientCalendarService
  >;
  try {
    const view = await service.resolveAction(c.req.param('token'));
    c.header('Cache-Control', 'private, no-store');
    return c.json(view);
  } catch (error) {
    return capabilityError(error);
  }
});

publicPatientCalendar.get('/action/:token/event.ics', async (c) => {
  const service = c.get('__calendarService' as never) as ReturnType<
    typeof createPatientCalendarService
  >;
  try {
    const appointment = await service.resolveAppointmentIcs(c.req.param('token'));
    return new Response(buildAppointmentIcs(toCalendarAppointment(appointment)), {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment; filename="appointment.ics"',
        'Content-Type': 'text/calendar; charset=utf-8',
      },
    });
  } catch (error) {
    return capabilityError(error);
  }
});
