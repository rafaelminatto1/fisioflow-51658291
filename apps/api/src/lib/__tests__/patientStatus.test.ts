import { describe, expect, it } from "vitest";
import { EM_ACOMPANHAMENTO, STATUS_PACIENTE } from "../patientStatus";

/**
 * Regressao: varias consultas filtravam por `status = 'ativo'`. A escrita passa
 * por normalizePatientStatus (routes/patients.ts), que traduz "ativo" para
 * "Em Tratamento" antes de gravar — nenhuma linha do banco tem 'ativo'. Os
 * filtros casavam zero linhas desde sempre, em silencio: o RTM nao analisava
 * ninguem e o briefing contava zero paciente sem sessao.
 */
describe("vocabulario de status de paciente", () => {
  it("nao trata 'ativo' como status valido", () => {
    // 'ativo' e apelido de entrada, nunca valor gravado.
    expect(STATUS_PACIENTE).not.toContain("ativo");
    expect(EM_ACOMPANHAMENTO).not.toContain("ativo");
  });

  it("acompanhamento cobre quem esta em tratamento", () => {
    expect(EM_ACOMPANHAMENTO).toContain("Em Tratamento");
    expect(EM_ACOMPANHAMENTO).toContain("Recuperação");
  });

  it("acompanhamento exclui quem encerrou ou nao comecou", () => {
    for (const encerrado of ["Concluído", "Alta", "Arquivado", "Inicial"]) {
      expect(EM_ACOMPANHAMENTO).not.toContain(encerrado);
    }
  });

  it("todo status de acompanhamento pertence ao vocabulario canonico", () => {
    for (const status of EM_ACOMPANHAMENTO) {
      expect(STATUS_PACIENTE).toContain(status);
    }
  });
});
