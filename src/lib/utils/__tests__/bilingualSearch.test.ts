import { describe, expect, it } from 'vitest';
import { expandSearchQuery } from '../bilingualSearch';

/**
 * Regressao: a expansao casava por substring, e siglas curtas puxavam entradas
 * sem relacao. "LCA" esta dentro de a-lca-nce, ca-lca-nhar, ca-lca-neo e a-lca,
 * entao buscar LCA devolvia fascite plantar e kettlebell junto com o ligamento
 * cruzado — 58 termos no total.
 */
describe('expandSearchQuery', () => {
  it('expande LCA para os equivalentes corretos', () => {
    const termos = expandSearchQuery('LCA');
    expect(termos).toContain('acl');
    expect(termos).toContain('ligamento cruzado anterior');
    expect(termos).toContain('anterior cruciate ligament');
  });

  it.each([
    ['alcance funcional', 'alcance'],
    ['tendao de aquiles', 'calcaneo'],
    ['fascite plantar', 'calcanhar'],
    ['kettlebell', 'alca'],
  ])('nao traz "%s" ao buscar LCA (vinha por %s)', (indesejado) => {
    expect(expandSearchQuery('LCA')).not.toContain(indesejado);
  });

  it('reduz o ruido da expansao pela metade', () => {
    // Eram 58 termos, com fascite plantar e kettlebell entre eles. Os 25 que
    // restam sao todos do dominio: LCA, ACL, ligamento cruzado, reconstrucao,
    // o CID s83.5 e a sigla aclr.
    const termos = expandSearchQuery('LCA');
    expect(termos.length).toBeLessThanOrEqual(25);
    expect(termos.every((t) => /lca|acl|cruzad|cruciate|ligament|s83/.test(t))).toBe(true);
  });

  it('mantem a busca por prefixo de palavra', () => {
    const termos = expandSearchQuery('ligament');
    expect(termos.some((t) => t.includes('ligamento cruzado'))).toBe(true);
  });

  it('casa termo no meio da frase quando comeca palavra', () => {
    const termos = expandSearchQuery('cruzado');
    expect(termos).toContain('ligamento cruzado anterior');
  });

  it('sempre inclui a propria consulta normalizada', () => {
    expect(expandSearchQuery('Tendão')).toContain('tendao');
  });

  it('devolve vazio para consulta em branco', () => {
    expect(expandSearchQuery('')).toEqual([]);
    expect(expandSearchQuery('   ')).toEqual([]);
  });

  it('nao explode para termo sem entrada no dicionario', () => {
    expect(expandSearchQuery('xyzabc')).toEqual(['xyzabc']);
  });
});
