import { describe, expect, it } from 'vitest';
import { getEvidenceTree, isEvidencePage } from '../evidenceTrails';
import type { WikiPage } from '@/types/wiki';

function page(partial: Partial<WikiPage> & { id: string; slug: string }): WikiPage {
  return {
    title: partial.slug,
    content: '',
    category: 'evidencia',
    tags: [],
    is_published: true,
    view_count: 0,
    version: 1,
    updated_at: new Date().toISOString(),
    ...partial,
  } as WikiPage;
}

const ROOT = page({ id: 'root', slug: 'trilhas-evidencia-fisioterapia' });
const TRILHA_LCA = page({ id: 't1', slug: 'trilha-lca-retorno-esporte' });
const PROTOCOLO_LCA = page({ id: 'p1', slug: 'protocolo-lca-retorno-esporte' });

describe('getEvidenceTree', () => {
  it('vincula o protocolo pelo parent_id quando ele existe', () => {
    const protocoloComPai = page({ ...PROTOCOLO_LCA, parent_id: 't1' } as never);
    const { trails } = getEvidenceTree([ROOT, TRILHA_LCA, protocoloComPai]);

    expect(trails).toHaveLength(1);
    expect(trails[0].protocols.map((p) => p.id)).toEqual(['p1']);
  });

  /**
   * Regressao: os protocolos foram semeados com parent_id nulo, o que os
   * tornava inalcancaveis — nao apareciam sob a trilha nem no acervo (o
   * isEvidencePage os filtra de la).
   */
  it('cai no pareamento por slug quando o parent_id esta ausente', () => {
    const { trails } = getEvidenceTree([ROOT, TRILHA_LCA, PROTOCOLO_LCA]);

    expect(trails[0].protocols.map((p) => p.id)).toEqual(['p1']);
  });

  it('nao duplica o protocolo quando parent_id e slug apontam para o mesmo item', () => {
    const protocoloComPai = page({ ...PROTOCOLO_LCA, parent_id: 't1' } as never);
    const { trails } = getEvidenceTree([ROOT, TRILHA_LCA, protocoloComPai]);

    expect(trails[0].protocols).toHaveLength(1);
  });

  it('nao inventa protocolo quando o par por slug nao existe', () => {
    const { trails } = getEvidenceTree([ROOT, TRILHA_LCA]);

    expect(trails[0].protocols).toEqual([]);
  });

  it('resolve a raiz e ignora paginas fora da arvore de evidencia', () => {
    const avulsa = page({ id: 'x', slug: 'controle-da-dor-no-dia-a-dia' });
    const { root, trails } = getEvidenceTree([ROOT, TRILHA_LCA, avulsa]);

    expect(root?.id).toBe('root');
    expect(trails).toHaveLength(1);
    expect(isEvidencePage(avulsa)).toBe(false);
  });
});

/**
 * Regressao: a lista fixa decidia o que EXISTIA, e a trilha de dor inguinal —
 * com conteudo real — ficava invisivel na wiki por nao estar nela.
 */
describe('trilhas fora da lista conhecida', () => {
  it('descobre trilha nova pela convencao de slug', () => {
    const nova = page({ id: 't9', slug: 'trilha-dor-inguinal-isquiotibiais' });
    const { trails } = getEvidenceTree([ROOT, TRILHA_LCA, nova]);

    expect(trails.map((t) => t.trail.slug)).toContain('trilha-dor-inguinal-isquiotibiais');
  });

  it('mantem as trilhas consolidadas antes das novas', () => {
    const nova = page({ id: 't9', slug: 'trilha-aaa-nova' });
    const { trails } = getEvidenceTree([ROOT, nova, TRILHA_LCA]);

    expect(trails[0].trail.slug).toBe('trilha-lca-retorno-esporte');
    expect(trails[1].trail.slug).toBe('trilha-aaa-nova');
  });

  it('pareia o protocolo de uma trilha nova pelo slug', () => {
    const nova = page({ id: 't9', slug: 'trilha-dor-inguinal-isquiotibiais' });
    const proto = page({ id: 'p9', slug: 'protocolo-dor-inguinal-isquiotibiais' });
    const { trails } = getEvidenceTree([ROOT, nova, proto]);

    const alvo = trails.find((t) => t.trail.id === 't9');
    expect(alvo?.protocols.map((p) => p.id)).toEqual(['p9']);
  });

  it('tira protocolo novo do acervo geral, como os demais', () => {
    expect(isEvidencePage({ slug: 'protocolo-dor-inguinal-isquiotibiais' })).toBe(true);
    expect(isEvidencePage({ slug: 'controle-da-dor-no-dia-a-dia' })).toBe(false);
  });
});
