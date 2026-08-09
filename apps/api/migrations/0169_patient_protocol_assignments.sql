-- 0169_patient_protocol_assignments.sql
-- Normaliza o vínculo clínico paciente ↔ protocolo usado pelo cockpit web/mobile.

DO $$ BEGIN
  CREATE TYPE patient_protocol_status AS ENUM ('active', 'paused', 'completed', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS patient_protocols (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  protocol_id uuid NOT NULL REFERENCES exercise_protocols(id) ON DELETE RESTRICT,
  professional_id text NOT NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  status patient_protocol_status NOT NULL DEFAULT 'active',
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  current_phase varchar(250),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Compatibilidade com instalações que já possuíam a tabela legada mínima.
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS professional_id text;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS start_date date DEFAULT CURRENT_DATE;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS end_date date;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS status patient_protocol_status DEFAULT 'active';
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS progress integer DEFAULT 0;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS current_phase varchar(250);
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE patient_protocols ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

UPDATE patient_protocols pp
SET organization_id = p.organization_id
FROM patients p
WHERE pp.patient_id = p.id AND pp.organization_id IS NULL;

UPDATE patient_protocols
SET professional_id = COALESCE(professional_id, 'migration'),
    start_date = COALESCE(start_date, CURRENT_DATE),
    status = COALESCE(status, 'active'),
    progress = LEAST(100, GREATEST(0, COALESCE(progress, 0))),
    created_at = COALESCE(created_at, now()),
    updated_at = COALESCE(updated_at, now());

ALTER TABLE patient_protocols ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE patient_protocols ALTER COLUMN professional_id SET NOT NULL;
ALTER TABLE patient_protocols ALTER COLUMN start_date SET NOT NULL;
ALTER TABLE patient_protocols ALTER COLUMN status SET NOT NULL;
ALTER TABLE patient_protocols ALTER COLUMN progress SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_patient_protocols_org_patient
  ON patient_protocols(organization_id, patient_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_patient_protocols_org_protocol
  ON patient_protocols(organization_id, protocol_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_protocols_active
  ON patient_protocols(organization_id, patient_id, protocol_id)
  WHERE status = 'active' AND deleted_at IS NULL;

ALTER TABLE patient_protocols ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY policy_patient_protocols_isolation ON patient_protocols
    FOR ALL TO authenticated
    USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
    WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

