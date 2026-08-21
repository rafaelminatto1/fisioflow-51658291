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
