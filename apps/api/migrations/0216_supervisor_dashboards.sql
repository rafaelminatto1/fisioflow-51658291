-- Migration: 0216_supervisor_dashboards.sql
-- Portal Supervisor — R5 (Fase 2).
--
-- A tabela `supervisor_audit_log` ja foi criada pela migration 0218
-- (Data API grants) com um schema focado em auditoria da tool
-- execute_read_only_sql. Aqui adicionamos, de forma ADITIVA e nao
-- destrutiva, as colunas necessarias para registrar as ações do portal
-- supervisor (visualização de KPIs, exportacao CSV, drill-downs,
-- aprovacoes, mudancas de papel, overrides).
--
-- Colunas novas:
--   supervisor_id        TEXT       -- uid do supervisor que executou a ação
--   action               TEXT       -- tipo da ação (CHECK restrito a 7 valores)
--   target_resource_type TEXT       -- tipo do recurso alvo (ex.: patient, protocol)
--   target_resource_id   TEXT       -- id do recurso alvo
--   ip                   INET       -- IP de origem
--   user_agent           TEXT       -- User-Agent de origem
--   payload              JSONB      -- metadados extras da ação
--
-- A constraint CHECK em `action` e nao-destrutiva: as linhas existentes
-- (inseridas pela 0218) nao tem `action`, portanto nao violam a
-- constraint. Insercoes novas devem fornecer `action`.
--
-- Tambem cria a tabela `supervisor_mfa_secrets` para guardar o hash
-- TOTP usado na checagem do header X-MFA-Verified do portal supervisor.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'supervisor_audit_log'
      AND column_name = 'supervisor_id'
  ) THEN
    ALTER TABLE supervisor_audit_log
      ADD COLUMN supervisor_id TEXT,
      ADD COLUMN action TEXT,
      ADD COLUMN target_resource_type TEXT,
      ADD COLUMN target_resource_id TEXT,
      ADD COLUMN ip INET,
      ADD COLUMN user_agent TEXT,
      ADD COLUMN payload JSONB;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'supervisor_audit_log_action_check'
  ) THEN
    ALTER TABLE supervisor_audit_log
      ADD CONSTRAINT supervisor_audit_log_action_check CHECK (
        action IS NULL OR action IN (
          'view_kpi',
          'export_csv',
          'view_patient_detail',
          'approve_protocol',
          'reject_protocol',
          'change_role',
          'override_approval'
        )
      );
  END IF;
END
$$;

-- Indice principal da Fase 2 — espelha o nome usado pela 0218 para nao
-- duplicar. Idempotente.
CREATE INDEX IF NOT EXISTS idx_supervisor_audit_log_org_created
  ON supervisor_audit_log (organization_id, created_at DESC);

-- Tabela de segredos TOTP por supervisor. A coluna secret_hash guarda o
-- hash do codigo de 6 digitos gerado pelo TOTP (em producao usar bcrypt;
-- nesta fase o agente verifica por igualdade com o codigo "000000" sob
-- MFA_DEV_BYPASS=1 ou contra este hash).
CREATE TABLE IF NOT EXISTS supervisor_mfa_secrets (
  supervisor_id TEXT PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  secret_hash TEXT NOT NULL,
  enabled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_verified_at TIMESTAMPTZ
);

ALTER TABLE supervisor_mfa_secrets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'supervisor_mfa_secrets'
      AND policyname = 'org_isolation_supervisor_mfa_secrets'
  ) THEN
    CREATE POLICY org_isolation_supervisor_mfa_secrets ON supervisor_mfa_secrets
      FOR ALL
      USING (organization_id::text = current_setting('app.org_id', true))
      WITH CHECK (organization_id::text = current_setting('app.org_id', true));
  END IF;
END
$$;