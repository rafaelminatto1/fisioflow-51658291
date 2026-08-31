#!/usr/bin/env tsx
/**
 * Migration Script: Legacy Wiki/Knowledge → Unified Articles
 *
 * Transforms data from:
 * - wiki_pages
 * - knowledge_items + knowledge_articles
 * - exercise_protocols
 *
 * Into unified `articles` + `articles_versions` tables.
 *
 * Usage:
 *   tsx scripts/migrate-to-articles.ts --dry-run --batch-size 100
 *   tsx scripts/migrate-to-articles.ts --execute --batch-size 100
 */

import { createPool } from "../apps/api/src/lib/db.js";
import { randomUUID } from "crypto";
import { z } from "zod";

const ArgsSchema = z.object({
  "dry-run": z.boolean().default(true),
  "execute": z.boolean().default(false),
  "batch-size": z.number().int().positive().default(100),
  "org-id": z.string().uuid().optional(),
  "legacy-only": z.boolean().default(false),
});

const args = ArgsSchema.parse(
  Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [key, value] = arg.replace(/^--/, "").split("=");
      return [key, value === "true" ? true : value === "false" ? false : value];
    })
  )
);

if (args.dry-run && args.execute) {
  console.error("❌ Cannot use both --dry-run and --execute");
  process.exit(1);
}

const MODE = args.execute ? "EXECUTE" : "DRY-RUN";
console.log(`🚀 Migration mode: ${MODE}`);
console.log(`📦 Batch size: ${args["batch-size"]}`);

type LegacyWikiPage = {
  id: string;
  slug: string;
  title: string;
  content: string | null;
  html_content: string | null;
  category: string | null;
  tags: string[] | null;
  icon: string | null;
  cover_image: string | null;
  parent_id: string | null;
  is_published: boolean;
  is_public: boolean;
  patient_visible: boolean;
  view_count: number;
  version: number;
  organization_id: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
};

type LegacyKnowledgeItem = {
  id: string;
  kind: string;
  title: string;
  slug: string | null;
  row_version: number;
  approved_version_id: string | null;
  published_version_id: string | null;
  created_by: string;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
  organization_id: string;
};

type LegacyKnowledgeArticle = {
  article_id: string;
  title: string;
  article_type: string;
  group: string | null;
  subgroup: string | null;
  focus: string[];
  evidence: string | null;
  year: number | null;
  source: string | null;
  url: string | null;
  tags: string[];
  status: string;
  summary: string | null;
  highlights: string[];
  clinical_implications: string[];
  observations: string[];
  key_questions: string[];
  vector_status: string | null;
  view_count: number;
  citation_count: number | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
  created_by: string;
};

type LegacyProtocol = {
  id: string;
  name: string;
  description: string | null;
  condition_name: string | null;
  weeks_total: number | null;
  objectives: string | null;
  contraindications: string | null;
  evidence_level: string | null;
  protocol_type: string | null;
  is_public: boolean;
  organization_id: string | null;
  phases: unknown;
  restrictions: unknown;
};

async function main() {
  const pool = createPool({} as any);

  try {
    // Fetch all legacy data
    console.log("📥 Fetching legacy data...");

    const wikiPages = await fetchWikiPages(pool, args["org-id"]);
    const knowledgeItems = await fetchKnowledgeItems(pool, args["org-id"]);
    const knowledgeArticles = await fetchKnowledgeArticles(pool, args["org-id"]);
    const protocols = await fetchProtocols(pool, args["org-id"]);

    console.log(`   wiki_pages: ${wikiPages.length}`);
    console.log(`   knowledge_items: ${knowledgeItems.length}`);
    console.log(`   knowledge_articles: ${knowledgeArticles.length}`);
    console.log(`   exercise_protocols: ${protocols.length}`);

    // Transform to articles
    console.log("🔄 Transforming data...");
    const articles = [];
    const articleVersions = [];

    // 1. wiki_pages → articles (kind: protocol | note)
    for (const wp of wikiPages) {
      const kind = wp.category === "protocolo" ? "protocol" : "note";
      const article = transformWikiPage(wp, kind);
      articles.push(article);
      articleVersions.push(createVersion(article, wp.content, wp.updated_by ?? wp.created_by));
    }

    // 2. knowledge_items + knowledge_articles → articles (kind: pdf | link | protocol | note)
    const kaMap = new Map(knowledgeArticles.map((ka) => [ka.article_id, ka]));
    for (const ki of knowledgeItems) {
      const ka = kaMap.get(ki.id);
      const kind = inferKindFromKnowledge(ki, ka);
      const article = transformKnowledgeItem(ki, ka, kind);
      articles.push(article);
      articleVersions.push(createVersion(article, ka?.metadata?.raw_text as string ?? "", ka?.created_by ?? ki.created_by));
    }

    // 3. exercise_protocols → articles (kind: protocol)
    for (const p of protocols) {
      const article = transformProtocol(p);
      articles.push(article);
      articleVersions.push(createVersion(article, JSON.stringify(p.phases) ?? "", "system"));
    }

    console.log(`   Total articles to migrate: ${articles.length}`);

    // Validate
    await validate(articles, articleVersions, pool);

    // Upsert
    if (args.execute) {
      await upsertArticles(pool, articles, args["batch-size"]);
      await upsertVersions(pool, articleVersions, args["batch-size"]);
      console.log("✅ Migration completed successfully!");
    } else {
      console.log("🔍 Dry-run completed. Use --execute to apply changes.");
    }
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

function fetchWikiPages(pool: any, orgId?: string): Promise<LegacyWikiPage[]> {
  let sql = `
    SELECT id, slug, title, content, html_content, category, tags, icon, cover_image,
           parent_id, is_published, is_public, patient_visible, view_count, version,
           organization_id, created_by, updated_by, created_at, updated_at, deleted_at
    FROM wiki_pages
    WHERE deleted_at IS NULL
  `;
  const params: string[] = [];
  if (orgId) {
    sql += " AND organization_id = $1";
    params.push(orgId);
  }
  return pool.query(sql, params).then((r: any) => r.rows);
}

function fetchKnowledgeItems(pool: any, orgId?: string): Promise<LegacyKnowledgeItem[]> {
  let sql = `
    SELECT id, kind, title, slug, row_version, approved_version_id, published_version_id,
           created_by, deleted_at, created_at, updated_at, organization_id
    FROM knowledge_items
    WHERE deleted_at IS NULL
  `;
  const params: string[] = [];
  if (orgId) {
    sql += " AND organization_id = $1";
    params.push(orgId);
  }
  return pool.query(sql, params).then((r: any) => r.rows);
}

function fetchKnowledgeArticles(pool: any, orgId?: string): Promise<LegacyKnowledgeArticle[]> {
  let sql = `
    SELECT article_id, title, article_type, "group", subgroup, focus, evidence, year,
           source, url, tags, status, summary, highlights, clinical_implications,
           observations, key_questions, vector_status, view_count, citation_count,
           metadata, created_at, updated_at, created_by
    FROM knowledge_articles
  `;
  const params: string[] = [];
  if (orgId) {
    sql += " WHERE organization_id = $1";
    params.push(orgId);
  }
  return pool.query(sql, params).then((r: any) => r.rows);
}

function fetchProtocols(pool: any, orgId?: string): Promise<LegacyProtocol[]> {
  let sql = `
    SELECT id, name, description, condition_name, weeks_total, objectives,
           contraindications, evidence_level, protocol_type, is_public, organization_id,
           phases, restrictions
    FROM exercise_protocols
    WHERE is_active = true
  `;
  const params: string[] = [];
  if (orgId) {
    sql += " AND organization_id = $1";
    params.push(orgId);
  }
  return pool.query(sql, params).then((r: any) => r.rows);
}

function inferKindFromKnowledge(ki: LegacyKnowledgeItem, ka: LegacyKnowledgeArticle | undefined): "pdf" | "link" | "protocol" | "note" {
  if (ki.kind === "source" && ka?.article_type === "pdf") return "pdf";
  if (ki.kind === "source" && ka?.article_type === "link") return "link";
  if (["protocol", "trail", "test", "exercise"].includes(ki.kind)) return "protocol";
  return "note";
}

function transformWikiPage(wp: LegacyWikiPage, kind: "protocol" | "note") {
  const metadata: any = {};
  if (kind === "protocol") {
    metadata.condition = wp.category;
    metadata.evidence_level = "Consensus";
    metadata.protocol_type = "custom";
    metadata.phases = extractPhasesFromMarkdown(wp.content ?? "");
  } else {
    metadata.tags = wp.tags ?? [];
    metadata.related_articles = [];
    metadata.is_clinical_pearl = false;
  }
  return {
    id: wp.id,
    organization_id: wp.organization_id ?? "00000000-0000-0000-0000-000000000000",
    slug: wp.slug,
    kind,
    title: wp.title,
    description: wp.content?.slice(0, 500) ?? "",
    content_md: wp.content,
    content_html: wp.html_content,
    metadata,
    visibility: wp.is_public ? "public" : wp.patient_visible ? "patient" : "org",
    editorial_status: wp.is_published ? "published" : "draft",
    technical_status: wp.is_published ? "indexed" : "not_started",
    version: wp.version,
    row_version: 1,
    legacy_source_id: wp.id,
    legacy_source_type: "wiki_pages",
    created_by: wp.created_by,
    updated_by: wp.updated_by,
    created_at: wp.created_at,
    updated_at: wp.updated_at,
    embedding: null,
  };
}

function transformKnowledgeItem(ki: LegacyKnowledgeItem, ka: LegacyKnowledgeArticle | undefined, kind: "pdf" | "link" | "protocol" | "note") {
  const metadata: any = {};
  if (kind === "pdf" && ka) {
    metadata.file_key = "";
    metadata.page_count = 0;
    metadata.file_size = 0;
    metadata.authors = [];
    metadata.journal = ka.source;
    metadata.year = ka.year;
    metadata.doi = ka.metadata?.doi as string | undefined;
    metadata.pmid = ka.metadata?.pmid as string | undefined;
    metadata.evidence_level = ka.evidenceLevel ?? ka.evidence;
  } else if (kind === "link" && ka) {
    metadata.url = ka.url;
    metadata.domain = new URL(ka.url!).hostname;
    metadata.favicon_url = `https://www.google.com/s2/favicons?domain=${new URL(ka.url!).hostname}`;
    metadata.og_image = ka.metadata?.og_image as string | undefined;
    metadata.og_description = ka.summary;
  } else if (kind === "protocol" && ka) {
    metadata.condition = ka.subgroup;
    metadata.evidence_level = ka.evidenceLevel ?? ka.evidence;
    metadata.protocol_type = "guideline";
    metadata.phases = [];
    metadata.objectives = ka.clinicalImplications?.join("\n") ?? "";
    metadata.contraindications = "";
  } else {
    metadata.tags = ka?.tags ?? [];
    metadata.related_articles = [];
    metadata.is_clinical_pearl = false;
  }
  return {
    id: ki.id,
    organization_id: ki.organization_id,
    slug: ki.slug ?? `${ki.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${ki.id.slice(0, 8)}`,
    kind,
    title: ki.title,
    description: ka?.summary ?? "",
    content_md: ka?.metadata?.raw_text as string ?? "",
    content_html: null,
    metadata,
    visibility: "org",
    editorial_status: mapLegacyStatus(ki.kind, ka?.status),
    technical_status: ka?.vector_status === "completed" ? "indexed" : "not_started",
    version: ki.row_version,
    row_version: 1,
    legacy_source_id: ki.id,
    legacy_source_type: "knowledge_items",
    created_by: ki.created_by,
    updated_by: ka?.created_by,
    created_at: ki.created_at,
    updated_at: ki.updated_at,
    embedding: null,
  };
}

function transformProtocol(p: LegacyProtocol) {
  const metadata: any = {
    condition: p.condition_name,
    evidence_level: p.evidence_level,
    protocol_type: p.protocol_type,
    phases: Array.isArray(p.phases) ? p.phases : [],
    objectives: p.objectives,
    contraindications: p.contraindications,
    weeks_total: p.weeks_total,
  };
  return {
    id: p.id,
    organization_id: p.organization_id ?? "00000000-0000-0000-0000-000000000000",
    slug: p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + p.id.slice(0, 8),
    kind: "protocol" as const,
    title: p.name,
    description: p.description ?? "",
    content_md: formatProtocolMarkdown(p),
    content_html: null,
    metadata,
    visibility: p.is_public ? "public" : "org",
    editorial_status: "published",
    technical_status: "indexed",
    version: 1,
    row_version: 1,
    legacy_source_id: p.id,
    legacy_source_type: "exercise_protocols",
    created_by: "system",
    updated_by: "system",
    created_at: new Date(),
    updated_at: new Date(),
    embedding: null,
  };
}

function createVersion(article: any, content: string, author: string) {
  return {
    id: randomUUID(),
    article_id: article.id,
    organization_id: article.organization_id,
    version_number: article.version,
    title: article.title,
    content_md: content,
    metadata: article.metadata,
    editorial_status: article.editorial_status,
    change_summary: "Migrated from legacy system",
    created_by: author,
    created_at: article.created_at,
  };
}

function extractPhasesFromMarkdown(markdown: string): any[] {
  // Simple heuristic: look for ## Fase or ## Phase headings
  const phases: any[] = [];
  const lines = markdown.split("\n");
  let currentPhase: any = null;
  for (const line of lines) {
    if (line.match(/^##\s+(Fase|Phase)\s+\d+/i)) {
      if (currentPhase) phases.push(currentPhase);
      currentPhase = { week_start: 0, week_end: 0, objectives: [], exercises: [] };
    } else if (currentPhase && line.match(/^-\s+/)) {
      currentPhase.objectives.push(line.replace(/^-\s+/, ""));
    }
  }
  if (currentPhase) phases.push(currentPhase);
  return phases.length > 0 ? phases : [{ week_start: 1, week_end: 12, objectives: [], exercises: [] }];
}

function formatProtocolMarkdown(p: LegacyProtocol): string {
  const parts = [`# Protocolo: ${p.name}`];
  if (p.condition_name) parts.push(`**Condição:** ${p.condition_name}`);
  if (p.protocol_type) parts.push(`**Tipo:** ${p.protocol_type}`);
  if (p.evidence_level) parts.push(`**Nível de Evidência:** ${p.evidence_level}`);
  if (p.weeks_total) parts.push(`**Duração:** ${p.weeks_total} semanas`);
  if (p.description) parts.push(`\n## Descrição\n${p.description}`);
  if (p.objectives) parts.push(`\n## Objetivos\n${p.objectives}`);
  if (p.contraindications) parts.push(`\n## Contraindicações\n${p.contraindications}`);
  return parts.join("\n");
}

function mapLegacyStatus(kind: string, status?: string | null): "draft" | "published" | "archived" {
  if (status === "verified" || status === "published" || status === "active") return "published";
  if (status === "archived") return "archived";
  return "draft";
}

async function validate(articles: any[], versions: any[], pool: any) {
  console.log("✅ Validating...");

  // Check duplicate slugs per org
  const slugMap = new Map<string, number>();
  for (const a of articles) {
    const key = `${a.organization_id}:${a.slug}`;
    slugMap.set(key, (slugMap.get(key) ?? 0) + 1);
  }
  const dupes = Array.from(slugMap.entries()).filter(([, c]) => c > 1);
  if (dupes.length > 0) {
    console.warn(`⚠️ Duplicate slugs found: ${dupes.length}`);
  }

  // Check legacy source mapping
  const legacyMap = new Map<string, number>();
  for (const a of articles) {
    const key = `${a.legacy_source_type}:${a.legacy_source_id}`;
    legacyMap.set(key, (legacyMap.get(key) ?? 0) + 1);
  }
  const legacyDupes = Array.from(legacyMap.entries()).filter(([, c]) => c > 1);
  if (legacyDupes.length > 0) {
    console.warn(`⚠️ Duplicate legacy sources: ${legacyDupes.length}`);
  }

  // Check version count matches
  const versionCount = new Map<string, number>();
  for (const v of versions) {
    versionCount.set(v.article_id, (versionCount.get(v.article_id) ?? 0) + 1);
  }
  console.log(`   Articles with versions: ${versionCount.size}/${articles.length}`);

  // Check org exists
  const orgIds = new Set(articles.map((a) => a.organization_id));
  for (const orgId of orgIds) {
    if (orgId === "00000000-0000-0000-0000-000000000000") continue;
    const res = await pool.query("SELECT 1 FROM organizations WHERE id = $1", [orgId]);
    if (res.rows.length === 0) {
      console.warn(`⚠️ Organization ${orgId} not found in organizations table`);
    }
  }

  console.log("✅ Validation complete");
}

async function upsertArticles(pool: any, articles: any[], batchSize: number) {
  console.log("💾 Upserting articles...");
  const sql = `
    INSERT INTO articles (
      id, organization_id, slug, kind, title, description, content_md, content_html,
      metadata, file_key, file_name, file_size, mime_type,
      visibility, editorial_status, technical_status,
      approved_version_id, published_version_id,
      version, row_version,
      legacy_source_id, legacy_source_type,
      created_by, updated_by, created_at, updated_at, deleted_at, embedding
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
    )
    ON CONFLICT (organization_id, slug) WHERE deleted_at IS NULL
    DO UPDATE SET
      kind = EXCLUDED.kind,
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      content_md = EXCLUDED.content_md,
      content_html = EXCLUDED.content_html,
      metadata = EXCLUDED.metadata,
      visibility = EXCLUDED.visibility,
      editorial_status = EXCLUDED.editorial_status,
      technical_status = EXCLUDED.technical_status,
      version = EXCLUDED.version,
      row_version = EXCLUDED.row_version,
      updated_by = EXCLUDED.updated_by,
      updated_at = NOW()
  `;

  for (let i = 0; i < articles.length; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    await pool.query("BEGIN");
    try {
      for (const a of batch) {
        await pool.query(sql, [
          a.id, a.organization_id, a.slug, a.kind, a.title, a.description,
          a.content_md, a.content_html, JSON.stringify(a.metadata),
          a.file_key, a.file_name, a.file_size, a.mime_type,
          a.visibility, a.editorial_status, a.technical_status,
          a.approved_version_id, a.published_version_id,
          a.version, a.row_version,
          a.legacy_source_id, a.legacy_source_type,
          a.created_by, a.updated_by, a.created_at, a.updated_at,
          a.deleted_at, a.embedding
        ]);
      }
      await pool.query("COMMIT");
    } catch (e) {
      await pool.query("ROLLBACK");
      throw e;
    }
    console.log(`   Batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(articles.length / batchSize)} done`);
  }
}

async function upsertVersions(pool: any, versions: any[], batchSize: number) {
  console.log("💾 Upserting article versions...");
  const sql = `
    INSERT INTO articles_versions (
      id, article_id, organization_id, version_number, title, content_md,
      metadata, editorial_status, change_summary, created_by, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT (article_id, version_number) DO NOTHING
  `;

  for (let i = 0; i < versions.length; i += batchSize) {
    const batch = versions.slice(i, i + batchSize);
    await pool.query("BEGIN");
    try {
      for (const v of batch) {
        await pool.query(sql, [
          v.id, v.article_id, v.organization_id, v.version_number,
          v.title, v.content_md, JSON.stringify(v.metadata),
          v.editorial_status, v.change_summary, v.created_by, v.created_at
        ]);
      }
      await pool.query("COMMIT");
    } catch (e) {
      await pool.query("ROLLBACK");
      throw e;
    }
  }
}

main();