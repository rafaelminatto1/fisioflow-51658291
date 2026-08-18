-- 0188 — Cria tabelas que o schema Drizzle declara mas o banco não tem
--
-- Encontradas pelo `scripts/check-drizzle-schema.mjs`. As três estão modeladas
-- em packages/db/src/schema e são usadas por código em produção, mas nenhuma
-- migration jamais as criou:
--
--   trusted_device_leases  — 27 usos; a rota /api/trusted-devices está montada
--                            em index.ts e falha inteira sem a tabela
--   note_sync_operations   — 5 usos (sincronização colaborativa de notas)
--   patient_risk_scores    — 2 usos (score de risco de falta/abandono)
--   patient_risk_score_events — histórico do score acima
--
-- DDL derivada das definições Drizzle, com o mesmo padrão de RLS por
-- organização usado no resto do schema (`app.org_id`).

CREATE TABLE IF NOT EXISTS trusted_device_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  device_id varchar(128) NOT NULL,
  capabilities text[] NOT NULL DEFAULT '{}',
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  last_authenticated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trusted_device_leases_org_user
  ON trusted_device_leases (organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_trusted_device_leases_device
  ON trusted_device_leases (organization_id, device_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_trusted_device_leases_org_user_device
  ON trusted_device_leases (organization_id, user_id, device_id);

CREATE TABLE IF NOT EXISTS note_sync_operations (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  note_id uuid NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
  actor_id text NOT NULL,
  device_id text NOT NULL,
  client_sequence integer NOT NULL,
  base_revision integer NOT NULL,
  kind text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'applied',
  applied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_note_sync_operations_org_id
  ON note_sync_operations (organization_id, id);
CREATE INDEX IF NOT EXISTS idx_note_sync_operations_note_sequence
  ON note_sync_operations (organization_id, note_id, client_sequence);

CREATE TABLE IF NOT EXISTS patient_risk_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  patient_id uuid NOT NULL UNIQUE REFERENCES patients (id),
  no_show_risk integer NOT NULL DEFAULT 0,
  dropout_risk integer NOT NULL DEFAULT 0,
  non_adherence_risk integer NOT NULL DEFAULT 0,
  needs_active_contact integer DEFAULT 0,
  features jsonb,
  last_ai_explanation_at timestamp,
  last_ai_explanation text,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS patient_risk_score_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  patient_id uuid NOT NULL REFERENCES patients (id),
  event_type text NOT NULL,
  previous_score integer NOT NULL,
  new_score integer NOT NULL,
  reason text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_risk_events_patient
  ON patient_risk_score_events (patient_id);

-- RLS por organização, no mesmo padrão do restante do schema.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'trusted_device_leases',
    'note_sync_operations',
    'patient_risk_scores',
    'patient_risk_score_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS org_isolation_%s ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY org_isolation_%s ON %I FOR ALL
         USING (organization_id = (NULLIF(current_setting(''app.org_id'', true), '''')::uuid))
         WITH CHECK (organization_id = (NULLIF(current_setting(''app.org_id'', true), '''')::uuid))',
      t, t
    );
  END LOOP;
END $$;
