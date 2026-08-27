import { describe, expect, it } from "vitest";

import {
  getActiveConsentTerms,
  getRequiredConsentTypes,
  isCaptureContext,
  isConsentType,
  validateSubmittedConsents,
} from "../consentTerms";

describe("termos de consentimento", () => {
  it("expõe os quatro tipos com versão e texto não vazios", () => {
    const terms = getActiveConsentTerms();
    expect(terms).toHaveLength(4);
    for (const term of terms) {
      expect(term.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(term.text.length).toBeGreaterThan(80);
      expect(term.label.length).toBeGreaterThan(0);
    }
  });

  it("trata apenas dados pessoais como obrigatório", () => {
    // Marketing e imagem obrigatórios descaracterizariam o consentimento:
    // pela LGPD ele precisa ser livre e destacável do atendimento.
    expect(getRequiredConsentTypes()).toEqual(["dados_pessoais"]);
  });

  it("deixa claro nos textos opcionais que recusar não afeta o tratamento", () => {
    const terms = getActiveConsentTerms().filter((t) => !t.required);
    for (const term of terms.filter((t) => t.type !== "dados_sensiveis")) {
      expect(term.text.toLowerCase()).toContain("facultativo");
      expect(term.text.toLowerCase()).toContain("revogá-lo a qualquer momento");
    }
  });
});

describe("validateSubmittedConsents", () => {
  const aceite = (type: string, granted = true) => ({ type, granted });

  it("aceita quando o consentimento obrigatório vem marcado", () => {
    const result = validateSubmittedConsents([aceite("dados_pessoais")]);
    expect(result.ok).toBe(true);
    expect(result.missing).toEqual([]);
  });

  it("rejeita quando o obrigatório vem negado ou ausente", () => {
    expect(validateSubmittedConsents([]).ok).toBe(false);
    expect(validateSubmittedConsents([aceite("dados_pessoais", false)]).ok).toBe(false);
    expect(validateSubmittedConsents([aceite("dados_pessoais", false)]).missing).toEqual([
      "dados_pessoais",
    ]);
  });

  it("rejeita quando só vêm consentimentos opcionais", () => {
    const result = validateSubmittedConsents([aceite("comunicacao_marketing")]);
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(["dados_pessoais"]);
  });

  it("persiste também as recusas, não só os aceites", () => {
    // Saber que a pessoa recusou marketing é o que impede de incluí-la numa
    // campanha por engano depois. Ausência de linha não é o mesmo que "não".
    const result = validateSubmittedConsents([
      aceite("dados_pessoais"),
      aceite("comunicacao_marketing", false),
    ]);
    const marketing = result.resolved.find((r) => r.type === "comunicacao_marketing");
    expect(marketing?.granted).toBe(false);
  });

  it("resolve versão e texto do termo para congelar no registro", () => {
    const result = validateSubmittedConsents([aceite("dados_pessoais")]);
    const [resolved] = result.resolved;
    expect(resolved.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(resolved.text).toContain("LGPD");
  });

  it("descarta tipos desconhecidos sem derrubar o cadastro", () => {
    // Um cliente antigo ou uma requisição adulterada não pode inventar um tipo
    // de consentimento que a clínica não oferece — nem impedir o cadastro.
    const result = validateSubmittedConsents([aceite("dados_pessoais"), aceite("vender_dados")]);
    expect(result.ok).toBe(true);
    expect(result.resolved.map((r) => r.type)).toEqual(["dados_pessoais"]);
  });

  it("tolera entradas malformadas", () => {
    expect(validateSubmittedConsents(null).ok).toBe(false);
    expect(validateSubmittedConsents("sim").ok).toBe(false);
    expect(validateSubmittedConsents([null, 42, {}]).ok).toBe(false);
  });

  it("trata granted não-booleano como recusa", () => {
    // "true" (string) vindo de um formulário mal serializado não pode virar um
    // aceite: na dúvida sobre consentimento, o valor seguro é não.
    const result = validateSubmittedConsents([{ type: "dados_pessoais", granted: "true" }]);
    expect(result.ok).toBe(false);
  });

  it("mantém a última ocorrência quando o mesmo tipo vem duplicado", () => {
    const result = validateSubmittedConsents([
      aceite("dados_pessoais", true),
      aceite("dados_pessoais", false),
    ]);
    expect(result.ok).toBe(false);
  });
});

describe("guardas de tipo", () => {
  it("reconhece tipos e contextos válidos e recusa o resto", () => {
    expect(isConsentType("uso_imagem")).toBe(true);
    expect(isConsentType("qualquer_coisa")).toBe(false);
    expect(isCaptureContext("quiosque_clinica")).toBe(true);
    expect(isCaptureContext("outro_lugar")).toBe(false);
  });
});
