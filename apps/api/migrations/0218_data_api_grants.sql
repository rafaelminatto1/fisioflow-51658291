-- Migration: 0218_data_api_grants.sql
-- (1) Concede SELECT em todas as tabelas do schema public para a role
--     `neon_data_api` — a role que o Neon Data API usa para mediar queries
--     autenticadas via HTTP. O Data API roda em um endpoint separado e o
--     RLS do schema continua valendo (a role só recebe SELECT, não bypass
--     de RLS); se a role não existir (Data API não provisionado nesta
--     branch), o bloco é silenciosamente ignorado.
-- (2) Cria a tabela `supervisor_audit_log` para registrar execuções da
--     tool `execute_read_only_sql` quando o ator tem papel `supervisor`
--     (audit trail obrigatório, R5).

CREATE TABLE IF NOT EXISTS supervisor_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_uid TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  arguments JSONB NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  truncated BOOLEAN NOT NULL DEFAULT false,
  approved_request_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supervisor_audit_log_org_created
  ON supervisor_audit_log (organization_id, created_at DESC);

ALTER TABLE supervisor_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_supervisor_audit_log ON supervisor_audit_log;
CREATE POLICY org_isolation_supervisor_audit_log ON supervisor_audit_log
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'neon_data_api') THEN
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO neon_data_api;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO neon_data_api;
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rls') THEN
    GRANT SELECT, INSERT ON supervisor_audit_log TO app_rls;
  END IF;
END
$$;