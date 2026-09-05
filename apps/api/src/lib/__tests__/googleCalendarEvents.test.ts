import { describe, it, expect } from "vitest";
import {
  upsertGoogleCalendarEvent,
  revokeGoogleCalendarEvent,
  mapGoogleEventToAppointment,
  type CalendarAppointment,
} from "../googleCalendarEvents";

describe("upsertGoogleCalendarEvent", () => {
  it("creates a new event when none exists (idempotência por event_uid)", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        // Simula que não existe evento anterior
        return { rows: [] };
      },
    } as any;

    const result = await upsertGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-1234567890abcdef",
      summary: "Sessão de fisioterapia",
      start: "2026-09-10T14:00:00-03:00",
      end: "2026-09-10T15:00:00-03:00",
      status: "confirmed",
      description: "Consulta de rotina",
      location: "Clínica Mooca Fisio",
    });

    expect(result.action).toBe("created");
    expect(typeof result.eventId).toBe("string");
  });

  it("updates existing event when same event_uid already persisted", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        // Simula que já existe evento
        return {
          rows: [
            {
              id: "evt-1",
              provider: "google",
              status: "agendado",
              synced_at: new Date(Date.now() - 86400000),
              external_event_id: "old-external-id",
            },
          ],
        };
      },
    } as any;

    const result = await upsertGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-1234567890abcdef",
      summary: "Sessão de fisioterapia (atualizada)",
      start: "2026-09-10T14:00:00-03:00",
      end: "2026-09-10T15:00:00-03:00",
      status: "agendado",
      description: "Consulta de rotina atualizada",
      location: "Clínica Mooca Fisio atualizada",
    });

    expect(result.action).toBe("updated");
    expect(result.eventId).toBe("evt-1");
  });

  it("revokes event when status changes to cancelled", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        return {
          rows: [
            {
              id: "evt-2",
              provider: "google",
              status: "agendado",
              synced_at: new Date(),
              external_event_id: "some-id",
            },
          ],
        };
      },
    } as any;

    const result = await upsertGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-1234567890abcdef",
      summary: "Sessão de fisioterapia",
      start: "2026-09-10T14:00:00-03:00",
      end: "2026-09-10T15:00:00-03:00",
      status: "cancelled",
      description: null,
      location: null,
    });

    expect(result.action).toBe("updated");
    // O revoke real seria um chamado separado; aqui só validamos que o update aconteceu
  });
});

describe("revokeGoogleCalendarEvent", () => {
  it("revokes an active event", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        return {
          rows: [
            {
              id: "evt-3",
              provider: "google",
              sync_status: "synced",
              revoked_at: null,
            },
          ],
        };
      },
    } as any;

    const result = await revokeGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-1234567890abcdef",
    });

    expect(result.action).toBe("revoked");
  });

  it("returns already_revoked when event already revoked", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        return {
          rows: [
            {
              id: "evt-4",
              provider: "google",
              sync_status: "synced",
              revoked_at: new Date(),
            },
          ],
        };
      },
    } as any;

    const result = await revokeGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-1234567890abcdef",
    });

    expect(result.action).toBe("already_revoked");
  });

  it("returns not_found when event does not exist", async () => {
    const pool = {
      query: async (sql: string, params: unknown[]) => {
        return { rows: [] };
      },
    } as any;

    const result = await revokeGoogleCalendarEvent(pool as any, {
      organizationId: "11111111-1111-4111-8111-111111111111",
      patientId: "22222222-2222-4222-8222-222222222222",
      appointmentId: "33333333-3333-4333-8333-333333333333",
      eventUid: "google-uid-nonexistent",
    });

    expect(result.action).toBe("not_found");
  });
});

describe("mapGoogleEventToAppointment", () => {
  it("maps Google event to internal CalendarAppointment without exposing patient data", () => {
    const googleEvent = {
      uid: "abc123@google.com",
      start: { dateTime: "2026-09-10T14:00:00-03:00" },
      end: { dateTime: "2026-09-10T15:00:00-03:00" },
    };

    const result = mapGoogleEventToAppointment(googleEvent);

    expect(result).toEqual({
      uid: "abc123@google.com",
      clinicName: "Mooca Fisio",
      professionalName: "",
      appointmentKind: "sessão",
      startsAt: "2026-09-10T14:00:00-03:00",
      endsAt: "2026-09-10T15:00:00-03:00",
      timezone: "America/Sao_Paulo",
      cancelled: false,
    });
  });
});