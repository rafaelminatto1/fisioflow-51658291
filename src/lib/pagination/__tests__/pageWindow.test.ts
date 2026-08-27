import { describe, expect, it } from 'vitest';
import { pageWindow } from '../pageWindow';

describe('pageWindow', () => {
  it('lista todas as páginas quando cabem sem reticências', () => {
    expect(pageWindow(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('mantém primeira e última visíveis com salto no meio', () => {
    expect(pageWindow(12, 23)).toEqual([1, null, 11, 12, 13, null, 23]);
  });

  it('não abre reticências logo depois da primeira página', () => {
    expect(pageWindow(2, 23)).toEqual([1, 2, 3, 4, null, 23]);
  });

  it('não abre reticências logo antes da última página', () => {
    expect(pageWindow(22, 23)).toEqual([1, null, 20, 21, 22, 23]);
  });

  it('nunca devolve páginas fora do intervalo', () => {
    for (const total of [1, 2, 8, 23]) {
      for (let current = 1; current <= total; current += 1) {
        const pages = pageWindow(current, total).filter((page): page is number => page !== null);
        expect(pages.every((page) => page >= 1 && page <= total)).toBe(true);
        expect(pages).toContain(current);
        expect(new Set(pages).size).toBe(pages.length);
      }
    }
  });
});
