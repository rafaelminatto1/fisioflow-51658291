import { beforeEach, describe, expect, it } from "vitest";
import {
  RecurrenceAgent,
  expandRRULE,
  parseRRULE,
  previewOccurrences,
  validateRRULE,
} from "../RecurrenceAgent";

describe("RecurrenceAgent", () => {
  let agent: RecurrenceAgent;

  beforeEach(() => {
    agent = new RecurrenceAgent();
  });

  // Teste 1 — o caminho clinico mais comum: pacote de 12 semanas,
  // toda terça e quinta, começando 2026-09-01.
  it("validateRRULE aceita FREQ=WEEKLY com BYDAY múltiplo e persiste no state", () => {
    const rrule = "FREQ=WEEKLY;BYDAY=TU,TH;COUNT=24";
    const result = agent.validateRRULE(rrule);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.parsed.freq).toBe("WEEKLY");
    expect(result.parsed.byDay).toEqual([2, 4]); // Tue=2, Thu=4 (JS getDay)
    expect(result.parsed.count).toBe(24);
    expect(result.parsed.until).toBeNull();
    expect(result.parsed.raw).toBe(rrule);

    // State observável: última regra validada.
    const state = agent.getState();
    expect(state.lastValidatedRule).not.toBeNull();
    expect(state.lastValidatedRule?.freq).toBe("WEEKLY");
  });

  // Teste 2 — materialização do pacote acima deve dar 24 ocorrências
  // (12 semanas * 2 dias), todas terça ou quinta.
  it("expandRRULE materializa 24 ocorrências semanais (ter/qui) a partir de 2026-09-01", () => {
    const dtstart = new Date("2026-09-01T14:00:00Z"); // Tuesday
    const occurrences = expandRRULE({
      rrule: "FREQ=WEEKLY;BYDAY=TU,TH;COUNT=24",
      dtstart,
    });

    expect(occurrences).toHaveLength(24);

    // Cada ocorrência deve ser terça (2) ou quinta (4).
    for (const occ of occurrences) {
      const d = new Date(`${occ.date}T${occ.time}:00Z`);
      expect([2, 4]).toContain(d.getUTCDay());
    }

    // Primeira deve ser 2026-09-01.
    expect(occurrences[0]?.date).toBe("2026-09-01");
    // Última deve ser 12 semanas depois, na quinta (2026-09-03 + 7*11).
    // Semana 1: 09-01 (ter), 09-03 (qui). Semana 12: 11-17 (ter), 11-19 (qui).
    expect(occurrences[23]?.date).toBe("2026-11-19");
  });

  // Teste 3 — segurança: input malicioso / malformado NÃO derruba o
  // agente e devolve erro legível em vez de aceitar.
  it("validateRRULE rejeita RRULE inválido sem lançar exceção", () => {
    const cases = [
      "",
      "RRULE:",
      "FREQ=HORLY;BYDAY=MO", // FREQ errado (era pra ser HOURLY)
      "FREQ=WEEKLY;COUNT=-5", // COUNT negativo
      "FREQ=WEEKLY;COUNT=10;UNTIL=20261231T235959Z", // ambos juntos
      "FREQ=WEEKLY;BYDAY=XX", // BYDAY desconhecido
    ];

    for (const rrule of cases) {
      const result = agent.validateRRULE(rrule);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.length).toBeGreaterThan(0);
      }
    }

    // State não foi poluído por nenhuma chamada inválida.
    const state = agent.getState();
    expect(state.lastValidatedRule).toBeNull();
  });

  // Teste 4 — previewOccurrences expõe o caminho "sem throw" para a
  // rota HTTP e conta ocorrências corretamente; também respeita MAX.
  it("previewOccurrences devolve lista materializada, conta no state e respeita COUNT", () => {
    const dtstart = new Date("2026-09-01T09:00:00Z");

    // 5 sessões semanais em segunda-feira.
    const result = agent.previewOccurrences({
      rrule: "FREQ=WEEKLY;BYDAY=MO;COUNT=5",
      dtstart,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.occurrences).toHaveLength(5);
    expect(result.occurrences.map((o) => o.date)).toEqual([
      "2026-09-07", // Mon 1
      "2026-09-14", // Mon 2
      "2026-09-21",
      "2026-09-28",
      "2026-10-05",
    ]);
    expect(result.occurrences.every((o) => o.time === "09:00")).toBe(true);

    // State atualizado.
    expect(agent.getState().lastPreviewCount).toBe(5);

    // Caminho de erro do preview (não-throw).
    const err = previewOccurrences({ rrule: "FREQ=INVALID", dtstart });
    expect(err.ok).toBe(false);

    // Função pura exportada também funciona.
    const direct = parseRRULE("FREQ=DAILY;INTERVAL=2;COUNT=3");
    expect(direct.freq).toBe("DAILY");
    expect(direct.interval).toBe(2);
    expect(direct.count).toBe(3);
  });
});