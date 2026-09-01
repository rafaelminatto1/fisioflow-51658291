import { Hono } from "hono";
import { z } from "zod";
import { createDb } from "../lib/db";
import { requireAuth, verifyToken, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";
import { articles, articlesVersions, type ArticleMetadata } from "@fisioflow/db";
import { eq, and, isNull, sql, desc, inArray } from "drizzle-orm";
import { requireKnowledgeCapability } from "../lib/knowledgeCapabilities";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// ===== VALIDATION SCHEMAS =====

const articleKindSchema = z.enum(["pdf", "link", "protocol", "presentation", "note"]);
const visibilitySchema = z.enum(["public", "org", "patient"]);
const editorialStatusSchema = z.enum(["draft", "triage", "clinical_review", "approved", "published", "review_due", "archived"]);
const technicalStatusSchema = z.enum(["not_started", "queued", "processing", "indexed", "failed"]);

const createArticleSchema = z.object({
  kind: articleKindSchema,
  title: z.string().min(1).max(500),
  description: z.string().max(2000).optional(),
  content_md: z.string().optional(),
  content_html: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  file_key: z.string().optional(),
  file_name: z.string().optional(),
  file_size: z.number().optional(),
  mime_type: z.string().optional(),
  visibility: visibilitySchema.default("org"),
  editorial_status: editorialStatusSchema.default("draft"),
  technical_status: technicalStatusSchema.default("not_started"),
  slug: z.string().min(1).max(350).optional(),
});

const updateArticleSchema = createArticleSchema.partial();

const searchParamsSchema = z.object({
  q: z.string().optional(),
  kind: z.array(articleKindSchema).optional(),
  visibility: z.array(visibilitySchema).optional(),
  editorial_status: z.array(z.enum(["draft", "triage", "clinical_review", "approved", "published", "review_due", "archived"])).optional(),
  scope: z.enum(["mine", "reviewing", "published"]).optional(),
  tags: z.array(z.string()).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

const askParamsSchema = z.object({
  question: z.string().min(1).max(1000),
  scope: z.enum(["article", "organization"]).default("article"),
});

// ===== HELPERS =====

function buildSearchConditions(query: z.infer<typeof searchParamsSchema>, user: any) {
  const conditions = [
    eq(articles.organizationId, user.organizationId),
    isNull(articles.deletedAt),
  ];

  if (query.kind?.length) conditions.push(inArray(articles.kind, query.kind));
  if (query.visibility?.length) conditions.push(inArray(articles.visibility, query.visibility));
  if (query.editorial_status?.length) conditions.push(inArray(articles.editorialStatus, query.editorial_status));

  if (query.scope === "mine") {
    conditions.push(eq(articles.createdBy, user.uid));
  } else if (query.scope === "reviewing") {
    // TODO: implement when assignments are available
  } else if (query.scope === "published") {
    conditions.push(eq(articles.editorialStatus, "published"));
    conditions.push(inArray(articles.visibility, ["public", "org"]));
  }

  if (query.tags?.length) {
    conditions.push(sql`${articles.metadata}->'tags' ?| ${query.tags}`);
  }

  if (query.q) {
    const searchTerm = `%${query.q.toLowerCase()}%`;
    conditions.push(
      sql`(${articles.title} ILIKE ${searchTerm} OR ${articles.description} ILIKE ${searchTerm} OR ${articles.contentMd} ILIKE ${searchTerm})`,
    );
  }

  return and(...conditions);
}

// ===== ROUTES =====

// GET /api/articles - Lista paginada com filtros
app.get("/", async (c) => {
  const user = await verifyToken(c, c.env);
  if (!user) return c.json({ error: "Não autorizado" }, 401);
  const parsed = searchParamsSchema.parse(c.req.query());
  const db = await createDb(c.env);

  const limit = parsed.limit;
  const cursor = parsed.cursor ? JSON.parse(atob(parsed.cursor)) : null;

  const where = buildSearchConditions(parsed, user);

  let orderByClause = desc(articles.updatedAt);
  if (parsed.q) {
    orderByClause = sql`ts_rank_cd(to_tsvector('portuguese', coalesce(${articles.title},'') || ' ' || coalesce(${articles.description},'') || ' ' || coalesce(${articles.contentMd},'')), plainto_tsquery('portuguese', ${parsed.q})) DESC, ${articles.updatedAt} DESC`;
  }

  let query = db
    .select({
      id: articles.id,
      slug: articles.slug,
      kind: articles.kind,
      title: articles.title,
      description: articles.description,
      visibility: articles.visibility,
      editorialStatus: articles.editorialStatus,
      technicalStatus: articles.technicalStatus,
      tags: sql<string[]>`coalesce((${articles.metadata}->'tags')::text[], '{}')`,
      updatedAt: articles.updatedAt,
      createdAt: articles.createdAt,
    })
    .from(articles)
    .where(where)
    .orderBy(orderByClause)
    .limit(limit + 1);

  if (cursor) {
    query = db
      .select({
        id: articles.id,
        slug: articles.slug,
        kind: articles.kind,
        title: articles.title,
        description: articles.description,
        visibility: articles.visibility,
        editorialStatus: articles.editorialStatus,
        technicalStatus: articles.technicalStatus,
        tags: sql<string[]>`coalesce((${articles.metadata}->'tags')::text[], '{}')`,
        updatedAt: articles.updatedAt,
        createdAt: articles.createdAt,
      })
      .from(articles)
      .where(and(where, sql`(${articles.updatedAt}, ${articles.id}) < (${cursor.updatedAt}::timestamptz, ${cursor.id}::uuid)`))
      .orderBy(orderByClause)
      .limit(limit + 1);
  }

  const results = await query;
  const hasMore = results.length > limit;
  const items = hasMore ? results.slice(0, limit) : results;
  const last = items[items.length - 1];

  return c.json({
    data: items,
    meta: {
      nextCursor: hasMore && last
        ? btoa(JSON.stringify({ updatedAt: last.updatedAt.toISOString(), id: last.id }))
        : null,
      hasMore,
    },
  });
});

// GET /api/articles/stats - Contadores para dashboard
app.get("/stats", async (c) => {
  const user = await verifyToken(c, c.env);
  if (!user) return c.json({ error: "Não autorizado" }, 401);
  const db = await createDb(c.env);

  const [byKind, byStatus, byVisibility, myCount] = await Promise.all([
    db.select({ kind: articles.kind, count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
      .groupBy(articles.kind),
    db.select({ status: articles.editorialStatus, count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
      .groupBy(articles.editorialStatus),
    db.select({ visibility: articles.visibility, count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
      .groupBy(articles.visibility),
    db.select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.organizationId, user.organizationId), eq(articles.createdBy, c.get("user")?.uid), isNull(articles.deletedAt))),
  ]);

  return c.json({
    data: {
      total: byKind.reduce((sum, k) => sum + Number(k.count), 0),
      byKind: Object.fromEntries(byKind.map((k) => [k.kind, Number(k.count)])),
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, Number(s.count)])),
      byVisibility: Object.fromEntries(byVisibility.map((v) => [v.visibility, Number(v.count)])),
      myArticles: Number(myCount[0]?.count ?? 0),
    },
  });
});

// GET /api/articles/:id - Detalhe completo
app.get("/:id", async (c) => {
  const user = await verifyToken(c, c.env);
  if (!user) return c.json({ error: "Não autorizado" }, 401);
  const { id } = c.req.param();
  const db = await createDb(c.env);

  const result = await db
    .select()
    .from(articles)
    .where(and(eq(articles.id, id), eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
    .limit(1);

  if (!result.length) return c.json({ error: "Artigo não encontrado" }, 404);

  const article = result[0];

  // Fetch versions
  const versions = await db
    .select({
      id: articlesVersions.id,
      versionNumber: articlesVersions.versionNumber,
      title: articlesVersions.title,
      editorialStatus: articlesVersions.editorialStatus,
      changeSummary: articlesVersions.changeSummary,
      createdBy: articlesVersions.createdBy,
      createdAt: articlesVersions.createdAt,
    })
    .from(articlesVersions)
    .where(eq(articlesVersions.articleId, id))
    .orderBy(desc(articlesVersions.versionNumber))
    .limit(20);

  return c.json({
    data: {
      ...article,
      versions,
    },
  });
});

// POST /api/articles - Cria artigo
app.post("/", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const body = createArticleSchema.parse(await c.req.json());
  const db = await createDb(c.env);

  // Generate slug if not provided
  let slug = body.slug;
  if (!slug && body.title) {
    const base = body.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 200);
    slug = `${base}-${Date.now()}`;
  }

  // Check slug uniqueness
  const existing = await db
    .select({ id: articles.id })
    .from(articles)
    .where(and(eq(articles.slug, slug!), eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
    .limit(1);
  if (existing.length) {
    slug = `${slug}-${Date.now()}`;
  }

  const articleId = crypto.randomUUID();

  const [article] = await db
    .insert(articles)
    .values({
      id: articleId,
      organizationId: user.organizationId,
      slug: slug!,
      kind: body.kind,
      title: body.title,
      description: body.description ?? "",
      contentMd: body.content_md ?? "",
      contentHtml: body.content_html ?? null,
      metadata: (body.metadata ?? {}) as unknown as ArticleMetadata,
      fileKey: body.file_key ?? null,
      fileName: body.file_name ?? null,
      fileSize: body.file_size ?? null,
      mimeType: body.mime_type ?? null,
      visibility: body.visibility,
      editorialStatus: body.editorial_status,
      technicalStatus: "not_started",
      version: 1,
      rowVersion: 1,
      createdBy: user.uid,
      updatedBy: user.uid,
    })
    .returning();

  // Create initial version
  await db.insert(articlesVersions).values({
    id: crypto.randomUUID(),
    articleId,
    organizationId: user.organizationId,
    versionNumber: 1,
    title: article.title,
    contentMd: article.contentMd,
    metadata: article.metadata,
    editorialStatus: article.editorialStatus,
    changeSummary: "Artigo criado",
    createdBy: user.uid,
  });

  // Queue indexing if published
  if (article.editorialStatus === "published") {
    // TODO: queue indexing job
  }

  return c.json({ data: article }, 201);
});

// PUT /api/articles/:id - Atualiza artigo
app.put("/:id", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const body = updateArticleSchema.parse(await c.req.json());
  const db = await createDb(c.env);

  // Check ownership/permission
  const [current] = await db
    .select({ id: articles.id, rowVersion: articles.rowVersion, version: articles.version, title: articles.title, contentMd: articles.contentMd, editorialStatus: articles.editorialStatus })
    .from(articles)
    .where(and(eq(articles.id, id), eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
    .limit(1);

  if (!current) return c.json({ error: "Artigo não encontrado" }, 404);

  // Optimistic lock
  const expectedVersion = Number(c.req.header("If-Match") ?? current.rowVersion);
  if (current.rowVersion !== expectedVersion) {
    return c.json({ error: "Conflito de versão - o artigo foi modificado por outro usuário" }, 409);
  }

  const nextVersion = current.version + 1;
  const nextRowVersion = current.rowVersion + 1;

  // Build update object
  const updateData: any = {
    rowVersion: nextRowVersion,
    updatedBy: user.uid,
    updatedAt: new Date(),
    version: nextVersion,
  };

  if (body.title !== undefined) updateData.title = body.title;
  if (body.description !== undefined) updateData.description = body.description;
  if (body.content_md !== undefined) updateData.contentMd = body.content_md;
  if (body.content_html !== undefined) updateData.contentHtml = body.content_html;
  if (body.metadata !== undefined) updateData.metadata = body.metadata as unknown as ArticleMetadata;
  if (body.file_key !== undefined) updateData.fileKey = body.file_key;
  if (body.file_name !== undefined) updateData.fileName = body.file_name;
  if (body.file_size !== undefined) updateData.fileSize = body.file_size;
  if (body.mime_type !== undefined) updateData.mimeType = body.mime_type;
  if (body.visibility !== undefined) updateData.visibility = body.visibility;
  if (body.editorial_status !== undefined) updateData.editorialStatus = body.editorial_status;
  if (body.technical_status !== undefined) updateData.technicalStatus = body.technical_status;
  if (body.slug !== undefined) updateData.slug = body.slug;

  const [updated] = await db
    .update(articles)
    .set(updateData)
    .where(and(eq(articles.id, id), eq(articles.rowVersion, current.rowVersion)))
    .returning();

  if (!updated) return c.json({ error: "Conflito de versão" }, 409);

  // Create version record
  await db.insert(articlesVersions).values({
    id: crypto.randomUUID(),
    articleId: id,
    organizationId: user.organizationId,
    versionNumber: nextVersion,
    title: updated.title,
    contentMd: updated.contentMd,
    metadata: updated.metadata,
    editorialStatus: updated.editorialStatus,
    changeSummary: `Atualização para v${nextVersion}`,
    createdBy: user.uid,
  });

  // Re-index if published
  if (updated.editorialStatus === "published") {
    // TODO: queue indexing job
  }

  return c.json({ data: updated });
});

// DELETE /api/articles/:id - Soft delete
app.delete("/:id", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const { id } = c.req.param();
  const db = await createDb(c.env);

  const [deleted] = await db
    .update(articles)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
      updatedBy: user.uid,
    })
    .where(and(eq(articles.id, id), eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
    .returning({ id: articles.id });

  if (!deleted) return c.json({ error: "Artigo não encontrado" }, 404);

  // Queue removal from index
  // TODO: queue removal job

  return c.json({ ok: true });
});

// GET /api/articles/search - Busca unificada RAG
app.get("/search", async (c) => {
  const user = await verifyToken(c, c.env);
  if (!user) return c.json({ error: "Não autorizado" }, 401);
  const parsed = searchParamsSchema.parse(c.req.query());
  const db = await createDb(c.env);

  if (!c.env.AI_SEARCH) {
    return c.json({ error: "AI Search não configurado" }, 503);
  }

  if (!parsed.q || parsed.q.trim().length < 2) {
    return c.json({ data: [], meta: { searchTimeMs: 0 } });
  }

  // Build filter for AI Search
  const filter: Record<string, any> = {
    organization_id: user.organizationId,
  };

  if (parsed.kind?.length) filter.kind = { $in: parsed.kind };
  if (parsed.visibility?.length) filter.visibility = { $in: parsed.visibility };
  if (parsed.editorial_status?.length) filter.editorial_status = { $in: parsed.editorial_status };
  if (parsed.scope === "mine") filter.created_by = c.get("user")?.uid;
  if (parsed.scope === "published") filter.editorial_status = "published";

  const startTime = Date.now();

  try {
    const searchResults = await c.env.AI_SEARCH.search({
      query: parsed.q,
      filter,
      limit: parsed.limit,
    });

    const searchTimeMs = Date.now() - startTime;

    // Fetch article details for results
    const articleIds = searchResults.results?.map((r: any) => r.id) ?? [];
    let articleMap = new Map<string, any>();

    if (articleIds.length > 0) {
      const articleResults = await db
        .select({
          id: articles.id,
          title: articles.title,
          kind: articles.kind,
          visibility: articles.visibility,
          editorialStatus: articles.editorialStatus,
          metadata: articles.metadata,
        })
        .from(articles)
        .where(and(inArray(articles.id, articleIds), eq(articles.organizationId, user.organizationId)));

      articleMap = new Map(articleResults.map((a) => [a.id, a]));
    }

    const results = (searchResults.results ?? []).map((r: any) => {
      const article = articleMap.get(r.id);
      return {
        id: r.id,
        title: article?.title ?? r.title,
        kind: article?.kind ?? r.metadata?.kind,
        snippet: r.text?.slice(0, 300) ?? "",
        score: r.score ?? 0,
        // Ja vinham do SELECT acima e eram descartados aqui; a busca da wiki
        // mostra os dois como badge e renderizava `undefined`.
        visibility: article?.visibility ?? null,
        editorial_status: article?.editorialStatus ?? null,
        metadata: r.metadata ?? article?.metadata ?? {},
        highlights: r.highlights ?? [],
      };
    });

    return c.json({
      data: results,
      meta: { searchTimeMs, total: searchResults.total ?? results.length },
    });
  } catch (error: unknown) {
    console.error("[articles/search] AI Search error:", error);
    return c.json({ error: "Falha na busca" }, 500);
  }
});

// POST /api/articles/:id/ask - Pergunta RAG sobre artigo específico
app.post("/:id/ask", async (c) => {
  const user = await verifyToken(c, c.env);
  if (!user) return c.json({ error: "Não autorizado" }, 401);
  const { id } = c.req.param();
  const parsed = askParamsSchema.parse(await c.req.json());
  const db = await createDb(c.env);

  if (!c.env.AI_SEARCH) {
    return c.json({ error: "AI Search não configurado" }, 503);
  }

  // Verify article exists and user has access
  const [article] = await db
    .select({ id: articles.id, title: articles.title, kind: articles.kind })
    .from(articles)
    .where(and(eq(articles.id, id), eq(articles.organizationId, user.organizationId), isNull(articles.deletedAt)))
    .limit(1);

  if (!article) return c.json({ error: "Artigo não encontrado" }, 404);

  const scope = parsed.scope === "organization" ? user.organizationId : id;

  try {
    const searchResults = await c.env.AI_SEARCH.search({
      query: parsed.question,
      filter: {
        organization_id: user.organizationId,
        article_id: scope,
        editorial_status: "published",
      },
      limit: 5,
    });

    const contexts = (searchResults.results ?? [])
      .map((r: any) => ({ text: r.text, metadata: r.metadata, score: r.score }))
      .filter((c: any) => (c.score ?? 0) > 0.3)
      .slice(0, 3);

    const answer = contexts.length > 0
      ? `Baseado no conteúdo do artigo "${article.title}":\n\n${contexts.map((c: { text: string }) => c.text).join("\n\n---\n\n")}`
      : "Não encontrei informações relevantes neste artigo para responder sua pergunta.";

    return c.json({
      data: {
        answer,
        sources: contexts.map((c: { metadata?: { heading?: string }; text: string; score: number }) => ({
          heading: c.metadata?.heading,
          snippet: c.text.slice(0, 200),
          score: c.score,
        })),
        article: { id: article.id, title: article.title, kind: article.kind },
      },
    });
  } catch (error: unknown) {
    console.error("[articles/ask] Error:", error);
    return c.json({ error: "Falha ao processar pergunta" }, 500);
  }
});

// POST /api/articles/upload — upload a PDF or PPTX, create an article, and index in AI Search
app.post("/upload", requireAuth, async (c) => {
  const user = c.get("user");
  const orgId = user.organizationId;

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: "multipart/form-data required" }, 400);

  const file = formData.get("file") as File | null;
  const title = String(formData.get("title") ?? "").trim();
  const areaClinica = String(formData.get("area_clinica") ?? "").trim();
  const kindInput = String(formData.get("kind") ?? "pdf").trim() as "pdf" | "presentation";

  if (!file || file.size === 0) {
    return c.json({ error: "file is required" }, 400);
  }
  if (!title) return c.json({ error: "title is required" }, 400);

  const allowedTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation"];
  if (!allowedTypes.includes(file.type)) {
    return c.json({ error: "file must be a PDF or PPTX" }, 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    return c.json({ error: "file must be ≤ 10 MB" }, 400);
  }

  if (!["pdf", "presentation"].includes(kindInput)) {
    return c.json({ error: "kind must be 'pdf' or 'presentation'" }, 400);
  }
  const kind = kindInput as "pdf" | "presentation";

  const db = createDb(c.env);
  const fileKey = `${orgId}/${crypto.randomUUID()}_${file.name.replace(/\s/g, "_")}`;

  if (c.env.MEDIA_BUCKET) {
    await c.env.MEDIA_BUCKET.put(fileKey, await file.arrayBuffer(), {
      customMetadata: { originalName: file.name, uploadedBy: user.uid, orgId },
    });
  }

  const baseSlug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, 200);
  const slug = `${baseSlug}-${Date.now()}`;

  const now = new Date();
  const [article] = await db
    .insert(articles)
    .values({
      organizationId: orgId,
      slug,
      title,
      kind,
      visibility: "org",
      editorialStatus: "draft",
      technicalStatus: "not_started",
      fileKey,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      metadata: { area_clinica: areaClinica || "geral" },
      createdBy: user.uid,
      updatedBy: user.uid,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: articles.id });

  const articleId = String(article?.id ?? "");
  let aiSearchId: string | undefined;
  let indexed = false;

  const aiSearch = c.env.AI_SEARCH;
  if (!aiSearch) {
    return c.json({
      id: articleId,
      indexed: false,
      note: "AI_SEARCH binding not configured",
    });
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const searchFilename = `articles/${fileKey}`;
    const result = await aiSearch.items.uploadAndPoll(searchFilename, arrayBuffer, {
      metadata: {
        source: "article",
        title,
        area_clinica: areaClinica,
        org_id: orgId,
        article_id: articleId,
        kind,
      },
    });
    aiSearchId = result.id;
    indexed = true;

    if (articleId) {
      await db
        .update(articles)
        .set({
          metadata: sql`jsonb_set(${articles.metadata}, '{ai_search_id}', ${JSON.stringify(aiSearchId)}::jsonb)`,
          technicalStatus: "indexed",
          updatedAt: new Date(),
        })
        .where(eq(articles.id, article.id));
    }
  } catch (error: unknown) {
    console.error("[articles/upload] AI Search indexing failed:", error);
  }

  return c.json({ id: articleId, indexed, aiSearchId });
});

export { app as articlesRoutes };