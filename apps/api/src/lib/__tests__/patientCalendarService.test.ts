import { describe, expect, it, vi } from "vitest";
import {
  CalendarLinkError,
  createPatientCalendarService,
  type PatientCalendarRepository,
} from "../patientCalendarService";

const link = {
  organizationId: "11111111-1111-4111-8111-111111111111",
  patientId: "22222222-2222-4222-8222-222222222222",
  appointmentId: "33333333-3333-4333-8333-333333333333",
  purpose: "appointment_action" as const,
  expiresAt: "2026-10-10T00:00:00.000Z",
  revokedAt: null,
};

const appointment = {
  organizationId: link.organizationId,
  patientId: link.patientId,
  appointmentId: link.appointmentId,
  eventUid: "opaque-uid@calendar.moocafisio.com.br",
  clinicName: "Mooca Fisio",
  professionalName: "Dra. Amanda",
  appointmentKind: "sessão" as const,
  startsAt: "2026-09-10T17:00:00.000Z",
  endsAt: "2026-09-10T18:00:00.000Z",
  timezone: "America/Sao_Paulo" as const,
  address: "Rua pública, 10",
  cancelled: false,
  automatic: null,
};

function repository(
  overrides: Partial<PatientCalendarRepository> = {},
): PatientCalendarRepository {
  return {
    findLinkByHash: vi.fn().mockResolvedValue(link),
    findAppointmentForLink: vi.fn().mockResolvedValue(appointment),
    findAppointmentsForSubscription: vi.fn().mockResolvedValue([appointment]),
    ...overrides,
  };
}

describe("patient calendar service", () => {
  it("resolves only the privacy-safe appointment linked to a valid token", async () => {
    const repo = repository();
    const service = createPatientCalendarService(repo, {
      now: () => new Date("2026-09-04T12:00:00.000Z"),
    });

    const view = await service.resolveAction("ab".repeat(32));

    expect(view).toEqual({
      appointmentId: appointment.appointmentId,
      clinicName: "Mooca Fisio",
      professionalName: "Dra. Amanda",
      appointmentKind: "sessão",
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      timezone: "America/Sao_Paulo",
      address: "Rua pública, 10",
      automatic: null,
    });
    expect(repo.findAppointmentForLink).toHaveBeenCalledWith(link);
    expect(view).not.toHaveProperty("patientId");
    expect(view).not.toHaveProperty("notes");
  });

  it("returns the same generic not-found error for unknown or malformed tokens", async () => {
    const repo = repository({ findLinkByHash: vi.fn().mockResolvedValue(null) });
    const service = createPatientCalendarService(repo);

    await expect(service.resolveAction("ab".repeat(32))).rejects.toMatchObject({
      code: "not_found",
      status: 404,
    });
    await expect(service.resolveAction("not-a-token")).rejects.toBeInstanceOf(
      CalendarLinkError,
    );
  });

  it.each([
    [{ ...link, expiresAt: "2026-09-04T11:59:59.000Z" }, "expired"],
    [{ ...link, revokedAt: "2026-09-04T11:00:00.000Z" }, "revoked"],
  ])("rejects a %s link as gone", async (inactiveLink, reason) => {
    const service = createPatientCalendarService(
      repository({ findLinkByHash: vi.fn().mockResolvedValue(inactiveLink) }),
      { now: () => new Date("2026-09-04T12:00:00.000Z") },
    );

    await expect(service.resolveAction("ab".repeat(32))).rejects.toMatchObject({
      code: "gone",
      reason,
      status: 410,
    });
  });

  it("refuses an appointment from another organization", async () => {
    const service = createPatientCalendarService(
      repository({
        findAppointmentForLink: vi.fn().mockResolvedValue({
          ...appointment,
          organizationId: "99999999-9999-4999-8999-999999999999",
        }),
      }),
    );

    await expect(service.resolveAction("ab".repeat(32))).rejects.toMatchObject({
      code: "not_found",
      status: 404,
    });
  });

  it("returns only same-tenant appointments for a subscription token", async () => {
    const subscriptionLink = {
      ...link,
      appointmentId: null,
      purpose: "calendar_subscription" as const,
    };
    const otherTenantAppointment = {
      ...appointment,
      appointmentId: "44444444-4444-4444-8444-444444444444",
      organizationId: "99999999-9999-4999-8999-999999999999",
    };
    const service = createPatientCalendarService(
      repository({
        findLinkByHash: vi.fn().mockResolvedValue(subscriptionLink),
        findAppointmentsForSubscription: vi
          .fn()
          .mockResolvedValue([appointment, otherTenantAppointment]),
      }),
    );

    const feed = await service.resolveSubscription("ab".repeat(32));

    expect(feed).toEqual([appointment]);
  });
});
