import { beforeEach, describe, expect, it } from 'vitest';
import { ScientificAgent } from '../ScientificAgent';

describe('ScientificAgent', () => {
  let agent: ScientificAgent;

  beforeEach(() => {
    agent = new ScientificAgent();
  });

  it('setOrgId persiste orgId no state e retorna ok', async () => {
    const result = await agent.setOrgId({ orgId: 'org-abc-123' });
    expect(result).toEqual({ ok: true, orgId: 'org-abc-123' });
    expect(agent.getState().orgId).toBe('org-abc-123');
  });

  it('searchLiterature filtra por query no título (case-insensitive LIKE) e respeita o limite', async () => {
    await agent.setOrgId({ orgId: 'org-1' });

    agent.seedArticles([
      { id: 'a1', title: 'Dry Needling para Lombalgia Crônica', snippet: 'Revisão sistemática' },
      { id: 'a2', title: 'Exercícios para Joelho', snippet: 'Protocolo clínico' },
      { id: 'a3', title: 'Dry Needling em Cervicalgia', snippet: 'Ensaio clínico randomizado' },
      { id: 'a4', title: 'Outra Coisa', snippet: 'Lorem ipsum' },
    ]);

    const result = await agent.searchLiterature({ query: 'dry needling', limit: 10 });

    expect(result.count).toBe(2);
    expect(result.results.map((r) => r.id).sort()).toEqual(['a1', 'a3']);
    expect(result.results.every((r) => r.title.toLowerCase().includes('dry needling'))).toBe(true);
  });
});