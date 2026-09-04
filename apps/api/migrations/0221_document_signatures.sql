-- Migration 0221: Document Digital Signatures (R8.2)
--
-- Renomeia a tabela `document_signatures` herdada da R8.1 (consentimento
-- eletrônico) para `document_signatures_legacy` e cria a nova
-- `document_signatures` com o schema do R8.2 — assinaturas digitais
-- de documentos com metadados forenses (hash, IP, geolocation, soft-revoke).
--
-- A decisão de renomear (em vez de reaproveitar a tabela antiga) vem da
-- incompatibilidade semântica entre as duas:
--   R8.1: document_type, document_title, signature_image, ip_address,
--         signing_token, signing_token_expires_at, signed_at NULLABLE
--         (signing state machine: pendente → assinado)
--   R8.2: signer_role, signature_method, signature_hash, document_hash,
--         geolocation, revoked_at, revoked_by, revoke_reason
--         (LGPD: append-only com soft-revoke)
--
-- O handler R8.1 original (apps/api/src/routes/documentSignatures.ts)
-- continua válido após este rename porque a migration 0221 é executada
-- em conjunto com a substituição do routes/documentSignatures.ts — o
-- código novo aponta para a tabela nova. As funções SECURITY DEFINER
-- da 0176 (`signing_token_organization`, `document_signature_hash_organization`)
-- ficam obsoletas: a nova tabela não tem `signing_token`. Mantemos a
-- migration idempotente checando a existência da legacy antes do rename.
--
-- NUNCA commite, NUNCA aplique sem coordenar com o deploy do código
-- R8.2 (apps/api/src/routes/documentSignatures.ts +
-- apps/api/src/agents/subagents/SignatureAgent.ts).

BEGIN;

-- -----------------------------------------------------------------------
-- 1. Preserva a tabela legada (R8.1) sob um novo nome.
-- -----------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name   = 'document_signatures'
  )
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name   = 'document_signatures_legacy'
  ) THEN
    ALTER TABLE public.document_signatures
      RENAME TO document_signatures_legacy;
  END IF;
END$$;

-- -----------------------------------------------------------------------
-- 2. Cria a nova tabela `document_signatures` (schema R8.2).
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS document_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Multi-tenancy.
  organization_id UUID NOT NULL,
  document_id     UUID NOT NULL,

  -- Identidade do signatário.
  signer_id   TEXT NOT NULL,            -- uid do Neon Auth (TEXT, não UUID)
  signer_name TEXT NOT NULL,
  signer_role TEXT NOT NULL
    CHECK (signer_role IN ('patient','therapist','supervisor','witness')),

  -- Método de captura da assinatura.
  signature_method TEXT NOT NULL
    CHECK (signature_method IN ('canvas','typed','uploaded_image')),

  -- Hashes forenses.
  -- signature_hash: SHA-256 do signature_data_url (PNG base64 do canvas
  --                 ou texto do typed). Calculado pelo servidor no momento
  --                 da criação; IMUTÁVEL após a inserção (LGPD).
  -- document_hash:  SHA-256 do documento ORIGINAL no momento da assinatura.
  --                 Fornecido pelo cliente (o cliente já tem o documento);
  --                 o servidor NÃO recalcula.
  signature_hash TEXT NOT NULL,
  document_hash  TEXT NOT NULL,

  -- Metadados de captura (probatórios).
  ip          INET,
  user_agent  TEXT,
  geolocation JSONB,

  -- Lifecycle.
  signed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at    TIMESTAMPTZ,
  revoked_by    TEXT,
  revoke_reason TEXT
);

-- -----------------------------------------------------------------------
-- 3. Índices.
-- -----------------------------------------------------------------------
-- Lookup por documento dentro da org: listagem de quem assinou o quê.
CREATE INDEX IF NOT EXISTS idx_doc_sig_org_doc
  ON document_signatures (organization_id, document_id, signed_at DESC);

-- Lookup por signatário dentro da org: "todas as assinaturas do user X".
CREATE INDEX IF NOT EXISTS idx_doc_sig_org_signer
  ON document_signatures (organization_id, signer_id, signed_at DESC);

-- -----------------------------------------------------------------------
-- 4. Row-Level Security: isolamento por organização.
-- -----------------------------------------------------------------------
ALTER TABLE document_signatures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_document_signatures ON document_signatures;
CREATE POLICY org_isolation_document_signatures ON document_signatures
  FOR ALL TO authenticated
  USING      (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

COMMENT ON TABLE document_signatures IS
  'Assinaturas digitais de documentos (R8.2). Append-only exceto pelo soft-revoke (revoked_at/revoked_by/revoke_reason). Hashes forenses imutáveis após a criação — base do valor probatório LGPD.';

COMMENT ON COLUMN document_signatures.signature_hash IS
  'SHA-256 do signature_data_url calculado pelo servidor no momento da criação. IMUTÁVEL.';

COMMENT ON COLUMN document_signatures.document_hash IS
  'SHA-256 do documento original no momento da assinatura, fornecido pelo cliente. IMUTÁVEL.';

COMMENT ON COLUMN document_signatures.geolocation IS
  'JSONB opcional com { lat, lng, accuracy_m } quando o signatário autorizou captura.';

COMMIT;
