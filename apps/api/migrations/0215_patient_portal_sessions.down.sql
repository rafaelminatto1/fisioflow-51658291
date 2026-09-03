-- Rollback: 0215_patient_portal_sessions.down.sql
DROP POLICY IF EXISTS anon_insert_patient_portal_sessions ON patient_portal_sessions;
DROP POLICY IF EXISTS org_isolation_patient_portal_sessions ON patient_portal_sessions;
ALTER TABLE IF EXISTS patient_portal_sessions DISABLE ROW LEVEL SECURITY;
DROP INDEX IF EXISTS idx_portal_sessions_patient;
DROP INDEX IF EXISTS idx_portal_sessions_token_hash;
DROP TABLE IF EXISTS patient_portal_sessions;