import { describe, it, expect } from "vitest";
import {
  generateNfseServiceText,
  formatDatesWithTuss,
  type GenerateNfseTextOptions,
} from "../nfseTextGenerator";

describe("NFS-e Service Text Generator (DEC-021)", () => {
  const baseCompany = {
    legalName: "Empresa Exemplo Ltda",
    cnpj: "00.000.000/0001-00",
    councilName: "crefito",
    responsibleProfessionalName: "Profissional Exemplo",
    councilNumber: "000000",
    councilType: "F",
    councilUf: "SP",
    phone: "11 900000000",
  };

  const basePatient = {
    fullName: "Fulano de Tal",
    cpf: "00000000000",
  };

  it("formata lista de datas com TUSS usando 'e' para o último item", () => {
    const sessions = [
      { date: "2030-01-01", tussCode: "00000000", priceCents: 17000 },
      { date: "2030-01-03", tussCode: "00000000", priceCents: 17000 },
      { date: "2030-01-05", tussCode: "00000000", priceCents: 17000 },
    ];

    const formatted = formatDatesWithTuss(sessions);
    expect(formatted).toBe(
      "01/01/2030 (realizou o código TUSS: 00000000 ), 03/01/2030 (realizou o código TUSS: 00000000 ) e 05/01/2030 (realizou o código TUSS: 00000000 )",
    );
  });

  it("gera o texto canônico de múltiplas sessões com precisão", () => {
    const options: GenerateNfseTextOptions = {
      patient: basePatient,
      procedureName: "RPG",
      company: baseCompany,
      sessions: [
        { date: "2030-01-01", tussCode: "00000000", priceCents: 17000 },
        { date: "2030-01-03", tussCode: "00000000", priceCents: 17000 },
        { date: "2030-01-05", tussCode: "00000000", priceCents: 17000 },
      ],
    };

    const text = generateNfseServiceText(options);

    expect(text).toContain("Fulano de Tal, CPF de número 000.000.000-00");
    expect(text).toContain("realizou 3 sessões de RPG");
    expect(text).toContain("R$ 510,00 correspondentes a R$ 170,00 de cada sessão");
    expect(text).toContain("Empresa Exemplo Ltda, CNPJ: 00.000.000/0001-00");
    expect(text).toContain("Conselho: crefito - Nome: Profissional Exemplo");
    expect(text).toContain("Número do conselho/ 000000 – F SP");
    expect(text).toContain("Telefone 11 900000000");
  });

  it("gera o texto detalhado para sessão única com justificativa clínica", () => {
    const options: GenerateNfseTextOptions = {
      patient: basePatient,
      procedureName: "Fisioterapia Pós-Operatória",
      company: {
        ...baseCompany,
        address: "Rua Exemplo, 100 - Mooca, São Paulo/SP",
      },
      detailedSingleSessionMode: true,
      clinicalJustification: "Reabilitação imediata pós artroscopia de joelho direito",
      sessions: [
        {
          date: "2030-02-10",
          tussCode: "20103013",
          tussDescription: "Reabilitação musculoesquelética",
          priceCents: 25000,
        },
      ],
    };

    const text = generateNfseServiceText(options);

    expect(text).toContain("Paciente Fulano de Tal, CPF de número 000.000.000-00");
    expect(text).toContain("realizou 1 sessão de Fisioterapia Pós-Operatória no dia 10/02/2030");
    expect(text).toContain("código TUSS 20103013 — Reabilitação musculoesquelética");
    expect(text).toContain("Reabilitação imediata pós artroscopia de joelho direito");
    expect(text).toContain("R$ 250,00");
  });

  it("não inclui a linha da Lei 12.741 por padrão, mas inclui quando configurado", () => {
    const defaultText = generateNfseServiceText({
      patient: basePatient,
      procedureName: "Fisioterapia",
      company: baseCompany,
      sessions: [{ date: "2030-01-01", tussCode: "00000000", priceCents: 15000 }],
    });
    expect(defaultText).not.toContain("Lei 12.741/2012");

    const withTaxText = generateNfseServiceText({
      patient: basePatient,
      procedureName: "Fisioterapia",
      company: baseCompany,
      includeLei12741: true,
      sessions: [{ date: "2030-01-01", tussCode: "00000000", priceCents: 15000 }],
    });
    expect(withTaxText).toContain("Conforme Lei 12.741/2012");
  });
});
