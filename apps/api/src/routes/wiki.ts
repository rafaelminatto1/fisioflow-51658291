/**
 * Rotas: Wiki / Base de Conhecimento
 * GET /api/wiki               — lista páginas publicadas
 * GET /api/wiki/:slug         — página completa (incrementa viewCount)
 * GET /api/wiki/:slug/children — sub-páginas
 * GET /api/wiki/:slug/versions — histórico de versões (auth)
 */
import { Hono } from "hono";
import { eq, and, or, isNull, sql } from "drizzle-orm";
import { createDb, createPool } from "../lib/db";
import { requireAuth, verifyToken, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";
import { wikiPages, wikiPageVersions, wikiDictionary } from "@fisioflow/db";
import { searchFilter } from "../lib/db-utils";
import { removeWikiPageFromIndex, syncWikiPagePatientIndex } from "../lib/wikiIndexing";
import { syncWikiToIndex, removeWikiFromIndex } from "../lib/contentIndexing";
import { requireKnowledgeCapability } from "../lib/knowledgeCapabilities";
import {
  archiveLegacyKnowledgeSource,
  syncLegacyKnowledgeItem,
  syncLegacyKnowledgeUpdate,
} from "../lib/knowledgeLegacySync";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const wikiPageListColumns = {
  id: wikiPages.id,
  slug: wikiPages.slug,
  title: wikiPages.title,
  icon: wikiPages.icon,
  category: wikiPages.category,
  tags: wikiPages.tags,
  viewCount: wikiPages.viewCount,
  version: wikiPages.version,
  updatedAt: wikiPages.updatedAt,
};

const wikiPageFullColumns = {
  ...wikiPageListColumns,
  content: wikiPages.content,
  htmlContent: wikiPages.htmlContent,
  coverImage: wikiPages.coverImage,
  parentId: wikiPages.parentId,
  isPublished: wikiPages.isPublished,
  isPublic: wikiPages.isPublic,
  patientVisible: wikiPages.patientVisible,
  organizationId: wikiPages.organizationId,
  createdBy: wikiPages.createdBy,
  updatedBy: wikiPages.updatedBy,
  createdAt: wikiPages.createdAt,
  deletedAt: wikiPages.deletedAt,
};

// ===== DICIONÁRIO =====
/**
 * Condicao de busca por termos separados por "|".
 *
 * O cliente expande os sinonimos do dicionario clinico (LCA -> acl -> ligamento
 * cruzado anterior) porque o ILIKE do Postgres nao conhece essas equivalencias,
 * e envia todos juntos. Casar qualquer termo em qualquer campo e o esperado.
 *
 * `tags` e text[]: achatamos para texto, ja que ILIKE nao opera em array.
 */
function buscaPorTermos(q: string | undefined) {
  const termos = (q ?? "")
    .split("|")
    .map((termo) => termo.trim())
    .filter((termo) => termo.length > 0)
    .slice(0, 12);

  if (termos.length === 0) return undefined;

  const alvos = [
    wikiPages.title,
    wikiPages.content,
    wikiPages.htmlContent,
    sql`array_to_string(${wikiPages.tags}, ' ')`,
  ];

  return or(...termos.flatMap((termo) => alvos.map((alvo) => searchFilter(alvo, termo))));
}

app.get("/dictionary", async (c) => {
  await verifyToken(c, c.env);
  const db = await createDb(c.env);
  const { q, category } = c.req.query();

  const conditions = [isNull(wikiDictionary.deletedAt)];

  // Se tiver busca, filtra por PT, EN ou Aliases usando unaccent para ignorar acentos
  if (q) {
    conditions.push(
      sql`(${searchFilter(wikiDictionary.pt, q)} 
           OR ${searchFilter(wikiDictionary.en, q)}
           OR EXISTS (SELECT 1 FROM unnest(${wikiDictionary.aliasesPt}) AS a WHERE ${searchFilter(sql`a`, q)})
           OR EXISTS (SELECT 1 FROM unnest(${wikiDictionary.aliasesEn}) AS a WHERE ${searchFilter(sql`a`, q)}))`,
    );
  }

  if (category && category !== "all") {
    conditions.push(eq(wikiDictionary.category, category));
  }

  const rows = await db
    .select()
    .from(wikiDictionary)
    .where(and(...conditions))
    .orderBy(wikiDictionary.pt);

  return c.json({ data: rows });
});

app.post("/dictionary", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);
  const body = await c.req.json();

  const [row] = await db
    .insert(wikiDictionary)
    .values({
      pt: body.pt,
      en: body.en,
      descriptionPt: body.descriptionPt ?? null,
      descriptionEn: body.descriptionEn ?? null,
      aliasesPt: body.aliasesPt ?? [],
      aliasesEn: body.aliasesEn ?? [],
      category: body.category ?? "geral",
      subcategory: body.subcategory ?? null,
      organizationId: user.organizationId,
      isGlobal: body.isGlobal ?? false,
      createdBy: user.uid,
      updatedAt: new Date(),
    })
    .returning();

  return c.json({ data: row }, 201);
});

app.put("/dictionary/:id", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);
  const { id } = c.req.param();
  const body = await c.req.json();

  delete body.id;
  delete body.createdAt;
  delete body.createdBy;

  const [row] = await db
    .update(wikiDictionary)
    .set({
      pt: body.pt ?? undefined,
      en: body.en ?? undefined,
      descriptionPt: body.descriptionPt ?? undefined,
      descriptionEn: body.descriptionEn ?? undefined,
      aliasesPt: body.aliasesPt ?? undefined,
      aliasesEn: body.aliasesEn ?? undefined,
      category: body.category ?? undefined,
      subcategory: body.subcategory ?? undefined,
      isGlobal: body.isGlobal ?? undefined,
      updatedBy: user.uid,
      updatedAt: new Date(),
    })
    .where(and(eq(wikiDictionary.id, id), eq(wikiDictionary.organizationId, user.organizationId)))
    .returning();

  if (!row) return c.json({ error: "Termo não encontrado" }, 404);

  return c.json({ data: row });
});

app.delete("/dictionary/:id", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);
  const { id } = c.req.param();

  const [row] = await db
    .update(wikiDictionary)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(wikiDictionary.id, id), eq(wikiDictionary.organizationId, user.organizationId)))
    .returning();

  if (!row) return c.json({ error: "Termo não encontrado" }, 404);

  return c.json({ ok: true });
});

// ===== CATEGORIAS (ANTES de /:slug para evitar conflito de rota) =====
app.get("/categories", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  const result = await db.query(
    `SELECT * FROM wiki_categories WHERE organization_id = $1 ORDER BY order_index ASC, name ASC`,
    [user.organizationId],
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

app.post("/categories", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  const body = await c.req.json();
  const slug = body.name
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
  const result = await db.query(
    `INSERT INTO wiki_categories (organization_id, name, slug, description, icon, color, parent_id, order_index)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (organization_id, slug) DO NOTHING RETURNING *`,
    [
      user.organizationId,
      body.name,
      body.slug ?? slug,
      body.description ?? null,
      body.icon ?? null,
      body.color ?? null,
      body.parent_id ?? null,
      body.order_index ?? 0,
    ],
  );
  return c.json({ data: result.rows[0] }, 201);
});

app.delete("/categories/:id", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  await db.query(`DELETE FROM wiki_categories WHERE id = $1 AND organization_id = $2`, [
    c.req.param("id"),
    user.organizationId,
  ]);
  return c.json({ ok: true });
});

// ===== LISTA DE PÁGINAS =====
app.get("/", async (c) => {
  c.header("Cache-Control", "private, max-age=60, stale-while-revalidate=300");
  await verifyToken(c, c.env);
  const db = await createDb(c.env);

  const { q, category, page = "1", limit = "30" } = c.req.query();

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (pageNum - 1) * limitNum;

  const conditions = [
    eq(wikiPages.isPublished, true),
    eq(wikiPages.isPublic, true),
    isNull(wikiPages.deletedAt),
    isNull(wikiPages.parentId), // apenas páginas raiz
  ];

  const filtroBuscaPublica = buscaPorTermos(q);
  if (filtroBuscaPublica) conditions.push(filtroBuscaPublica);

  if (category) conditions.push(eq(wikiPages.category, category));

  const where = and(...conditions);

  const query = sql`
    SELECT id, slug, title, icon, category, tags, view_count as "viewCount", version, updated_at as "updatedAt"
    FROM wiki_pages
    WHERE ${where}
    ORDER BY title ASC
    LIMIT ${limitNum} OFFSET ${offset}
  `;

  const [dataResult, countResult] = await Promise.all([
    db.execute(query),
    db
      .select({ count: sql<number>`count(*)` })
      .from(wikiPages)
      .where(where),
  ]);

  return c.json({
    data: dataResult.rows,
    meta: {
      page: pageNum,
      limit: limitNum,
      total: Number(countResult[0]?.count ?? 0),
      pages: Math.ceil(Number(countResult[0]?.count ?? 0) / limitNum),
    },
  });
});

// ===== PÁGINA COMPLETA =====
app.get("/:slug", async (c) => {
  await verifyToken(c, c.env);
  const db = await createDb(c.env);
  const { slug } = c.req.param();

  const conditions = and(
    eq(wikiPages.slug, slug),
    eq(wikiPages.isPublished, true),
    eq(wikiPages.isPublic, true),
    isNull(wikiPages.deletedAt),
  );
  const result = await db.select().from(wikiPages).where(conditions).limit(1);
  const row = result[0];

  if (!row) return c.json({ error: "Página não encontrada" }, 404);

  // Incrementa viewCount (fire-and-forget, não bloqueia response)
  c.executionCtx.waitUntil(
    db
      .update(wikiPages)
      .set({ viewCount: sql`${wikiPages.viewCount} + 1` })
      .where(eq(wikiPages.id, row.id)),
  );

  return c.json({ data: row });
});

// ===== SUB-PÁGINAS =====
app.get("/:slug/children", async (c) => {
  await verifyToken(c, c.env);
  const db = await createDb(c.env);
  const { slug } = c.req.param();

  const parent = await db
    .select({ id: wikiPages.id })
    .from(wikiPages)
    .where(and(eq(wikiPages.slug, slug), isNull(wikiPages.deletedAt)))
    .limit(1);

  if (!parent.length) return c.json({ error: "Página não encontrada" }, 404);

  const children = await db
    .select(wikiPageListColumns)
    .from(wikiPages)
    .where(
      and(
        eq(wikiPages.parentId, parent[0].id),
        eq(wikiPages.isPublished, true),
        eq(wikiPages.isPublic, true),
        isNull(wikiPages.deletedAt),
      ),
    )
    .orderBy(wikiPages.title);

  return c.json({ data: children });
});

// ===== HISTÓRICO DE VERSÕES (auth obrigatório) =====
app.get("/:slug/versions", requireAuth, async (c) => {
  const db = await createDb(c.env);
  const { slug } = c.req.param();
  const user = c.get("user");

  // O historico carrega snapshots do conteudo. Sem escopo de organizacao, um
  // usuario de outra clinica lia a versao completa so sabendo o slug — e slugs
  // sao adivinhaveis (ex.: "protocolo-lca-retorno-esporte").
  const pageConditions = [eq(wikiPages.slug, slug), isNull(wikiPages.deletedAt)];
  if (user.organizationId) {
    pageConditions.push(eq(wikiPages.organizationId, user.organizationId));
  }

  const page = await db
    .select({ id: wikiPages.id })
    .from(wikiPages)
    .where(and(...pageConditions))
    .limit(1);

  if (!page.length) return c.json({ error: "Página não encontrada" }, 404);

  const versions = await db
    .select()
    .from(wikiPageVersions)
    .where(eq(wikiPageVersions.pageId, page[0].id))
    .orderBy(sql`${wikiPageVersions.version} DESC`)
    .limit(50);

  return c.json({ data: versions });
});

// ===== LISTA PÁGINAS DA ORGANIZAÇÃO (auth required) =====
app.get("/org/list", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);
  const { q, category } = c.req.query();

  const conditions = [eq(wikiPages.isPublished, true), isNull(wikiPages.deletedAt)];

  if (user.organizationId) {
    conditions.push(eq(wikiPages.organizationId, user.organizationId));
  }
  const filtroBusca = buscaPorTermos(q);
  if (filtroBusca) conditions.push(filtroBusca);
  if (category) conditions.push(eq(wikiPages.category, category));

  const where = and(...conditions);

  // Numa busca, o corpo do texto acompanha o resultado para o cliente montar o
  // trecho que explica POR QUE a pagina apareceu — sem isso o usuario procura
  // uma palavra do meio do texto e recebe um titulo que nao a contem. Fora da
  // busca o SELECT segue enxuto: sao todas as paginas da organizacao.
  const trechoParaBusca = filtroBusca
    ? sql`, left(coalesce(content, ''), 4000) as "content"`
    : sql``;

  const query = sql`
    SELECT id, slug, title, icon, category, tags, view_count as "viewCount", version, updated_at as "updatedAt"${trechoParaBusca}
    FROM wiki_pages
    WHERE ${where}
    ORDER BY updated_at DESC
  `;

  const result = await db.execute(query);
  return c.json({ data: result.rows });
});

// ===== BUSCAR PÁGINA POR ID =====
app.get("/by-id/:id", requireAuth, async (c) => {
  const { id } = c.req.param();
  const user = c.get("user");

  const db = await createDb(c.env);

  // Escopo por organizacao: sem isto, qualquer usuario autenticado lia a pagina
  // de qualquer clinica sabendo o id. O /org/list ao lado ja filtrava; este nao.
  const conditions = [eq(wikiPages.id, id), isNull(wikiPages.deletedAt)];
  if (user.organizationId) {
    conditions.push(eq(wikiPages.organizationId, user.organizationId));
  }

  const rows = await db
    .select(wikiPageFullColumns)
    .from(wikiPages)
    .where(and(...conditions))
    .limit(1);

  if (!rows.length) return c.json({ error: "Página não encontrada" }, 404);

  // O leitor usa esta rota (a /:slug exige isPublished+isPublic e esconderia os
  // rascunhos), entao a contagem de visualizacoes precisa acontecer aqui tambem.
  c.executionCtx.waitUntil(
    db
      .update(wikiPages)
      .set({ viewCount: sql`${wikiPages.viewCount} + 1` })
      .where(eq(wikiPages.id, rows[0].id)),
  );

  return c.json({ data: rows[0] });
});

// ===== BULK UPDATE TRIAGE ORDERING =====
app.patch("/triage", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const user = c.get("user");
  const db = await createDb(c.env);
  const { updates } = (await c.req.json()) as {
    updates: Array<{
      id: string;
      triage_order?: number;
      tags?: string[];
      category?: string;
    }>;
  };

  await Promise.all(
    updates.map(({ id, ...fields }) =>
      db
        .update(wikiPages)
        .set({
          ...(fields.category !== undefined && { category: fields.category }),
          ...(fields.tags !== undefined && { tags: fields.tags }),
          updatedBy: user.uid,
          updatedAt: new Date(),
        })
        .where(and(eq(wikiPages.id, id), eq(wikiPages.organizationId, user.organizationId))),
    ),
  );

  return c.json({ ok: true });
});

// ===== CRIAR PÁGINA =====
app.post("/", requireAuth, async (c) => {
  const db = await createDb(c.env);
  const user = c.get("user");
  const body = await c.req.json();
  const { comment, ...pageData } = body;
  delete pageData.isPublished;
  delete pageData.is_published;
  pageData.isPublished = false;

  if ("patient_visible" in pageData) {
    pageData.patientVisible = Boolean(pageData.patient_visible);
    delete pageData.patient_visible;
  }

  // Gera slug único a partir do título se não enviado
  if (!pageData.slug && pageData.title) {
    const base = String(pageData.title)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 200);
    pageData.slug = `${base}-${Date.now()}`;
  }

  const [row] = await db
    .insert(wikiPages)
    .values({
      ...pageData,
      organizationId: user.organizationId,
      createdBy: user.uid,
      version: 1,
    })
    .returning(wikiPageFullColumns);

  // Save first version
  await db.insert(wikiPageVersions).values({
    pageId: row.id,
    title: row.title,
    content: row.content || "",
    htmlContent: row.htmlContent,
    version: 1,
    comment: comment || "Página criada",
    createdBy: user.uid,
  });

  await syncLegacyKnowledgeItem(c.env, {
    organizationId: user.organizationId,
    actorId: user.uid,
    sourceType: "wiki_pages",
    sourceId: row.id,
    kind: "page",
    title: row.title,
    content: row.content,
  });

  return c.json({ data: row });
});

// ===== ATUALIZAR PÁGINA =====
app.put("/:slug", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const db = await createDb(c.env);
  const user = c.get("user");
  const { slug } = c.req.param();
  const body = await c.req.json();
  const { comment, ...pageData } = body;

  if ("patient_visible" in pageData) {
    pageData.patientVisible = Boolean(pageData.patient_visible);
    delete pageData.patient_visible;
  }

  delete pageData.id;
  delete pageData.createdBy;
  delete pageData.createdAt;
  delete pageData.version;
  delete pageData.viewCount;
  delete pageData.isPublished;
  delete pageData.is_published;

  // Primeiro busca a versão atual
  const [currentPage] = await db
    .select({ id: wikiPages.id, version: wikiPages.version })
    .from(wikiPages)
    .where(and(eq(wikiPages.slug, slug), eq(wikiPages.organizationId, user.organizationId), isNull(wikiPages.deletedAt)))
    .limit(1);

  if (!currentPage) return c.json({ error: "Página não encontrada" }, 404);

  const nextVersion = currentPage.version + 1;

  const [updatedPage] = await db
    .update(wikiPages)
    .set({
      ...pageData,
      version: nextVersion,
      updatedBy: user.uid,
      updatedAt: new Date(),
    })
    .where(eq(wikiPages.id, currentPage.id))
    .returning(wikiPageFullColumns);

  // Salva o histórico
  await db.insert(wikiPageVersions).values({
    pageId: updatedPage.id,
    title: updatedPage.title,
    content: updatedPage.content || "",
    htmlContent: updatedPage.htmlContent,
    version: nextVersion,
    comment: comment || "Página atualizada",
    createdBy: user.uid,
  });

  // Indexação imediata no AI Search: publicou → upsert; despublicou → remove
  const indexablePage = {
    id: updatedPage.id,
    slug: updatedPage.slug,
    title: updatedPage.title,
    content: updatedPage.content,
    htmlContent: updatedPage.htmlContent,
    category: updatedPage.category,
    tags: updatedPage.tags,
    patientVisible: updatedPage.isPublished ? updatedPage.patientVisible : false,
  };

  if (updatedPage.isPublished) {
    // Índice profissional: chunking section-aware (mesmo caminho do reindex).
    c.executionCtx.waitUntil(
      syncWikiToIndex(c.env, updatedPage.id).catch((err) =>
        console.warn("[wiki PUT] AI Search index failed:", err),
      ),
    );
    // Instância do paciente só precisa de sync quando a página está publicada;
    // no unpublish, removeWikiPageFromIndex já limpa as duas instâncias.
    c.executionCtx.waitUntil(
      syncWikiPagePatientIndex(c.env, indexablePage).catch((err) =>
        console.warn("[wiki PUT] patient index sync failed:", err),
      ),
    );
  } else {
    c.executionCtx.waitUntil(
      Promise.all([
        removeWikiFromIndex(c.env, updatedPage.id),
        removeWikiPageFromIndex(c.env, updatedPage.id, updatedPage.slug),
      ]).catch((err) => console.warn("[wiki PUT] AI Search remove failed:", err)),
    );
  }

  await syncLegacyKnowledgeUpdate(c.env, {
    organizationId: user.organizationId,
    actorId: user.uid,
    sourceType: "wiki_pages",
    sourceId: updatedPage.id,
    kind: "page",
    title: updatedPage.title,
    content: updatedPage.content,
  });

  return c.json({ data: updatedPage });
});

// ===== DELETAR PÁGINA (soft delete) =====
app.delete("/:slug", requireAuth, requireKnowledgeCapability("manage_library"), async (c) => {
  const db = await createDb(c.env);
  const user = c.get("user");
  const { slug } = c.req.param();

  const [row] = await db
    .update(wikiPages)
    .set({
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(wikiPages.slug, slug), eq(wikiPages.organizationId, user.organizationId)))
    .returning({ id: wikiPages.id });

  if (!row) return c.json({ error: "Página não encontrada" }, 404);

  await archiveLegacyKnowledgeSource(c.env, {
    organizationId: user.organizationId,
    actorId: user.uid,
    sourceType: "wiki_pages",
    sourceId: row.id,
  });

  c.executionCtx.waitUntil(
    Promise.all([
      removeWikiFromIndex(c.env, row.id),
      removeWikiPageFromIndex(c.env, row.id, slug),
    ]).catch((err) => console.warn("[wiki DELETE] AI Search remove failed:", err)),
  );

  return c.json({ ok: true });
});

// ===== COMENTÁRIOS =====
app.get("/:pageId/comments", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  const result = await db.query(
    `SELECT * FROM wiki_comments WHERE page_id = $1 AND organization_id = $2 AND deleted_at IS NULL ORDER BY created_at ASC`,
    [c.req.param("pageId"), user.organizationId],
  );
  try {
    return c.json({ data: result.rows || result });
  } catch {
    return c.json({ data: [] });
  }
});

app.post("/:pageId/comments", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  const body = await c.req.json();
  const result = await db.query(
    `INSERT INTO wiki_comments (organization_id, page_id, parent_comment_id, content, created_by, block_id, selection_text, selection_start, selection_end)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [
      user.organizationId,
      c.req.param("pageId"),
      body.parent_comment_id ?? null,
      body.content,
      user.uid,
      body.block_id ?? null,
      body.selection_text ?? null,
      body.selection_start ?? null,
      body.selection_end ?? null,
    ],
  );
  return c.json({ data: result.rows[0] }, 201);
});

app.patch("/comments/:id/resolve", requireAuth, async (c) => {
  const user = c.get("user");
  const db = await createPool(c.env);
  await db.query(
    `UPDATE wiki_comments SET resolved = TRUE, updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
    [c.req.param("id"), user.organizationId],
  );
  return c.json({ ok: true });
});

export { app as wikiRoutes };
