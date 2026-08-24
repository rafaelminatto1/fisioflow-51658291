/**
 * Wiki / Knowledge Base - Migrated to Neon/Workers
 */
import { wikiApi } from "@/api/v2/knowledge";
import {
  comecaPalavra,
  expandSearchQuery,
  normalizeForSearch,
} from "@/lib/utils/bilingualSearch";
import type {
  WikiPage,
  WikiCategory,
  WikiComment,
  WikiPageVersion,
  WikiTriageEvent,
} from "@/types/wiki";

/**
 * A API devolve camelCase (viewCount, htmlContent, parentId) e toda a UI da
 * wiki le snake_case (view_count, html_content, parent_id). O cast
 * `as unknown as WikiPage` escondia a divergencia do TypeScript, entao o
 * contador de visualizacoes nunca aparecia e os filtros de "mais consultadas"
 * (view_count > 10) eram sempre falsos.
 */
function normalizeWikiPage(raw: unknown): WikiPage {
  const page = (raw ?? {}) as Record<string, unknown>;
  const pick = (camel: string, snake: string) => page[snake] ?? page[camel];

  return {
    ...page,
    view_count: Number(pick("viewCount", "view_count") ?? 0),
    html_content: pick("htmlContent", "html_content"),
    parent_id: pick("parentId", "parent_id"),
    is_published: pick("isPublished", "is_published"),
    is_public: pick("isPublic", "is_public"),
    updated_at: pick("updatedAt", "updated_at"),
    created_at: pick("createdAt", "created_at"),
    organization_id: pick("organizationId", "organization_id"),
    tags: Array.isArray(page.tags) ? page.tags : [],
  } as WikiPage;
}

export const wikiService = {
  async listPages(_organizationId: string): Promise<WikiPage[]> {
    try {
      const result = await wikiApi.listOrg();
      return ((result.data ?? []) as unknown[]).map(normalizeWikiPage);
    } catch {
      return [];
    }
  },

  /**
   * Busca no servidor, que cobre title + content + tags.
   *
   * O ILIKE do Postgres nao conhece equivalencias clinicas, entao expandimos os
   * sinonimos aqui (LCA -> acl -> ligamento cruzado anterior) e enviamos todos
   * separados por "|". A rota casa qualquer termo em qualquer campo.
   */
  async searchPages(_organizationId: string, query: string): Promise<WikiPage[]> {
    const termos = expandSearchQuery(query);
    if (termos.length === 0) return [];

    try {
      const result = await wikiApi.listOrg({ q: termos.join('|') });
      const paginas = ((result.data ?? []) as unknown[]).map(normalizeWikiPage);

      // O ILIKE do servidor casa no meio da palavra: "lca" acha "aLCAnce" e
      // "caLCAneo". Aqui ja temos o texto, entao exigimos que o termo comece
      // uma palavra — o mesmo criterio da expansao de sinonimos.
      return paginas.filter((pagina) => {
        const alvo = normalizeForSearch(
          [pagina.title, pagina.content, (pagina.tags || []).join(' ')].filter(Boolean).join(' ')
        );
        return termos.some((termo) => comecaPalavra(alvo, normalizeForSearch(termo)));
      });
    } catch {
      return [];
    }
  },

  async getPageById(_organizationId: string, pageId: string): Promise<WikiPage | null> {
    try {
      const result = await wikiApi.getById(pageId);
      return result.data ? normalizeWikiPage(result.data) : null;
    } catch {
      return null;
    }
  },

  async getPageBySlug(_organizationId: string, slug: string): Promise<WikiPage | null> {
    try {
      const result = await wikiApi.get(slug);
      return result.data ? normalizeWikiPage(result.data) : null;
    } catch {
      return null;
    }
  },

  async getTemplateUsageStats(organizationId: string): Promise<Record<string, number>> {
    const pages = await this.listPages(organizationId);
    return pages.reduce<Record<string, number>>((acc, page) => {
      const templateId = (page as { template_id?: string }).template_id || "manual";
      acc[templateId] = (acc[templateId] || 0) + 1;
      return acc;
    }, {});
  },

  async updateTriageOrdering(
    _organizationId: string,
    _userId: string,
    updates: Array<{
      id: string;
      triage_order: number;
      tags: string[];
      category?: string;
    }>,
  ): Promise<void> {
    if (updates.length === 0) return;
    await wikiApi.updateTriage(updates);
  },

  async recordTriageEvents(
    _organizationId: string,
    _userId: string,
    _events: Array<Omit<WikiTriageEvent, "id" | "organization_id" | "changed_by" | "created_at">>,
  ): Promise<void> {
    // Triage events table not yet in Neon — no-op for now
  },

  async listTriageEvents(_organizationId: string, _max = 50): Promise<WikiTriageEvent[]> {
    // Triage events table not yet in Neon — return empty
    return [];
  },

  async listCategories(_organizationId: string): Promise<WikiCategory[]> {
    try {
      const result = await wikiApi.listCategories();
      return (result.data ?? []) as unknown as WikiCategory[];
    } catch {
      return [];
    }
  },

  async savePage(
    _organizationId: string,
    _userId: string,
    data: Omit<WikiPage, "id" | "created_at" | "updated_at" | "version">,
    existingPage?: { id: string; version?: number },
  ): Promise<string> {
    const slug = (data as { slug?: string }).slug ?? "";

    if (existingPage?.id) {
      const result = await wikiApi.update(slug, data as Parameters<typeof wikiApi.update>[1]);
      return (result.data as { id: string }).id ?? existingPage.id;
    }

    const result = await wikiApi.create(data as Parameters<typeof wikiApi.create>[0]);
    return (result.data as { id: string }).id;
  },

  async listPageVersions(_organizationId: string, _pageId: string): Promise<WikiPageVersion[]> {
    // Versions accessible via slug; without slug here, return empty for now
    return [];
  },

  async listComments(_organizationId: string, pageId: string): Promise<WikiComment[]> {
    try {
      const result = await wikiApi.listComments(pageId);
      return (result.data ?? []) as unknown as WikiComment[];
    } catch {
      return [];
    }
  },

  async addComment(
    _organizationId: string,
    comment: Omit<WikiComment, "id" | "created_at">,
  ): Promise<string> {
    try {
      const result = await wikiApi.addComment(String(comment.page_id), {
        content: comment.content,
        parent_comment_id: comment.parent_comment_id,
        block_id: comment.block_id,
        selection_text: comment.selection_text,
        selection_start: comment.selection_start,
        selection_end: comment.selection_end,
      });
      return (result.data as { id: string })?.id ?? "";
    } catch {
      return "";
    }
  },

  async syncClinicalTestsToWiki(
    _organizationId: string,
    _userId: string,
  ): Promise<{ created: number; updated: number }> {
    try {
      // This would ideally be a call to a backend endpoint
      // For now, we simulate the ingestion logic if we had access to the templates here
      // In a real scenario, the backend would handle the mapping
      const result = await wikiApi.syncClinicalTests();
      return result.data as { created: number; updated: number };
    } catch (error) {
      console.error("Sync clinical tests failed:", error);
      throw error;
    }
  },
};
