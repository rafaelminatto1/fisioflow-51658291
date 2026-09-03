/**
 * ScientificAgent
 *
 * Sub-agente do Radar Científico (Scientific Radar) — Fase 5 do R4b.
 *
 * Responsabilidades (escopo desta fase):
 *  - persistir o orgId ativo (multi-tenant) via setOrgId
 *  - searchLiterature: varre títulos usando LOWER(title) LIKE %query%
 *    (similaridade simples) — espelha o padrão descrito no plano e é o
 *    mesmo algoritmo usado como fallback quando /api/evidence não está
 *    acessível.
 *
 * Em fases posteriores este agente fará:
 *  - ranking semântico via Workers AI bge-base-en
 *  - chamada HTTP ao endpoint /api/evidence (PubMed + Europe PMC)
 *  - disparo de cron por frequência (daily/weekly/monthly) por tópico
 */

export type ScientificAgentState = {
  orgId: string | null;
  lastQuery: string | null;
  lastRunAt: string | null;
};

export type SetOrgIdArgs = { orgId: string };

export type SeedArticle = {
  id: string;
  title: string;
  snippet?: string | null;
};

export type SearchLiteratureArgs = {
  query: string;
  limit?: number;
};

export type SearchLiteratureResult = {
  query: string;
  count: number;
  results: SeedArticle[];
  cached: boolean;
};

export class ScientificAgent {
  private state: ScientificAgentState = {
    orgId: null,
    lastQuery: null,
    lastRunAt: null,
  };

  /**
   * Apenas para testes / hidratação manual — em produção o conteúdo
   * virá de /api/evidence ou diretamente da tabela wiki_pages.
   */
  private seeded: SeedArticle[] = [];

  getState(): ScientificAgentState {
    return { ...this.state };
  }

  seedArticles(articles: SeedArticle[]): void {
    this.seeded = Array.isArray(articles) ? [...articles] : [];
  }

  async setOrgId(args: SetOrgIdArgs): Promise<{ ok: true; orgId: string }> {
    if (!args?.orgId || typeof args.orgId !== 'string') {
      throw new Error('orgId é obrigatório');
    }
    this.state = { ...this.state, orgId: args.orgId };
    return { ok: true, orgId: args.orgId };
  }

  async searchLiterature(args: SearchLiteratureArgs): Promise<SearchLiteratureResult> {
    if (!this.state.orgId) {
      throw new Error('setOrgId deve ser chamado antes de searchLiterature');
    }
    const rawQuery = String(args?.query ?? '').trim();
    if (rawQuery.length < 2) {
      throw new Error('query deve ter ao menos 2 caracteres');
    }
    const limit = Math.max(1, Math.min(50, args.limit ?? 10));

    const needleRegex = new RegExp(rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matches = this.seeded
      .filter((article) => needleRegex.test(article.title))
      .slice(0, limit);

    const nowIso = new Date().toISOString();
    this.state = { ...this.state, lastQuery: rawQuery, lastRunAt: nowIso };

    return {
      query: rawQuery,
      count: matches.length,
      results: matches,
      cached: false,
    };
  }
}