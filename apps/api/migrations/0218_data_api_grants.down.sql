-- Rollback: 0218_data_api_grants.down.sql
-- Revoga grants e desfaz a tabela de auditoria do supervisor.

DROP POLICY IF EXISTS org_isolation_supervisor_audit_log ON supervisor_audit_log;
ALTER TABLE IF EXISTS supervisor_audit_log DISABLE ROW LEVEL SECURITY;
DROP INDEX IF EXISTS idx_supervisor_audit_log_org_created;
DROP TABLE IF EXISTS supervisor_audit_log;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'neon_data_api') THEN
    REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM neon_data_api;
  END IF;
END
$$;