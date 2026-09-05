import { describe, expect, it, vi } from "vitest";
import type { PatientCalendarService } from "../../lib/patientCalendarService";
import { CalendarLinkError } from "../../lib/patientCalendarService";
import { hashPatientCalendarToken } from "../../lib/patientCalendarTokens";
import { createPublicPatientCalendarRoutes } from "../publicPatientCalendar";

const token = "ab".repeat(32);
const action = {
  appointmentId: "33333333-3333-4333-8333-333333333333",
  clinicName: "Mooca Fisio",
  professionalName: "Dra. Amanda",
  appointmentKind: "sessão" as const,
  startsAt: "2026-09-10T17:00:00.000Z",
  endsAt: "2026-09-10T18:00:00.000Z",
  timezone: "America/Sao_Paulo" as const,
  address: "Rua pública, 10",
  automatic: null,
};
const appointment = {
  ...action,
  organizationId: "11111111-1111-4111-8111-111111111111",
  patientId: "22222222-2222-4222-8222-222222222222",
  eventUid: "opaque-event@calendar.moocafisio.com.br",
  cancelled: false,
};

function service(
  overrides: Partial<PatientCalendarService> = {},
): PatientCalendarService {
  return {
    resolveAction: vi.fn().mockResolvedValue(action),
    resolveAppointmentIcs: vi.fn().mockResolvedValue(appointment),
    resolveSubscription: vi.fn().mockResolvedValue([appointment]),
    ...overrides,
  };
}

describe("public patient calendar routes", () => {
  it("returns a no-store privacy-safe action summary", async () => {
    const app = createPublicPatientCalendarRoutes({ service: service() });
    const response = await app.request(`/action/${token}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const payload = await response.json();
    expect(payload).toEqual(action);
    expect(JSON.stringify(payload)).not.toMatch(/patientId|organizationId|notes|token/i);
  });

  it("downloads one appointment as an iCalendar attachment", async () => {
    const app = createPublicPatientCalendarRoutes({ service: service() });
    const response = await app.request(`/action/${token}/event.ics`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(
      "text/calendar; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="appointment.ics"',
    );
    const body = await response.text();
    expect(body).toContain("BEGIN:VCALENDAR\r\n");
    expect(body).not.toMatch(/patientId|organizationId|diagn[oó]stico|observa[cç][aã]o/i);
  });

  it("serves a private subscription feed without record identifiers", async () => {
    const app = createPublicPatientCalendarRoutes({ service: service() });
    const response = await app.request(`/subscription/${token}/calendar.ics`);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="calendar.ics"',
    );
    const body = await response.text();
    expect(body).toContain("UID:opaque-event@calendar.moocafisio.com.br");
    expect(body).not.toContain(appointment.appointmentId);
    expect(body).not.toContain(appointment.patientId);
  });

  it.each([
    [new CalendarLinkError("not_found", 404), 404, "CALENDAR_LINK_NOT_FOUND"],
    [new CalendarLinkError("gone", 410, "expired"), 410, "CALENDAR_LINK_GONE"],
  ])("maps capability errors without leaking details", async (error, status, code) => {
    const app = createPublicPatientCalendarRoutes({
      service: service({ resolveAction: vi.fn().mockRejectedValue(error) }),
    });
    const response = await app.request(`/action/${token}`);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: { code } });
  });

  it("rate limits by IP and a hash rather than the plaintext token", async () => {
    const allow = vi.fn().mockResolvedValue(false);
    const app = createPublicPatientCalendarRoutes({
      service: service(),
      rateLimiter: { allow },
    });
    const response = await app.request(`/action/${token}`, {
      headers: { "CF-Connecting-IP": "203.0.113.8" },
    });

    expect(response.status).toBe(429);
    expect(allow).toHaveBeenCalledOnce();
    const key = allow.mock.calls[0][0] as string;
    expect(key).toContain("203.0.113.8");
    expect(key).toContain(await hashPatientCalendarToken(token));
    expect(key).not.toContain(token);
  });

  it("keeps automatic Google synchronization explicitly unavailable", async () => {
    const app = createPublicPatientCalendarRoutes({ service: service() });
    const response = await app.request(
      `/action/${token}/automatic/google/start`,
      { method: "POST" },
    );

    expect(response.status).toBe(501);
    expect(await response.json()).toEqual({
      error: { code: "GOOGLE_CALENDAR_NOT_AVAILABLE" },
    });
  });
});
