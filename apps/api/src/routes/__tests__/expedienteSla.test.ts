import { describe, it, expect } from "vitest";

/**
 * Reproduz `dentroDoExpediente` do cron para fixar a regra em teste.
 * A copia e proposital: a funcao vive dentro de cron.ts, que arrasta o mundo
 * inteiro ao ser importado. O que importa aqui e a regra, nao o acoplamento.
 */
function dentroDoExpediente(cfg: any, agora: Date): boolean {
  const expediente = cfg?.businessHours ?? {};
  if (expediente.always === true) return true;

  const inicio = typeof expediente.start === "number" ? expediente.start : 8;
  const fim = typeof expediente.end === "number" ? expediente.end : 18;
  const dias: number[] = Array.isArray(expediente.days) ? expediente.days : [1, 2, 3, 4, 5];

  const emSaoPaulo = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const diaSemana = emSaoPaulo.getDay() === 0 ? 7 : emSaoPaulo.getDay();
  if (!dias.includes(diaSemana)) return false;

  const hora = emSaoPaulo.getHours() + emSaoPaulo.getMinutes() / 60;
  return hora >= inicio && hora < fim;
}

/** Instante em UTC. Sao Paulo esta 3h atras. */
const utc = (iso: string) => new Date(iso);

describe("dentroDoExpediente", () => {
  it("aceita meio da tarde de terca", () => {
    // 2026-08-18 18:00Z = 15:00 em Sao Paulo, terca.
    expect(dentroDoExpediente({}, utc("2026-08-18T18:00:00Z"))).toBe(true);
  });

  it("recusa madrugada — era o alerta que acordava a recepcao", () => {
    // 2026-08-19 04:00Z = 01:00 em Sao Paulo.
    expect(dentroDoExpediente({}, utc("2026-08-19T04:00:00Z"))).toBe(false);
  });

  it("recusa depois do fechamento", () => {
    // 2026-08-18 23:00Z = 20:00 em Sao Paulo.
    expect(dentroDoExpediente({}, utc("2026-08-18T23:00:00Z"))).toBe(false);
  });

  it("recusa antes da abertura", () => {
    // 2026-08-18 09:00Z = 06:00 em Sao Paulo.
    expect(dentroDoExpediente({}, utc("2026-08-18T09:00:00Z"))).toBe(false);
  });

  it("recusa domingo mesmo em horario comercial", () => {
    // 2026-08-23 e domingo; 18:00Z = 15:00 em Sao Paulo.
    const d = utc("2026-08-23T18:00:00Z");
    expect(dentroDoExpediente({}, d)).toBe(false);
  });

  it("respeita expediente configurado pela clinica", () => {
    const cfg = { businessHours: { start: 7, end: 21, days: [1, 2, 3, 4, 5, 6] } };
    // Sabado 15:00 em Sao Paulo entra, com essa configuracao.
    expect(dentroDoExpediente(cfg, utc("2026-08-22T18:00:00Z"))).toBe(true);
    // 22:00 em Sao Paulo continua fora.
    expect(dentroDoExpediente(cfg, utc("2026-08-23T01:00:00Z"))).toBe(false);
  });

  it("permite desligar o filtro com always", () => {
    expect(dentroDoExpediente({ businessHours: { always: true } }, utc("2026-08-19T04:00:00Z"))).toBe(
      true,
    );
  });
});
