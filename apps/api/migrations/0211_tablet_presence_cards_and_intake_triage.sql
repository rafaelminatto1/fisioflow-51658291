-- 0181_tablet_presence_cards_and_intake_triage.sql
--
-- Digitalização da Ficha de Presença de 10 Sessões no Tablet da Recepção,
-- Formulário de Triagem/Inscrição (Recovery vs Reabilitação),
-- Confirmação de Agendamentos e Backfill de Pacientes em Contatos.

BEGIN;

-- 1. Campos clínicos e demográficos adicionais na tabela `patients`
ALTER TABLE patients ADD COLUMN IF NOT EXISTS sport_activity TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS neighborhood TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS patient_type TEXT DEFAULT 'reabilitacao';
ALTER TABLE patients ADD COLUMN IF NOT EXISTS acquisition_channel TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS previous_surgeries TEXT;
ALTER TABLE patients ADD COLUMN IF NOT EXISTS main_complaint TEXT;

-- 2. Tabela de Fichas/Cartões de Presença (Bloco de 10 Sessões)
CREATE TABLE IF NOT EXISTS patient_attendance_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    card_number INT NOT NULL DEFAULT 1,
    package_id UUID REFERENCES patient_packages(id) ON DELETE SET NULL,
    modality TEXT NOT NULL DEFAULT 'reabilitacao', -- 'recovery', 'reabilitacao', 'avulsa', 'pilates'
    total_sessions INT NOT NULL DEFAULT 10,
    completed_sessions INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    status TEXT NOT NULL DEFAULT 'active', -- 'active', 'completed', 'renewed', 'archived'
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_cards_patient ON patient_attendance_cards(patient_id, is_active);
CREATE INDEX IF NOT EXISTS idx_attendance_cards_org ON patient_attendance_cards(organization_id);

-- 3. Tabela de Linhas/Itens da Ficha de Presença (Sessões 1 a 10)
CREATE TABLE IF NOT EXISTS patient_attendance_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id UUID NOT NULL REFERENCES patient_attendance_cards(id) ON DELETE CASCADE,
    session_number INT NOT NULL, -- 1 a 10
    appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    session_date DATE NOT NULL,
    session_time TIME,
    signature_data TEXT, -- SVG/PNG vetorizado ou imagem base64 capturada pelo stylus do tablet
    signed_at TIMESTAMP WITH TIME ZONE,
    payment_status TEXT NOT NULL DEFAULT 'pago', -- 'pago' (PG), 'pendente', 'isento'
    payment_method TEXT DEFAULT 'pacote', -- 'pix', 'cartao', 'dinheiro', 'pacote', 'convenio'
    therapist_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    therapist_name TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(card_id, session_number)
);

CREATE INDEX IF NOT EXISTS idx_attendance_items_card ON patient_attendance_items(card_id);
CREATE INDEX IF NOT EXISTS idx_attendance_items_date ON patient_attendance_items(session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_items_appt ON patient_attendance_items(appointment_id);

-- 4. Tabela de Tokens de Triagem / Pré-Cadastro Digital
CREATE TABLE IF NOT EXISTS patient_intake_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    phone TEXT,
    patient_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'submitted', 'expired'
    form_data JSONB DEFAULT '{}'::jsonb,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    submitted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_intake_tokens_token ON patient_intake_tokens(token);
CREATE INDEX IF NOT EXISTS idx_intake_tokens_org ON patient_intake_tokens(organization_id);

-- 5. Backfill: Garante contato unificado na tabela `contacts` para os 1.060 pacientes
DO $$
DECLARE
  v_p RECORD;
  v_contact_id UUID;
  n_created INT := 0;
BEGIN
  FOR v_p IN 
    SELECT p.id, p.organization_id, p.full_name, p.phone, p.email, p.created_at, p.updated_at
    FROM patients p
    WHERE p.organization_id IS NOT NULL
  LOOP
    SELECT id INTO v_contact_id 
    FROM contacts 
    WHERE organization_id = v_p.organization_id 
      AND (primary_patient_id = v_p.id OR (v_p.phone IS NOT NULL AND v_p.phone != '' AND telefone = v_p.phone))
    LIMIT 1;

    IF v_contact_id IS NULL THEN
      INSERT INTO contacts (
        organization_id, nome, telefone, email, lifecycle_stage,
        primary_patient_id, created_at, updated_at
      ) VALUES (
        v_p.organization_id,
        v_p.full_name,
        NULLIF(trim(v_p.phone), ''),
        NULLIF(trim(v_p.email), ''),
        'customer'::contact_lifecycle_stage,
        v_p.id,
        COALESCE(v_p.created_at, NOW()),
        COALESCE(v_p.updated_at, NOW())
      )
      RETURNING id INTO v_contact_id;
      
      n_created := n_created + 1;
    ELSE
      UPDATE contacts SET
        primary_patient_id = COALESCE(primary_patient_id, v_p.id),
        telefone = COALESCE(telefone, NULLIF(trim(v_p.phone), '')),
        email = COALESCE(email, NULLIF(trim(v_p.email), '')),
        updated_at = NOW()
      WHERE id = v_contact_id;
    END IF;
  END LOOP;

  RAISE NOTICE 'Backfill contatos concluído: % contatos criados/vinculados aos pacientes.', n_created;
END $$;

COMMIT;
