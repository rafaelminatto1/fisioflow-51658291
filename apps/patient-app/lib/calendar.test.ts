const mockCreateEventInCalendarAsync = jest.fn();

jest.mock(
  "expo-calendar",
  () => ({
    createEventInCalendarAsync: mockCreateEventInCalendarAsync,
  }),
  { virtual: true },
);

import {
  buildAppointmentCalendarEvent,
  presentAppointmentEvent,
} from "./calendar";

const appointment = {
  id: "appointment-1",
  date: "2026-09-10",
  time: "14:30",
  durationMinutes: 50,
  professionalName: "Dra. Amanda",
  location: "Rua pública, 123",
};

describe("patient appointment calendar", () => {
  beforeEach(() => {
    mockCreateEventInCalendarAsync.mockReset();
  });

  it("converts São Paulo wall time and duration deterministically", () => {
    expect(buildAppointmentCalendarEvent(appointment)).toEqual({
      title: "Sessão de fisioterapia",
      startDate: new Date("2026-09-10T17:30:00.000Z"),
      endDate: new Date("2026-09-10T18:20:00.000Z"),
      timeZone: "America/Sao_Paulo",
      location: "Rua pública, 123",
    });
  });

  it("uses a 60 minute duration and ignores clinical notes", () => {
    expect(
      buildAppointmentCalendarEvent({
        ...appointment,
        durationMinutes: undefined,
        notes: "Diagnóstico que não pode sair do app",
      }),
    ).toEqual({
      title: "Sessão de fisioterapia",
      startDate: new Date("2026-09-10T17:30:00.000Z"),
      endDate: new Date("2026-09-10T18:30:00.000Z"),
      timeZone: "America/Sao_Paulo",
      location: "Rua pública, 123",
    });
  });

  it("opens the native system editor instead of silently creating an event", async () => {
    mockCreateEventInCalendarAsync.mockResolvedValue({ action: "saved", id: "native-event" });

    await expect(presentAppointmentEvent(appointment)).resolves.toEqual({ status: "saved" });
    expect(mockCreateEventInCalendarAsync).toHaveBeenCalledWith(
      buildAppointmentCalendarEvent(appointment),
    );
  });

  it("returns an error state when the native editor is unavailable", async () => {
    mockCreateEventInCalendarAsync.mockRejectedValue(new Error("Unavailable"));

    await expect(presentAppointmentEvent(appointment)).resolves.toEqual({ status: "error" });
  });
});
