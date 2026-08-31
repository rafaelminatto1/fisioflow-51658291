import type { Env } from "../types/env";
import { createPool } from "./db";

export interface ArticleSearchResult {
  id: string;
  title: string;
  kind: string;
  snippet: string;
  score: number;
  metadata: Record<string, unknown>;
  highlights: string[];
}

export interface ArticleSearchParams {
  q: string;
  kind?: string[];
  visibility?: string[];
  editorial_status?: string[];
  scope?: "mine" | "reviewing" | "published";
  tags?: string[];
  limit?: number;
  cursor?: string;
}

export interface ArticleSearchResponse {
  data: Array<{
    id: string;
    title: string;
    kind: string;
    snippet: string;
    score: number;
    metadata: Record<string, unknown>;
    highlights: string[];
  }>;
  meta: {
    searchTimeMs: number;
    total?: number;
    nextCursor?: string;
  };
}

export interface ArticleAskRequest {
  question: string;
  scope: "article" | "organization";
}

export interface ArticleAskResponse {
  answer: string;
  sources: Array<{
    heading?: string;
    snippet: string;
    score: number;
  }>;
  article: {
    id: string;
    title: string;
    kind: string;
  };
}

/**
 * Search articles using AI Search
 */
export async function searchArticles(
  env: Env,
  params: {
    q: string;
    organizationId: string;
    kind?: string[];
    visibility?: string[];
    editorialStatus?: string[];
    scope?: "mine" | "reviewing" | "published";
    tags?: string[];
    limit?: number;
    cursor?: string;
    userId?: string;
  }
): Promise<{ data: ArticleSearchResult[]; meta: { searchTimeMs: number; total?: number; nextCursor?: string } }> {
  if (!env.AI_SEARCH?.items) {
    throw new Error("AI Search não configurado");
  }

  const filter: Record<string, any> = {
    organization_id: params.organizationId,
  };

  if (params.kind?.length) filter.kind = { $in: params.kind };
  if (params.visibility?.length) filter.visibility = { $in: params.visibility };
  if (params.editorialStatus?.length) filter.editorial_status = { $in: params.editorialStatus };
  if (params.scope === "mine") filter.created_by = params.userId;
  if (params.scope === "published") filter.editorial_status = "published";

  const startTime = Date.now();

  const searchResults = await env.AI_SEARCH.search({
    query: params.q,
    filter,
    limit: params.limit || 20,
  });

  const searchTimeMs = Date.now() - startTime;

  // Fetch article details for results
  const articleIds = searchResults.results?.map((r: any) => r.id) ?? [];
  let articleMap = new Map<string, any>();

  if (articleIds.length > 0) {
    const pool = createPool({} as any);
    const res = await pool.query(
      `SELECT id, title, kind, metadata FROM articles WHERE id = ANY($1)`,
      [articleIds],
    );
    for (const row of res.rows) {
      articleMap.set(row.id, row);
    }
  }

  const results = (searchResults.results ?? []).map((r: any) => {
    const article = articleMap.get(r.id);
    return {
      id: r.id,
      title: article?.title ?? r.metadata?.title ?? r.title,
      kind: article?.kind ?? r.metadata?.kind,
      snippet: r.text?.slice(0, 300) ?? "",
      score: r.score ?? 0,
      metadata: r.metadata ?? article?.metadata ?? {},
      highlights: r.highlights ?? [],
    };
  });

  return {
    data: results,
    meta: { searchTimeMs, total: searchResults.total ?? results.length },
  };
}

export async function indexArticle(env: Env, articleId: string): Promise<void> {
  if (!env.AI_SEARCH?.items) return;
  const pool = createPool({} as any);
  const res = await pool.query(
    `SELECT id, title, kind, content_md, metadata, visibility, editorial_status, organization_id
     FROM articles
     WHERE id = $1 AND deleted_at IS NULL`,
    [articleId],
  );
  const row = res.rows[0];
  if (!row) {
    await removeArticleFromIndex(env, articleId);
    return;
  }
  // TODO: implement article indexing similar to indexProtocol
}

export async function removeArticleFromIndex(env: Env, articleId: string): Promise<void> {
  if (!env.AI_SEARCH?.items) return;
  try {
    const listing = await env.AI_SEARCH.items.list({ search: `articles/${articleId}--`, per_page: 100 });
    const items: Array<{ id: string }> = listing?.result ?? listing?.items ?? [];
    await Promise.all(items.map((item) => env.AI_SEARCH!.items.delete(item.id)));
  } catch (error) {
    console.warn(`[articlesApi] removeArticleFromIndex failed for ${articleId}:`, error);
  }
}