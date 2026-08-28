-- =============================================================================
-- 0204 — Consentimentos eletrônicos (LGPD) com valor probatório
-- =============================================================================
-- Hoje o aceite do pré-cadastro é um checkbox decorativo: `src/pages/PreCadastro.tsx`
-- bloqueia o envio sem ele, mas `POST /public/:token/submissions` descarta o campo.
-- Não existe data, IP, nem qual texto o paciente leu. Sem isso não há base legal
-- demonstrável para comunicação de marketing nem para uso de imagem.
--
-- A tabela é APPEND-ONLY. Revogar um consentimento é INSERIR uma linha nova com
-- granted = false, nunca dar UPDATE na anterior. O histórico completo é o que dá
-- valor probatório — um registro mutável não prova nada.
-- =============================================================================

CREATE TABLE IF NOT EXISTS consent_records (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL,

  -- Um dos dois é preenchido. No pré-cadastro ainda não existe paciente; a
  -- conversão amarra o patient_id depois, sem perder a evidência original.
  patient_id          UUID REFERENCES patients(id) ON DELETE CASCADE,
  pre_registration_id UUID REFERENCES pre_registrations(id) ON DELETE SET NULL,

  consent_type        TEXT NOT NULL,
  granted             BOOLEAN NOT NULL,

  -- Versão E texto congelado: se a clínica mudar o termo amanhã, continua sendo
  -- possível provar exatamente o que este paciente leu e aceitou.
  terms_version       TEXT NOT NULL,
  terms_text          TEXT NOT NULL,

  accepted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address          TEXT,
  user_agent          TEXT,

  -- Distingue quem CONSENTIU de quem operou o aparelho.
  capture_context     TEXT NOT NULL,
  witnessed_by        TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT consent_records_type_valido CHECK (
    consent_type IN (
      'dados_pessoais',
      'dados_sensiveis',
      'comunicacao_marketing',
      'uso_imagem'
    )
  ),
  CONSTRAINT consent_records_contexto_valido CHECK (
    capture_context IN ('link_paciente', 'quiosque_clinica', 'assistido_equipe')
  ),
  -- Um registro órfão dos dois lados não é auditável.
  CONSTRAINT consent_records_tem_titular CHECK (
    patient_id IS NOT NULL OR pre_registration_id IS NOT NULL
  )
);

-- "Qual o consentimento vigente deste paciente para este tipo?" → primeira linha.
CREATE INDEX IF NOT EXISTS idx_consent_records_patient
  ON consent_records (organization_id, patient_id, consent_type, accepted_at DESC);

-- Usado na conversão do pré-cadastro em paciente.
CREATE INDEX IF NOT EXISTS idx_consent_records_pre_registration
  ON consent_records (organization_id, pre_registration_id);

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
-- MESMA POSTURA de `pre_registrations`: ENABLE sem FORCE.
--
-- A rota pública de pré-cadastro é anônima — `createPool` roda com `app.org_id`
-- vazio, então a policy abaixo avaliaria falso e barraria o INSERT. O que faz o
-- caminho anônimo funcionar hoje é o Worker conectar como DONO da tabela, e dono
-- ignora RLS enquanto FORCE não estiver ligado.
--
-- NÃO adicionar FORCE ROW LEVEL SECURITY aqui sem antes dar à rota pública um
-- caminho explícito de org (ex.: createPoolForOrg com a org do token) — caso
-- contrário o pré-cadastro para de gravar consentimento em produção.
--
-- Os papéis `authenticated`/`anonymous` da Data API não são donos, então
-- continuam sujeitos à policy: ninguém lê consentimento de outra organização.
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_consent_records ON consent_records;
CREATE POLICY org_isolation_consent_records ON consent_records FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
