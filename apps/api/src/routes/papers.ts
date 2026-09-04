import { Hono } from "hono";
import { z } from "zod";
import { getRawSql } from "../lib/db";
import type { Env } from "../types/env";
import type { AuthVariables } from "../lib/auth";
import { requireAuth } from "../lib/auth";
import { searchPubmed } from "../lib/evidence/sources/pubmed";
import { upsertArticles } from "../lib/evidence/cache";
import { runAi, readAiText } from "../lib/ai-native";
import { WORKERS_AI_MODELS } from "../lib/workersAi";

type EmbeddingStatus = "pending" | "processing" | "indexed" | "failed";

interface DbPaper {
  id: string;
  organization_id: string;
  pmid: string | null;
  doi: string | null;
  title: string;
  abstract: string | null;
  authors: unknown;
  journal: string | null;
  pub_date: string | null;
  study_type: string | null;
  url: string | null;
  pdf_r2_key: string | null;
  pdf_object_key: string | null;
  embedding_status: string;
  embedding_error: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  note_count?: number;
}

interface DbNote {
  id: string;
  organization_id: string;
  paper_id: string;
  user_id: string;
  content: string;
  page_ref: string | null;
  highlight_color: string;
  created_at: string;
  updated_at: string;
}

interface ClientPaperRow {
  id: string;
  organization_id: string;
  pmid?: string | null;
  doi?: string | null;
  title: string;
  abstract?: string | null;
  authors?: string[] | null;
  journal?: string | null;
  pub_date?: string | null;
  study_type?: string | null;
  url?: string | null;
  pdf_r2_key?: string | null;
  pdf_object_key?: string | null;
  embedding_status: EmbeddingStatus;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface ClientNoteRow {
  id: string;
  paper_id: string;
  user_id: string;
  content: string;
  page_ref?: string | null;
  highlight_color: "yellow" | "blue" | "green" | "red" | "purple";
  created_at?: string;
}

function toPaperRow(p: DbPaper): ClientPaperRow {
  return {
    id: p.id,
    organization_id: p.organization_id,
    pmid: p.pmid,
    doi: p.doi,
    title: p.title,
    abstract: p.abstract,
    authors: (Array.isArray(p.authors) ? p.authors : (p.authors as string[] | null)) ?? null,
    journal: p.journal,
    pub_date: p.pub_date,
    study_type: p.study_type,
    url: p.url,
    pdf_r2_key: p.pdf_r2_key,
    pdf_object_key: p.pdf_object_key,
    embedding_status: (p.embedding_status as EmbeddingStatus) ?? "pending",
    created_by: p.created_by,
    created_at: p.created_at,
    updated_at: p.updated_at,
  };
}

function toNoteRow(n: DbNote): ClientNoteRow {
  return {
    id: n.id,
    paper_id: n.paper_id,
    user_id: n.user_id,
    content: n.content,
    page_ref: n.page_ref ?? null,
    highlight_color: (n.highlight_color as ClientNoteRow["highlight_color"]) ?? "yellow",
    created_at: n.created_at,
  };
}

const listPapersSchema = z.object({
  status: z.enum(["pending", "processing", "indexed", "failed"]).optional(),
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  offset: z.coerce.number().int().min(0).default(0),
});

const importPaperSchema = z
  .object({
    pmid: z.string().trim().min(1).max(40).optional(),
    doi: z.string().trim().min(1).max(200).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.pmid && !v.doi) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "pmid ou doi obrigatório" });
    }
  });

const createNoteSchema = z.object({
  content: z.string().min(1).max(5000),
  page_ref: z.string().max(40).optional(),
  highlight_color: z.enum(["yellow", "blue", "green", "red", "purple"]).default("yellow"),
});

const semanticSearchSchema = z.object({
  query: z.string().trim().min(1).max(1000),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  study_type: z.string().trim().optional(),
});

const updatePaperSchema = z.object({
  title: z.string().trim().min(1).max(500).optional(),
  abstract: z.string().optional().nullable(),
  authors: z.array(z.string()).optional().nullable(),
  journal: z.string().trim().max(300).optional().nullable(),
  pub_date: z.string().trim().max(50).optional().nullable(),
  study_type: z
    .enum(["randomized_controlled", "observational", "case_series", "review", "meta_analysis", "other"])
    .optional()
    .nullable(),
  url: z.string().trim().optional().nullable(),
  doi: z.string().trim().max(200).optional().nullable(),
  pmid: z.string().trim().max(40).optional().nullable(),
});

function chunkText(text: string, max = 1000): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts: string[] = [];
  for (let i = 0; i < clean.length; i += max) {
    parts.push(clean.slice(i, i + max));
  }
  return parts;
}

export const papersRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

papersRoutes.get("/", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const q = listPapersSchema.parse(c.req.query());
  const read = getRawSql(c.env, "read");

  let where = "WHERE p.organization_id = $1";
  const params: unknown[] = [orgId];
  let idx = 2;

  if (q.status) {
    where += ` AND p.embedding_status = $${idx}`;
    params.push(q.status);
    idx++;
  }
  if (q.search) {
    where += ` AND (p.title ILIKE $${idx} OR p.abstract ILIKE $${idx} OR p.authors::text ILIKE $${idx})`;
    params.push(`%${q.search}%`);
    idx++;
  }

  const papersRes = await read<DbPaper & { note_count?: number }>(
    `SELECT p.*, (SELECT COUNT(*) FROM paper_notes n WHERE n.paper_id = p.id)::int AS note_count
     FROM papers p ${where} ORDER BY p.created_at DESC, p.id DESC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, q.limit, q.offset],
  );

  return c.json({ data: papersRes.rows.map(toPaperRow) });
});

papersRoutes.get("/:id", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const paper = await read<DbPaper & { note_count?: number }>(
    `SELECT p.*, (SELECT COUNT(*) FROM paper_notes n WHERE n.paper_id = p.id)::int AS note_count
     FROM papers p WHERE p.id = $1::uuid AND p.organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (paper.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  return c.json({ data: toPaperRow(paper.rows[0]) });
});

papersRoutes.post("/import", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const userId = c.get("user").uid;
  const body = importPaperSchema.parse(await c.req.json());

  try {
    const identifier = body.doi ?? body.pmid!;
    const articles = await searchPubmed(c.env, { q: identifier, sort: "relevance", limit: 1 });
    if (!articles.length) {
      return c.json({ error: "Nenhum artigo encontrado para o identificador informado" }, 404);
    }

    const article = articles[0];
    const write = getRawSql(c.env, "write");
    await upsertArticles(write, [article]);

    const paperId = crypto.randomUUID();
    await write(
      `INSERT INTO papers (id, organization_id, pmid, doi, title, abstract, authors, journal, pub_date, study_type, url, embedding_status, created_by, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending',$12, now(), now())`,
      [
        paperId,
        orgId,
        article.pmid,
        article.doi,
        article.title,
        article.abstract,
        JSON.stringify(article.authors),
        article.journal,
        article.pubDate,
        article.studyType,
        article.url,
        userId,
      ],
    );

    const inserted = await write<DbPaper>(`SELECT * FROM papers WHERE id = $1::uuid`, [paperId]);
    return c.json({ data: toPaperRow(inserted.rows[0]) }, 201);
  } catch (e: any) {
    console.error("[papers] Falha ao importar artigo:", e instanceof Error ? e.message : String(e));
    return c.json({ error: "Falha ao importar artigo científico" }, 500);
  }
});

papersRoutes.post("/:id/upload-pdf", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const paper = await read<{ id: string }>(
    `SELECT id FROM papers p WHERE p.id = $1::uuid AND p.organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (paper.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  const form = await c.req.parseBody();
  const file = form["file"];
  if (!(file instanceof File)) {
    return c.json({ error: "Arquivo inválido" }, 400);
  }

  if (!c.env.CLINICAL_DOCS_BUCKET) {
    return c.json({ error: "Storage de documentos indisponível" }, 500);
  }

  const key = `papers/${orgId}/${paperId}/${file.name}`;
  await c.env.CLINICAL_DOCS_BUCKET.put(key, file, {
    httpMetadata: { contentType: file.type || "application/pdf" },
  });

  const write = getRawSql(c.env, "write");
  await write(
    `UPDATE papers SET pdf_r2_key = $1, pdf_object_key = $1, updated_at = now() WHERE id = $2::uuid AND organization_id = $3::uuid`,
    [key, paperId, orgId],
  );

  return c.json({ success: true, r2_key: key, ai_search_file_id: undefined, embedding_status: "pending" });
});

papersRoutes.get("/:id/pdf", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const paper = await read<{ id: string; pdf_r2_key: string | null; title: string }>(
    `SELECT id, pdf_r2_key, title FROM papers p WHERE p.id = $1::uuid AND p.organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (paper.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  const key = paper.rows[0].pdf_r2_key;
  if (!key || !c.env.CLINICAL_DOCS_BUCKET) {
    return c.json({ error: "PDF não disponível para este artigo" }, 404);
  }

  const object = await c.env.CLINICAL_DOCS_BUCKET.get(key);
  if (!object) {
    return c.json({ error: "Arquivo PDF não encontrado no storage" }, 404);
  }

  const filename = key.split("/").pop() ?? "paper.pdf";
  c.header("Content-Type", object.httpMetadata?.contentType ?? "application/pdf");
  c.header("Content-Disposition", `inline; filename="${filename}"`);
  c.header("Cache-Control", "private, max-age=300");
  return c.body(object.body, 200);
});

papersRoutes.post("/:id/embeddings", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const paper = await read<{ id: string; title: string; abstract: string | null }>(
    `SELECT id, title, abstract FROM papers p WHERE p.id = $1::uuid AND p.organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (paper.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  const row = paper.rows[0];
  const chunks = chunkText(`${row.title}. ${row.abstract ?? ""}`);
  if (chunks.length === 0) {
    return c.json({ error: "Sem conteúdo para gerar embeddings" }, 400);
  }

  const embed = await c.env.AI.run(WORKERS_AI_MODELS.embeddings_bge_m3, { text: chunks });
  const data: number[][] = Array.isArray(embed?.data) ? (embed.data as number[][]) : [];

  const vectors = chunks.map((chunk, i) => ({
    id: `${paperId}_chunk_${i}`,
    values: (data[i] ?? []) as number[],
    metadata: {
      paper_id: paperId,
      org_id: orgId,
      chunk_index: i,
      text: chunk.slice(0, 200),
    },
  }));

  await c.env.PAPER_EMBEDDINGS.upsert(vectors);

  const write = getRawSql(c.env, "write");
  await write(
    `UPDATE papers SET embedding_status = 'indexed', updated_at = now() WHERE id = $1::uuid AND organization_id = $2::uuid`,
    [paperId, orgId],
  );

  return c.json({ success: true, embedding_status: "indexed" });
});

papersRoutes.get("/:id/translation", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const paper = await read<{ id: string; title: string; abstract: string | null }>(
    `SELECT id, title, abstract FROM papers p WHERE p.id = $1::uuid AND p.organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (paper.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  const original = paper.rows[0].abstract ?? paper.rows[0].title;
  if (!original.trim()) {
    return c.json({ error: "Sem conteúdo para traduzir" }, 400);
  }

  const resp = await runAi(c.env, WORKERS_AI_MODELS.llama_3_3_70b, {
    messages: [
      {
        role: "system",
        content:
          "Você é um tradutor técnico-científico. Traduza o texto a seguir para pt-BR, preservando a estrutura de parágrafos e a precisão terminológica. Retorne apenas o texto traduzido.",
      },
      { role: "user", content: original.slice(0, 12000) },
    ],
  });
  const translated = readAiText(resp);

  return c.json({ data: { translation: translated, abstract_original: original } });
});

papersRoutes.post("/semantic-search", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const body = semanticSearchSchema.parse(await c.req.json());
  const queryText = body.query.trim();

  const embed = await c.env.AI.run(WORKERS_AI_MODELS.embeddings_bge_m3, { text: queryText });
  const embedding: number[] = Array.isArray(embed?.data)
    ? (embed.data[0] ?? [])
    : (embed?.embedding ?? []);

  const matches = await c.env.PAPER_EMBEDDINGS.query(embedding, {
    topK: body.limit,
    returnMetadata: "all",
  });

  const paperScores = new Map<string, number>();
  for (const m of matches.matches) {
    if ((m.metadata as { org_id?: string } | undefined)?.org_id !== orgId) continue;
    const pid = m.id.replace(/_chunk_\d+$/, "");
    if (!pid) continue;
    const prev = paperScores.get(pid) ?? -Infinity;
    if (m.score > prev) paperScores.set(pid, m.score);
  }

  const ids = Array.from(paperScores.keys());
  if (ids.length === 0) {
    return c.json({ data: [] });
  }

  const read = getRawSql(c.env, "read");
  const papers = await read<DbPaper>(
    `SELECT id, title, abstract FROM papers p WHERE p.organization_id = $1::uuid AND p.id = ANY($2::uuid[])`,
    [orgId, ids],
  );
  const byId = new Map(papers.rows.map((p) => [p.id, p]));

  const results = ids
    .map((id) => {
      const p = byId.get(id);
      return {
        paper_id: id,
        score: Number((paperScores.get(id) ?? 0).toFixed(4)),
        title: p?.title ?? "",
        abstract: p?.abstract ?? undefined,
      };
    })
    .filter((r) => r.title !== "");

  return c.json({ data: results });
});

papersRoutes.get("/:id/notes", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const read = getRawSql(c.env, "read");

  const notes = await read<DbNote>(
    `SELECT * FROM paper_notes n WHERE n.paper_id = $1::uuid AND n.organization_id = $2::uuid
     ORDER BY n.page_ref ASC NULLS LAST, n.created_at ASC`,
    [paperId, orgId],
  );

  return c.json({ data: notes.rows.map(toNoteRow) });
});

papersRoutes.post("/:id/notes", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const userId = c.get("user").uid;
  const paperId = c.req.param("id");
  const body = createNoteSchema.parse(await c.req.json());
  const write = getRawSql(c.env, "write");

  const result = await write<DbNote>(
    `INSERT INTO paper_notes (id, organization_id, paper_id, user_id, content, page_ref, highlight_color, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7, now(), now()) RETURNING *`,
    [
      crypto.randomUUID(),
      orgId,
      paperId,
      userId,
      body.content,
      body.page_ref ?? null,
      body.highlight_color,
    ],
  );

  return c.json({ data: toNoteRow(result.rows[0]) }, 201);
});

papersRoutes.put("/:id", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const body = updatePaperSchema.parse(await c.req.json());
  const write = getRawSql(c.env, "write");

  const existing = await write<DbPaper>(
    `SELECT * FROM papers WHERE id = $1::uuid AND organization_id = $2::uuid`,
    [paperId, orgId],
  );
  if (existing.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  const updates: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (body.title !== undefined) {
    updates.push(`title = $${idx++}`);
    params.push(body.title);
  }
  if (body.abstract !== undefined) {
    updates.push(`abstract = $${idx++}`);
    params.push(body.abstract);
  }
  if (body.authors !== undefined) {
    updates.push(`authors = $${idx++}::jsonb`);
    params.push(JSON.stringify(body.authors || []));
  }
  if (body.journal !== undefined) {
    updates.push(`journal = $${idx++}`);
    params.push(body.journal || null);
  }
  if (body.pub_date !== undefined) {
    updates.push(`pub_date = $${idx++}`);
    params.push(body.pub_date || null);
  }
  if (body.study_type !== undefined) {
    updates.push(`study_type = $${idx++}`);
    params.push(body.study_type || null);
  }
  if (body.url !== undefined) {
    updates.push(`url = $${idx++}`);
    params.push(body.url || null);
  }
  if (body.doi !== undefined) {
    updates.push(`doi = $${idx++}`);
    params.push(body.doi || null);
  }
  if (body.pmid !== undefined) {
    updates.push(`pmid = $${idx++}`);
    params.push(body.pmid || null);
  }

  if (updates.length > 0) {
    updates.push(`updated_at = now()`);
    params.push(paperId, orgId);
    const sql = `UPDATE papers SET ${updates.join(", ")} WHERE id = $${idx}::uuid AND organization_id = $${idx + 1}::uuid RETURNING *`;
    const updated = await write<DbPaper>(sql, params);
    return c.json({ data: toPaperRow(updated.rows[0]) });
  }

  return c.json({ data: toPaperRow(existing.rows[0]) });
});

papersRoutes.delete("/:id", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const paperId = c.req.param("id");
  const write = getRawSql(c.env, "write");

  const deleted = await write(
    `DELETE FROM papers WHERE id = $1::uuid AND organization_id = $2::uuid RETURNING id`,
    [paperId, orgId],
  );
  if (deleted.rows.length === 0) {
    return c.json({ error: "Paper não encontrado" }, 404);
  }

  return c.json({ ok: true });
});
