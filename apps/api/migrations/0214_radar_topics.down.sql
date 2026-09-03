-- Rollback: 0214_radar_topics.down.sql
DROP POLICY IF EXISTS org_isolation_radar_topics ON radar_topics;
ALTER TABLE IF EXISTS radar_topics DISABLE ROW LEVEL SECURITY;
DROP INDEX IF EXISTS idx_radar_topics_org_frequency;
DROP TABLE IF EXISTS radar_topics;