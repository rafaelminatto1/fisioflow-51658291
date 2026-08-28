import { describe, it, expect } from "vitest";
import { checkAppointmentConflict } from "@/utils/appointmentValidation";
import { contaParaCapacidade } from "@/components/schedule/shared/appointment-status";

const base = (status: string, id: string) =>
  ({
    id,
    patientId: `p-${id}`,
    patientName: "Paciente",
    date: new Date(2026, 7, 28),
    time: "08:00",
    duration: 60,
    type: "Fisioterapia",
    status,
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as any;

const checar = (appointments: any[]) =>
  checkAppointmentConflict({
    date: new Date(2026, 7, 28),
    time: "08:00",
    duration: 60,
    appointments,
  });

describe("contaParaCapacidade", () => {
  it("ocupa a vaga nos status de atendimento real", () => {
    for (const s of ["agendado", "atendido", "avaliacao", "presenca_confirmada"]) {
      expect(contaParaCapacidade(s)).toBe(true);
    }
  });

  it("não ocupa a vaga em falta, cancelamento e remarcação", () => {
    for (const s of [
      "cancelado",
      "faltou",
      "faltou_com_aviso",
      "faltou_sem_aviso",
      "nao_atendido",
      "nao_atendido_sem_cobranca",
      "remarcar",
    ]) {
      expect(contaParaCapacidade(s)).toBe(false);
    }
  });
});

describe("checkAppointmentConflict — ocupação do horário", () => {
  it("conta os atendimentos que realmente ocupam", () => {
    expect(checar([base("agendado", "1"), base("atendido", "2")]).totalConflictCount).toBe(2);
  });

  it("horário só com faltas e remarcações está LIVRE", () => {
    // Era o bug: o front via 4 ocupantes e bloqueava um horário vago.
    const resultado = checar([
      base("faltou", "1"),
      base("faltou_com_aviso", "2"),
      base("remarcar", "3"),
      base("cancelado", "4"),
    ]);
    expect(resultado.totalConflictCount).toBe(0);
    expect(resultado.hasConflict).toBe(false);
  });

  it("mistura: só os que ocupam entram na conta", () => {
    expect(
      checar([base("agendado", "1"), base("faltou", "2"), base("nao_atendido", "3")])
        .totalConflictCount,
    ).toBe(1);
  });

  it("aceita a regra por organização quando a tela passa uma", () => {
    // A clínica marcou "faltou" como ocupando vaga nas configurações.
    const resultado = checkAppointmentConflict({
      date: new Date(2026, 7, 28),
      time: "08:00",
      duration: 60,
      appointments: [base("faltou", "1")],
      ocupaCapacidade: () => true,
    });
    expect(resultado.totalConflictCount).toBe(1);
  });
});
