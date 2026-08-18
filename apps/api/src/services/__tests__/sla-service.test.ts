import { describe, it, expect } from "vitest";
import { calculateBusinessTarget } from "../sla-service";

const DIAS_UTEIS = [1, 2, 3, 4, 5];
const INICIO = 8;
const FIM = 18;

/** Segunda-feira, 2026-08-17. */
const seg = (h: number, m = 0) => new Date(2026, 7, 17, h, m, 0, 0);

const alvo = (inicio: Date, minutos: number, dias = DIAS_UTEIS) =>
  calculateBusinessTarget(inicio, minutos, INICIO, FIM, dias);

describe("calculateBusinessTarget", () => {
  it("soma dentro do mesmo turno", () => {
    expect(alvo(seg(9), 60)).toEqual(seg(10));
    expect(alvo(seg(9, 30), 45)).toEqual(seg(10, 15));
  });

  it("empurra para a abertura quando comeca antes do expediente", () => {
    // 6h da manha + 30min de expediente = 8h30, nao 6h30.
    expect(alvo(seg(6), 30)).toEqual(seg(8, 30));
  });

  it("joga para o dia seguinte quando comeca depois do fechamento", () => {
    const r = alvo(seg(19), 30);
    expect(r.getDate()).toBe(18);
    expect(r.getHours()).toBe(8);
    expect(r.getMinutes()).toBe(30);
  });

  it("transborda o saldo para o proximo dia util", () => {
    // 17h + 2h = 1h hoje (ate 18h) + 1h amanha a partir das 8h.
    const r = alvo(seg(17), 120);
    expect(r.getDate()).toBe(18);
    expect(r.getHours()).toBe(9);
  });

  it("pula o fim de semana", () => {
    const sexta = new Date(2026, 7, 21, 17, 0, 0, 0);
    expect(sexta.getDay()).toBe(5);
    // 1h na sexta + 1h -> segunda 09:00, sem contar sabado e domingo.
    const r = alvo(sexta, 120);
    expect(r.getDay()).toBe(1);
    expect(r.getDate()).toBe(24);
    expect(r.getHours()).toBe(9);
  });

  it("trata domingo como 7, e nao como 0", () => {
    const domingo = new Date(2026, 7, 23, 10, 0, 0, 0);
    expect(domingo.getDay()).toBe(0);
    // Com domingo incluido no expediente, o prazo cai no proprio domingo.
    const r = alvo(domingo, 60, [7]);
    expect(r.getDate()).toBe(23);
    expect(r.getHours()).toBe(11);
  });

  it("nao entra em laco infinito com expediente vazio", () => {
    const r = alvo(seg(9), 60, []);
    expect(r).toBeInstanceOf(Date);
    expect(Number.isNaN(r.getTime())).toBe(false);
  });

  it("nao entra em laco infinito com turno de duracao zero", () => {
    const r = calculateBusinessTarget(seg(9), 60, 8, 8, DIAS_UTEIS);
    expect(r).toBeInstanceOf(Date);
    expect(Number.isNaN(r.getTime())).toBe(false);
  });

  it("devolve o proprio instante quando nao ha minutos a somar", () => {
    expect(alvo(seg(9), 0)).toEqual(seg(9));
  });
});
