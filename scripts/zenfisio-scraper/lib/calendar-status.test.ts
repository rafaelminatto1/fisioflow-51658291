import { describe, expect, it } from "vitest";

async function loadSubject() {
  return import("./calendar-status.mjs").catch(() => ({
    classifyZenFisioCalendarEvent: () => undefined,
    normalizeZenFisioAppointmentStatus: () => undefined,
  }));
}

describe("normalizeZenFisioAppointmentStatus", () => {
  it("preserva falta sem aviso prévio", async () => {
    const { normalizeZenFisioAppointmentStatus } = await loadSubject();
    expect(normalizeZenFisioAppointmentStatus("Faltou (sem aviso prévio)")).toBe(
      "faltou_sem_aviso",
    );
  });

  it("preserva falta com aviso prévio", async () => {
    const { normalizeZenFisioAppointmentStatus } = await loadSubject();
    expect(normalizeZenFisioAppointmentStatus("Faltou (com aviso prévio)")).toBe(
      "faltou_com_aviso",
    );
  });
});

describe("classifyZenFisioCalendarEvent", () => {
  it("classifica horário bloqueado como bloqueio", async () => {
    const { classifyZenFisioCalendarEvent } = await loadSubject();
    expect(classifyZenFisioCalendarEvent({ status: "Horário bloqueado", allDay: false })).toBe(
      "blocked_slot",
    );
  });

  it("classifica feriado como bloqueio", async () => {
    const { classifyZenFisioCalendarEvent } = await loadSubject();
    expect(classifyZenFisioCalendarEvent({ status: "holiday", allDay: true })).toBe(
      "blocked_slot",
    );
  });

  it("classifica aniversário como lembrete ignorado", async () => {
    const { classifyZenFisioCalendarEvent } = await loadSubject();
    expect(classifyZenFisioCalendarEvent({ status: "Aniversário", allDay: true })).toBe(
      "birthday_reminder",
    );
  });
});

describe("rememberZenFisioDryRunPatient", () => {
  it("registra o paciente virtual nos índices por nome e ID externo", async () => {
    const subject = await loadSubject();
    const rememberZenFisioDryRunPatient =
      "rememberZenFisioDryRunPatient" in subject
        ? subject.rememberZenFisioDryRunPatient
        : () => undefined;
    const patientsByName = new Map<string, string>();
    const patientsByZenId = new Map<string, string>();

    const patientId = rememberZenFisioDryRunPatient({
      patientsByName,
      patientsByZenId,
      normalizedName: "maria silva",
      zenPatientId: "123",
    });

    expect(patientId).toBe("DRY_PATIENT:maria silva");
    expect(patientsByName.get("maria silva")).toBe(patientId);
    expect(patientsByZenId.get("123")).toBe(patientId);
  });
});

describe("toZenFisioBlockedSlot", () => {
  it("converte feriado em bloqueio de dia inteiro", async () => {
    const subject = await loadSubject();
    const toZenFisioBlockedSlot =
      "toZenFisioBlockedSlot" in subject ? subject.toZenFisioBlockedSlot : () => undefined;

    expect(
      toZenFisioBlockedSlot({
        status: "holiday",
        title: "Feriado",
        start: "2026-01-01 00:01",
        end: "2026-01-01 23:59",
        allDay: true,
      }),
    ).toEqual({
      date: "2026-01-01",
      startTime: "00:00:00",
      endTime: "23:59:00",
      isAllDay: true,
      reason: "ZenFisio: Feriado | Status original: holiday",
    });
  });

  it("converte bloqueio com horário e ID externo", async () => {
    const subject = await loadSubject();
    const toZenFisioBlockedSlot =
      "toZenFisioBlockedSlot" in subject ? subject.toZenFisioBlockedSlot : () => undefined;

    expect(
      toZenFisioBlockedSlot({
        id: 42,
        status: "Horário bloqueado",
        title: "Bloqueio",
        start: "2026-01-02 14:25:00",
        end: "2026-01-02 15:25:00",
      }),
    ).toEqual({
      date: "2026-01-02",
      startTime: "14:25:00",
      endTime: "15:25:00",
      isAllDay: false,
      reason: "ZenFisio: Bloqueio | Status original: Horário bloqueado | appointment_id: 42",
    });
  });
});
