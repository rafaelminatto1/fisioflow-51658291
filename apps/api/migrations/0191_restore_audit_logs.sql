-- 0191 — Tabela de auditoria de restauração de banco (LGPD)
--
-- Última divergência do `check-drizzle-schema.mjs`: o schema Drizzle a modela
-- (packages/db/src/schema/audit.ts) e documenta que ela é exigida para
-- auditabilidade LGPD de restaurações, mas nenhuma migration a criava.

CREATE TABLE IF NOT EXISTS restore_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id),
  restored_at timestamp NOT NULL DEFAULT now(),
  restore_point_timestamp timestamp NOT NULL,
  reason text NOT NULL,
  operator_id uuid NOT NULL,
  branch_name varchar(255) NOT NULL,
  status varchar(50) NOT NULL,
  notes text
);

CREATE INDEX IF NOT EXISTS idx_restore_audit_logs_org_date
  ON restore_audit_logs (organization_id, restored_at);
CREATE INDEX IF NOT EXISTS idx_restore_audit_logs_operator
  ON restore_audit_logs (operator_id);

ALTER TABLE restore_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE restore_audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_isolation_restore_audit_logs ON restore_audit_logs;
CREATE POLICY org_isolation_restore_audit_logs ON restore_audit_logs FOR ALL
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));
