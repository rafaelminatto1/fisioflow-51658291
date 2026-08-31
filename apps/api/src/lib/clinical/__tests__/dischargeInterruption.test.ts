import { describe, expect, it } from "vitest";

import {
  INTERRUPTION_REASONS,
  INTERRUPTION_REASON_LABELS,
  isInterruptionReason,
  podeReconquistar,
} from "../dischargeService";

describe("motivos de interrupção", () => {
  it("tem rótulo em PT-BR para cada motivo", () => {
    for (const reason of INTERRUPTION_REASONS) {
      expect(INTERRUPTION_REASON_LABELS[reason]).toBeTruthy();
    }
  });

  it("reconhece motivos válidos e recusa o resto", () => {
    expect(isInterruptionReason("preco")).toBe(true);
    expect(isInterruptionReason("inventado")).toBe(false);
    expect(isInterruptionReason(null)).toBe(false);
  });
});

describe("podeReconquistar", () => {
  it("exclui insatisfação — campanha aqui vira avaliação negativa", () => {
    // Quem saiu insatisfeito precisa de recuperação de serviço antes de
    // qualquer oferta; mandar promoção é o pior movimento possível.
    expect(podeReconquistar("insatisfacao")).toBe(false);
  });

  it("exclui quem mudou de cidade — não tem como voltar", () => {
    expect(podeReconquistar("mudou_cidade")).toBe(false);
  });

  it("inclui preço, convênio, falta de tempo e melhora percebida", () => {
    expect(podeReconquistar("preco")).toBe(true);
    expect(podeReconquistar("convenio_encerrado")).toBe(true);
    expect(podeReconquistar("sem_tempo")).toBe(true);
    expect(podeReconquistar("melhorou_sozinho")).toBe(true);
  });

  it("trata motivo desconhecido ou ausente como NÃO reconquistável", () => {
    // NULL significa "não sabemos por que saiu". Na dúvida não se aborda:
    // incluir esse grupo equivale a não ter classificação nenhuma.
    expect(podeReconquistar(null)).toBe(false);
    expect(podeReconquistar(undefined)).toBe(false);
    expect(podeReconquistar("")).toBe(false);
    expect(podeReconquistar("qualquer_coisa")).toBe(false);
  });
});
