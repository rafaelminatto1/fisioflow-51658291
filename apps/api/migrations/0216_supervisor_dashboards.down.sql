-- Rollback: 0216_supervisor_dashboards.down.sql
-- Apenas desfaz o que a 0216 adicionou. A tabela `supervisor_audit_log`
-- ja existia antes da 0216 (criada pela 0218), portanto nao e dropada
-- aqui — ela e dropada pelo `.down.sql` da 0218.

DROP POLICY IF EXISTS org_isolation_supervisor_mfa_secrets ON supervisor_mfa_secrets;
ALTER TABLE IF EXISTS supervisor_mfa_secrets DISABLE ROW LEVEL SECURITY;
DROP TABLE IF EXISTS supervisor_mfa_secrets;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'supervisor_audit_log_action_check'
  ) THEN
    ALTER TABLE supervisor_audit_log
      DROP CONSTRAINT supervisor_audit_log_action_check;
  END IF;
END
$$;

ALTER TABLE IF EXISTS supervisor_audit_log
  DROP COLUMN IF EXISTS payload,
  DROP COLUMN IF EXISTS user_agent,
  DROP COLUMN IF EXISTS ip,
  DROP COLUMN IF EXISTS target_resource_id,
  DROP COLUMN IF EXISTS target_resource_type,
  DROP COLUMN IF EXISTS action,
  DROP COLUMN IF EXISTS supervisor_id;

DROP INDEX IF EXISTS idx_supervisor_audit_log_org_created;