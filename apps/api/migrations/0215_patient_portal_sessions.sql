-- Migration: 0215_patient_portal_sessions.sql
-- Schema para as sessões do Patient Portal Web (público, magic-link).
-- Cada sessão é criada quando o paciente pede um magic-link e dura enquanto
-- o token não expira nem é revogado. O token NUNCA é gravado em claro — só o
-- SHA-256 (magic_token_hash) — então vazar a tabela não entrega credenciais.
--
-- O acesso pela Worker acontece em dois modos:
--   - Anônimo (rota GET /portal/:slug e POST /portal/:slug/magic-link): o
--     `app.org_id` fica vazio, então a policy de SELECT exige que o `slug`
--     também esteja em `app.portal_slug` (mesma técnica das policies de
--     booking/check-in da 0208). A escrita do magic-link é feita em transação
--     só com o INSERT, fora de qualquer org.
--   - Mutação autenticada (POST /portal/mutate): a Worker abre o contexto
--     com `runWithOrg` depois que `consumeMagicLink` resolve o paciente; a
--     policy `org_isolation_patient_portal_sessions` aplica o filtro padrão.

CREATE TABLE patient_portal_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  magic_token_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'portal_access',
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  ip INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índice parcial: o token só pode ser usado enquanto não foi revogado. Hashes
-- revogados não devem ocupar o índice porque ninguém vai olhar pra eles
-- (revogação é síncrona, não concorrente).
CREATE INDEX idx_portal_sessions_token_hash
  ON patient_portal_sessions (magic_token_hash)
  WHERE revoked_at IS NULL;

-- Índice de auditoria por paciente — usado pelo painel para "última sessão".
CREATE INDEX idx_portal_sessions_patient
  ON patient_portal_sessions (patient_id, created_at DESC);

ALTER TABLE patient_portal_sessions ENABLE ROW LEVEL SECURITY;

-- Policy padrão (mutações autenticadas via /portal/mutate).
DROP POLICY IF EXISTS org_isolation_patient_portal_sessions ON patient_portal_sessions;

CREATE POLICY org_isolation_patient_portal_sessions ON patient_portal_sessions
  FOR ALL
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

-- Policy de INSERT anônimo: usado por /portal/:slug/magic-link para gravar a
-- sessão. O `WITH CHECK` exige que (a) o paciente exista e (b) o organization_id
-- do INSERT bata com o do paciente — sem isso, qualquer um poderia criar sessão
-- para qualquer paciente da clínica. O SELECT/DELETE continuam fechados: sem
-- contexto de org, a leitura não vaza nada.
DROP POLICY IF EXISTS anon_insert_patient_portal_sessions ON patient_portal_sessions;

CREATE POLICY anon_insert_patient_portal_sessions ON patient_portal_sessions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM patients p
      WHERE p.id = patient_id
        AND p.organization_id = organization_id
    )
  );

COMMENT ON TABLE patient_portal_sessions IS
  'Sessões de magic-link do Patient Portal Web. Token em claro nunca é persistido.';
COMMENT ON POLICY org_isolation_patient_portal_sessions ON patient_portal_sessions IS
  'Policy padrão: mutações autenticadas (POST /portal/mutate) abrem contexto da org.';
COMMENT ON POLICY anon_insert_patient_portal_sessions ON patient_portal_sessions IS
  'INSERT anônimo: grava magic-link na rota pública. Impede cross-tenant (a org da sessão tem que bater com a do paciente).';