import { describe, expect, it } from "vitest";
import { buildAppointmentIcs, buildPatientFeedIcs } from "../ical";

const appointment = {
  uid: "opaque-event-42@calendar.moocafisio.com.br",
  clinicName: "Clínica, Mooca; Unidade\nSul",
  professionalName: "Dra. Amanda",
  appointmentKind: "sessão" as const,
  startsAt: "2026-09-10T17:00:00.000Z",
  endsAt: "2026-09-10T18:00:00.000Z",
  timezone: "America/Sao_Paulo" as const,
  address: "Rua A, 10; São Paulo",
};

const generatedAt = new Date("2026-09-04T15:30:45.000Z");

describe("privacy-safe iCalendar serialization", () => {
  it("builds a single event with CRLF, stable UID, DTSTAMP and São Paulo time", () => {
    const ics = buildAppointmentIcs(appointment, { generatedAt });

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics).toContain(`UID:${appointment.uid}\r\n`);
    expect(ics).toContain("DTSTAMP:20260904T153045Z\r\n");
    expect(ics).toContain("DTSTART;TZID=America/Sao_Paulo:20260910T140000\r\n");
    expect(ics).toContain("DTEND;TZID=America/Sao_Paulo:20260910T150000\r\n");
    expect(ics).toContain("SUMMARY:Sessão - Clínica\\, Mooca\\; Unidade\\nSul\r\n");
    expect(ics).toContain("LOCATION:Rua A\\, 10\\; São Paulo\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("marks a cancelled appointment with calendar cancellation semantics", () => {
    const ics = buildAppointmentIcs(
      { ...appointment, cancelled: true },
      { generatedAt },
    );

    expect(ics).toContain("METHOD:CANCEL\r\n");
    expect(ics).toContain("STATUS:CANCELLED\r\n");
  });

  it("builds a subscription feed without clinical notes or diagnoses", () => {
    const ics = buildPatientFeedIcs(
      [appointment, { ...appointment, uid: "opaque-event-43@calendar.moocafisio.com.br" }],
      { generatedAt },
    );

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("X-WR-TIMEZONE:America/Sao_Paulo\r\n");
    expect(ics).not.toMatch(/diagn[oó]stico|observa[cç][aã]o|clinical notes/i);
  });
});
