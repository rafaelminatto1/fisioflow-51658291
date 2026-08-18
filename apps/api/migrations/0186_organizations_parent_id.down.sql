DROP INDEX IF EXISTS idx_organizations_parent_id;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_parent_id_nao_ciclico;
ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_parent_id_fkey;
ALTER TABLE organizations DROP COLUMN IF EXISTS parent_id;
