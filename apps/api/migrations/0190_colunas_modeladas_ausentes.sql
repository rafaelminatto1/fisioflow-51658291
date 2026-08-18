-- 0190 — Alinha o banco às colunas que o schema Drizzle já modela
--
-- Últimas divergências do `scripts/check-drizzle-schema.mjs`. Todas em features
-- ainda não construídas (portal do paciente, logs de exercício, turmas,
-- pré-cadastro): as tabelas existem, mas com menos colunas do que o schema TS
-- declara. Isso não é inofensivo — o `select()` do Drizzle pede TODAS as
-- colunas declaradas, então a tabela inteira fica inutilizável pelo ORM.
--
-- Optei por criar as colunas em vez de apagá-las do schema: são aditivas e
-- nullable (custo zero) e preservam o desenho já modelado.

ALTER TABLE patient_portal_users
  ADD COLUMN IF NOT EXISTS email varchar(255),
  ADD COLUMN IF NOT EXISTS otp_secret text,
  ADD COLUMN IF NOT EXISTS magic_link_token text,
  ADD COLUMN IF NOT EXISTS magic_link_expires_at timestamp,
  ADD COLUMN IF NOT EXISTS last_login_at timestamp,
  ADD COLUMN IF NOT EXISTS biometric_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS push_token text,
  ADD COLUMN IF NOT EXISTS locale varchar(10) NOT NULL DEFAULT 'pt-BR',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deleted_at timestamp;

ALTER TABLE patient_exercise_logs
  ADD COLUMN IF NOT EXISTS prescription_id uuid,
  ADD COLUMN IF NOT EXISTS completed_at timestamp NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS sets_completed integer,
  ADD COLUMN IF NOT EXISTS reps_completed integer,
  ADD COLUMN IF NOT EXISTS duration_seconds integer;

ALTER TABLE pre_registrations
  ADD COLUMN IF NOT EXISTS converted_at timestamptz,
  ADD COLUMN IF NOT EXISTS patient_id uuid;

ALTER TABLE group_enrollments
  ADD COLUMN IF NOT EXISTS joined_at timestamp NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS valid_until timestamp,
  ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now();

ALTER TABLE group_checkins
  ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

-- group_classes.status: o schema declara, o banco tem só `is_active`.
ALTER TABLE group_classes
  ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'active';

-- exercise_media_attachments é multi-tenant no schema, mas a coluna nunca
-- existiu. Nullable para não quebrar as linhas atuais.
ALTER TABLE exercise_media_attachments
  ADD COLUMN IF NOT EXISTS organization_id uuid;

CREATE INDEX IF NOT EXISTS idx_exercise_media_attachments_org
  ON exercise_media_attachments (organization_id) WHERE organization_id IS NOT NULL;
