import { describe, it, expect } from "vitest";
import { generateIcalFeed, type CalendarAppointmentItem } from "../calendarSyncService";

describe("Calendar Sync Service (DEC-019)", () => {
  const mockAppointments: CalendarAppointmentItem[] = [
    {
      id: "appt-001",
      date: "2026-09-10",
      startTime: "14:00:00",
      endTime: "15:00:00",
      status: "agendado",
      clinicName: "Mooca Fisio",
      clinicAddress: "Rua Juventus, 100 - Mooca, São Paulo/SP",
      updatedAt: "2026-09-01T10:00:00Z",
    },
    {
      id: "appt-002",
      date: "2026-09-12",
      startTime: "09:30:00",
      endTime: "10:30:00",
      status: "agendado",
      clinicName: "Mooca Fisio",
      clinicAddress: "Rua Juventus, 100 - Mooca, São Paulo/SP",
      updatedAt: "2026-09-01T10:00:00Z",
    },
  ];

  it("gera feed iCalendar RFC 5545 válido", () => {
    const ics = generateIcalFeed({
      clinicName: "Mooca Fisio",
      clinicAddress: "Rua Juventus, 100 - Mooca, São Paulo/SP",
      appointments: mockAppointments,
      discreteMode: true,
    });

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("X-WR-CALNAME:FisioFlow - Mooca Fisio");
    expect(ics).toContain("UID:appt-appt-001@moocafisio.com.br");
    expect(ics).toContain("DTSTART:20260910T140000");
    expect(ics).toContain("DTEND:20260910T150000");
    expect(ics).toContain("LOCATION:Rua Juventus, 100 - Mooca, São Paulo/SP");
    expect(ics).toContain("TRIGGER:-PT2H");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("aplica modo discreto ocultando detalhes clínicos do resumo e descrição", () => {
    const ics = generateIcalFeed({
      clinicName: "Mooca Fisio",
      appointments: mockAppointments,
      discreteMode: true,
    });

    expect(ics).toContain("SUMMARY:Fisioterapia: Mooca Fisio");
    expect(ics).toContain(
      "DESCRIPTION:Sessão agendada na clínica. Para detalhes ou remarcação, acesse o app Moocafisio.",
    );
  });
});
