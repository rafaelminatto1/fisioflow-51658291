import {
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organizations } from "./organizations";
import { relations } from "drizzle-orm";

export const articleKindEnum = pgEnum("article_kind", [
  "pdf",
  "link",
  "protocol",
  "presentation",
  "note",
]);

export const articleVisibilityEnum = pgEnum("article_visibility", [
  "public",
  "org",
  "patient",
]);

export const editorialStatusEnum = pgEnum("editorial_status", [
  "draft",
  "triage",
  "clinical_review",
  "approved",
  "published",
  "review_due",
  "archived",
]);

export const technicalStatusEnum = pgEnum("technical_status", [
  "not_started",
  "queued",
  "processing",
  "indexed",
  "failed",
]);

function articleOrganizationPolicy(tableName: string, organizationId: any) {
  return sql`${organizationId}::text = current_setting('app.org_id', true)`;
}

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),

    slug: text("slug").notNull(),
    kind: articleKindEnum("kind").notNull(),

    title: text("title").notNull(),
    description: text("description"),
    contentMd: text("content_md"),
    contentHtml: text("content_html"),

    metadata: jsonb("metadata").$type<ArticleMetadata>().notNull().default(sql`'{}'::jsonb`),

    fileKey: text("file_key"),
    fileName: text("file_name"),
    fileSize: integer("file_size"),
    mimeType: text("mime_type"),

    visibility: articleVisibilityEnum("visibility").notNull().default("org"),
    editorialStatus: editorialStatusEnum("editorial_status").notNull().default("draft"),
    technicalStatus: technicalStatusEnum("technical_status").notNull().default("not_started"),

    approvedVersionId: uuid("approved_version_id"),
    publishedVersionId: uuid("published_version_id"),

    version: integer("version").notNull().default(1),
    rowVersion: integer("row_version").notNull().default(1),

    legacySourceId: text("legacy_source_id"),
    legacySourceType: text("legacy_source_type"),

    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by"),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),

    embedding: customType<{ data: number[] }>({
      dataType() {
        return "vector(1024)";
      },
    })("embedding"),
  },
  (table) => [
    uniqueIndex("articles_org_slug_unique").on(table.organizationId, table.slug).where(sql`${table.deletedAt} IS NULL`),

    index("idx_articles_org_kind").on(table.organizationId, table.kind).where(sql`${table.deletedAt} IS NULL`),
    index("idx_articles_org_visibility").on(table.organizationId, table.visibility).where(sql`${table.deletedAt} IS NULL`),
    index("idx_articles_org_editorial").on(table.organizationId, table.editorialStatus).where(sql`${table.deletedAt} IS NULL`),
    index("idx_articles_org_technical").on(table.organizationId, table.technicalStatus).where(sql`${table.deletedAt} IS NULL`),

    index("idx_articles_metadata_gin").using("gin", table.metadata),
    index("idx_articles_search_tsv").using(
      "gin",
      sql`to_tsvector('portuguese', coalesce(${table.title},'') || ' ' || coalesce(${table.description},'') || ' ' || coalesce(${table.contentMd},''))`
    ).where(sql`${table.deletedAt} IS NULL`),

    index("idx_articles_legacy").on(table.legacySourceType, table.legacySourceId),

    index("idx_articles_embedding").using("hnsw", table.embedding.op("vector_cosine_ops")).where(sql`${table.embedding} IS NOT NULL`),
  ]
);

export const articlesVersions = pgTable(
  "articles_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id),

    versionNumber: integer("version_number").notNull(),
    title: text("title").notNull(),
    contentMd: text("content_md"),
    metadata: jsonb("metadata").$type<ArticleMetadata>().notNull().default(sql`'{}'::jsonb`),
    editorialStatus: editorialStatusEnum("editorial_status").notNull(),
    changeSummary: text("change_summary"),

    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique("articles_versions_article_version_unique").on(table.articleId, table.versionNumber),
    index("idx_articles_versions_article").on(table.articleId),
    index("idx_articles_versions_org_created").on(table.organizationId, table.createdAt.desc()),
  ]
);

export const articlesRelations = relations(articles, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [articles.organizationId],
    references: [organizations.id],
  }),
  approvedVersion: one(articlesVersions, {
    fields: [articles.approvedVersionId],
    references: [articlesVersions.id],
    relationName: "approved",
  }),
  publishedVersion: one(articlesVersions, {
    fields: [articles.publishedVersionId],
    references: [articlesVersions.id],
    relationName: "published",
  }),
  versions: many(articlesVersions),
}));

export const articlesVersionsRelations = relations(articlesVersions, ({ one }) => ({
  article: one(articles, {
    fields: [articlesVersions.articleId],
    references: [articles.id],
  }),
  organization: one(organizations, {
    fields: [articlesVersions.organizationId],
    references: [organizations.id],
  }),
}));

export type ArticleKind = (typeof articleKindEnum.enumValues)[number];
export type ArticleVisibility = (typeof articleVisibilityEnum.enumValues)[number];
export type EditorialStatus = (typeof editorialStatusEnum.enumValues)[number];
export type TechnicalStatus = (typeof technicalStatusEnum.enumValues)[number];

export interface PdfMetadata {
  file_key: string;
  page_count: number;
  file_size: number;
  authors: string[];
  journal?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  evidence_level?: string;
}

export interface LinkMetadata {
  url: string;
  domain: string;
  favicon_url?: string;
  og_image?: string;
  og_description?: string;
}

export interface ProtocolPhase {
  week_start: number;
  week_end: number;
  objectives: string[];
  exercises: string[];
}

export interface ProtocolMetadata {
  condition: string;
  phases: ProtocolPhase[];
  weeks_total: number;
  objectives: string;
  contraindications: string;
  evidence_level: string;
  protocol_type: string;
}

export interface PresentationMetadata {
  slides_count: number;
  format: "pptx" | "pdf" | "mdx" | "reveal";
  speaker_notes?: string;
  event?: string;
  date?: string;
  video_url?: string;
}

export interface NoteMetadata {
  tags: string[];
  related_articles: string[];
  is_clinical_pearl: boolean;
}

export interface UploadMetadata {
  area_clinica: string;
}

export type ArticleMetadata =
  | PdfMetadata
  | LinkMetadata
  | ProtocolMetadata
  | PresentationMetadata
  | NoteMetadata
  | UploadMetadata;

export type Article = typeof articles.$inferSelect;
export type NewArticle = typeof articles.$inferInsert;
export type ArticleVersion = typeof articlesVersions.$inferSelect;
export type NewArticleVersion = typeof articlesVersions.$inferInsert;