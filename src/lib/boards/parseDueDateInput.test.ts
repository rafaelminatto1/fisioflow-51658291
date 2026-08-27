import { describe, expect, it } from "vitest";

import { parseDueDateInput } from "./parseDueDateInput";

describe("parseDueDateInput", () => {
  it("aceita uma data completa e devolve ISO", () => {
    const iso = parseDueDateInput("2026-08-25");
    expect(iso).toBeTruthy();
    expect(iso!.startsWith("2026-08-25")).toBe(true);
  });

  it("rejeita valor vazio e incompleto sem lançar", () => {
    expect(parseDueDateInput("")).toBeNull();
    expect(parseDueDateInput("2026-08")).toBeNull();
    expect(parseDueDateInput("2026")).toBeNull();
  });

  it("rejeita data sintaticamente válida mas inexistente", () => {
    // new Date("2026-13-99T12:00:00") é Invalid Date e toISOString() lançaria
    // RangeError — a regex passa, a checagem de NaN é que segura.
    expect(parseDueDateInput("2026-13-99")).toBeNull();
    expect(parseDueDateInput("2026-02-31")).toBeNull();
  });

  it("rejeita anos absurdos produzidos ao digitar o ano", () => {
    // Digitar só o "2" do ano num input[type=date] produz "0002-01-01".
    expect(parseDueDateInput("0002-01-01")).toBeNull();
    expect(parseDueDateInput("9999-01-01")).toBeNull();
  });

  it("mantém o dia escolhido ao converter para UTC", () => {
    // Meio-dia local garante que nenhum fuso do Brasil (UTC-2 a UTC-5) empurre
    // a data para o dia vizinho.
    const iso = parseDueDateInput("2026-01-01");
    expect(iso!.slice(0, 10)).toBe("2026-01-01");
  });
});
