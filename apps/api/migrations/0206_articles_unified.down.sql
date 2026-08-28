-- Migration 0206 Down: Articles Unified Schema
-- Drops articles and articles_versions tables

DROP TRIGGER IF EXISTS articles_updated_at ON articles;
DROP FUNCTION IF EXISTS update_updated_at_column();

DROP POLICY IF EXISTS articles_versions_org_isolation ON articles_versions;
DROP POLICY IF EXISTS articles_org_isolation ON articles;

ALTER TABLE articles DROP CONSTRAINT IF EXISTS articles_published_version_fk;
ALTER TABLE articles DROP CONSTRAINT IF EXISTS articles_approved_version_fk;

DROP TABLE IF EXISTS articles_versions;
DROP TABLE IF EXISTS articles;

DROP TYPE IF EXISTS technical_status;
DROP TYPE IF EXISTS editorial_status;
DROP TYPE IF EXISTS article_visibility;
DROP TYPE IF EXISTS article_kind;