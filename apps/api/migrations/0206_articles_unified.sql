-- Migration 0206: Articles Unified Schema
-- Creates articles and articles_versions tables for the unified article model

-- Enable pgvector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- Enum types
CREATE TYPE article_kind AS ENUM ('pdf', 'link', 'protocol', 'presentation', 'note');
CREATE TYPE article_visibility AS ENUM ('public', 'org', 'patient');
CREATE TYPE editorial_status AS ENUM (
  'draft', 'triage', 'clinical_review', 'approved', 'published', 'review_due', 'archived'
);
CREATE TYPE technical_status AS ENUM (
  'not_started', 'queued', 'processing', 'indexed', 'failed'
);

-- Articles table
CREATE TABLE articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  slug TEXT NOT NULL,
  kind article_kind NOT NULL,

  title TEXT NOT NULL,
  description TEXT,
  content_md TEXT,
  content_html TEXT,

  metadata JSONB NOT NULL DEFAULT '{}',

  file_key TEXT,
  file_name TEXT,
  file_size BIGINT,
  mime_type TEXT,

  visibility article_visibility NOT NULL DEFAULT 'org',
  editorial_status editorial_status NOT NULL DEFAULT 'draft',
  technical_status technical_status NOT NULL DEFAULT 'not_started',

  approved_version_id UUID,
  published_version_id UUID,

  version INTEGER NOT NULL DEFAULT 1,
  row_version INTEGER NOT NULL DEFAULT 1,

  legacy_source_id TEXT,
  legacy_source_type TEXT,

  created_by TEXT NOT NULL,
  updated_by TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,

  embedding vector(1024)
);

-- Unique constraint on slug per organization (excluding soft-deleted)
CREATE UNIQUE INDEX articles_org_slug_unique
  ON articles (organization_id, slug)
  WHERE deleted_at IS NULL;

-- Indexes for common query patterns
CREATE INDEX idx_articles_org_kind ON articles (organization_id, kind) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_org_visibility ON articles (organization_id, visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_org_editorial ON articles (organization_id, editorial_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_org_technical ON articles (organization_id, technical_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_legacy ON articles (legacy_source_type, legacy_source_id);

-- JSONB metadata GIN index for flexible filtering
CREATE INDEX idx_articles_metadata_gin ON articles USING GIN (metadata);

-- Full-text search index (Portuguese)
CREATE INDEX idx_articles_search_tsv
  ON articles USING GIN (
    to_tsvector('portuguese',
      coalesce(title, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(content_md, '')
    )
  )
  WHERE deleted_at IS NULL;

-- HNSW index for vector similarity search (pgvector)
CREATE INDEX idx_articles_embedding
  ON articles USING hnsw (embedding vector_cosine_ops)
  WHERE embedding IS NOT NULL;

-- Articles versions table
CREATE TABLE articles_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content_md TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  editorial_status editorial_status NOT NULL,
  change_summary TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique constraint on version number per article
CREATE UNIQUE INDEX articles_versions_article_version_unique
  ON articles_versions (article_id, version_number);

-- Indexes for version queries
CREATE INDEX idx_articles_versions_article ON articles_versions (article_id);
CREATE INDEX idx_articles_versions_org_created ON articles_versions (organization_id, created_at DESC);

-- Foreign keys for version pointers (added after both tables exist)
ALTER TABLE articles
  ADD CONSTRAINT articles_approved_version_fk
  FOREIGN KEY (approved_version_id) REFERENCES articles_versions(id) ON DELETE SET NULL;

ALTER TABLE articles
  ADD CONSTRAINT articles_published_version_fk
  FOREIGN KEY (published_version_id) REFERENCES articles_versions(id) ON DELETE SET NULL;

-- RLS Policy: organization isolation
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY articles_org_isolation ON articles
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY articles_versions_org_isolation ON articles_versions
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

-- Trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER articles_updated_at
  BEFORE UPDATE ON articles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();