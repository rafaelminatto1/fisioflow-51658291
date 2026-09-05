import { describe, it, expect } from "vitest";
import { checkPatientProximityConflicts } from "../appointmentProximity";

describe("checkPatientProximityConflicts", () => {
  const mockAppointments = [
    {
      id: "apt-1",
      patientId: "patient-123",
      patientName: "Carlos Silva",
      date: "2026-09-08",
      time: "12:00",
      status: "agendado",
    },
    {
      id: "apt-2",
      patientId: "patient-123",
      patientName: "Carlos Silva",
      date: "2026-09-07",
      time: "10:00",
      status: "atendido",
    },
    {
      id: "apt-3",
      patientId: "patient-123",
      patientName: "Carlos Silva",
      date: "2026-09-09",
      time: "14:00",
      status: "agendado",
    },
    {
      id: "apt-4",
      patientId: "patient-123",
      patientName: "Carlos Silva",
      date: "2026-09-08",
      time: "18:00",
      status: "cancelado", // Deve ser ignorado
    },
    {
      id: "apt-5",
      patientId: "other-patient",
      patientName: "Outro Paciente",
      date: "2026-09-08",
      time: "12:00",
      status: "agendado",
    },
  ];

  it("detecta conflito no mesmo dia (ex: 12:00 e agendando para 15:00)", () => {
    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-08",
      targetTime: "15:00",
      appointments: mockAppointments,
    });

    expect(result.hasConflict).toBe(true);
    expect(result.hasSameDayConflict).toBe(true);
    expect(result.hasConsecutiveConflict).toBe(true); // 09-07 e 09-09 também existem
    expect(result.conflicts.some((c) => c.type === "same_day")).toBe(true);
  });

  it("detecta conflito no mesmo dia de forma isolada quando não há dias consecutivos", () => {
    const singleDayApts = [
      {
        id: "apt-1",
        patientId: "patient-123",
        patientName: "Carlos Silva",
        date: "2026-09-15",
        time: "12:00",
        status: "agendado",
      },
    ];

    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-15",
      targetTime: "15:00",
      appointments: singleDayApts,
    });

    expect(result.hasConflict).toBe(true);
    expect(result.hasSameDayConflict).toBe(true);
    expect(result.hasConsecutiveConflict).toBe(false);
    expect(result.conflicts.length).toBe(1);
    expect(result.conflicts[0].type).toBe("same_day");
  });

  it("detecta conflito em dias consecutivos (segunda e terça)", () => {
    const mondayTuesdayApts = [
      {
        id: "apt-segunda",
        patientId: "patient-123",
        patientName: "Carlos Silva",
        date: "2026-09-07", // Segunda
        time: "10:00",
        status: "agendado",
      },
    ];

    // Agendando para Terça (2026-09-08)
    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-08",
      targetTime: "10:00",
      appointments: mondayTuesdayApts,
    });

    expect(result.hasConflict).toBe(true);
    expect(result.hasSameDayConflict).toBe(false);
    expect(result.hasConsecutiveConflict).toBe(true);
    expect(result.conflicts.length).toBe(1);
    expect(result.conflicts[0].type).toBe("consecutive_days");
    expect(result.conflicts[0].message).toContain("dia anterior");
  });

  it("ignora o próprio agendamento ao reagendar com excludeAppointmentId", () => {
    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-08",
      excludeAppointmentId: "apt-1",
      appointments: [
        {
          id: "apt-1",
          patientId: "patient-123",
          date: "2026-09-08",
          time: "12:00",
          status: "agendado",
        },
      ],
    });

    expect(result.hasConflict).toBe(false);
    expect(result.conflicts).toEqual([]);
  });

  it("ignora agendamentos cancelados", () => {
    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-08",
      appointments: [
        {
          id: "apt-cancel",
          patientId: "patient-123",
          date: "2026-09-08",
          time: "12:00",
          status: "cancelado",
        },
      ],
    });

    expect(result.hasConflict).toBe(false);
  });

  it("retorna sem conflito para datas distantes", () => {
    const result = checkPatientProximityConflicts({
      patientId: "patient-123",
      targetDate: "2026-09-20",
      appointments: mockAppointments,
    });

    expect(result.hasConflict).toBe(false);
    expect(result.conflicts).toEqual([]);
  });
});
