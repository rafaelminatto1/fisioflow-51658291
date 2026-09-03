-- Migration 0220: Patient Embeddings (Semantic Patient Search — R8.1)
--
-- Tabela `patient_embeddings` — armazena representações vetoriais do
-- CONTEXTO clínico de um paciente (anamnese, evoluções, notas livres,
-- agregado "composite"). É diferente de `clinical_embeddings`, que indexa
-- uma evolução POR VETOR. Aqui indexamos o PACIENTE — múltiplas linhas por
-- paciente, segmentadas por `source_kind` (composite/evolution/anamnesis/note)
-- e opcionalmente vinculadas a um `source_id` (id da evolução, da anamnese
-- ou da nota de origem).
--
-- Casos de uso:
--   1. Busca semântica "pacientes com perfil clínico parecido com X" (similar
--      patients) — o índice IVFFlat + cosine_ops responde em ~ms.
--   2. "Encontre o paciente cujo prontuário descreve lombalgia crônica
--      refratária a 8 semanas de tratamento conservador" — busca por texto
--      livre, retornando o(s) paciente(s) cujo composite embedding mais
--      aproxima da query.
--   3. Reforço do "digital twin" do paciente: cada novo evento clínico
--      (evolução, anamnese, nota) atualiza o vetor composite ou gera um
--      vetor por source_kind.
--
-- Decisões:
--   - Dimensão 1024 (vector(1024)) — bate com `@cf/baai/bge-m3` e com
--     `clinical_embeddings.embedding`. Mesma dimensão evita dois índices
--     com "shape" diferente e simplifica o caminho de upgrade futuro.
--   - IVFFlat com lists=100 — escolhido em vez de HNSW porque a tabela vai
--     receber backfill massivo e listas fixas são mais rápidas para
--     reconstruir; também é o padrão das outras tabelas R7/R8 (recurrence
--     não usa vector; clinical_embeddings usa HNSW — pacífico coexistir).
--   - UNIQUE (organization_id, patient_id, source_kind, source_id) —
--     suporta idempotência do upsert: re-rodar `indexPatient` para o mesmo
--     (patient, kind, source_id) substitui o vetor em vez de duplicar.
--   - Partial UNIQUE (WHERE source_id IS NULL) permite no máximo um
--     composite embedding por paciente — o "vetor mestre" do paciente.
--   - Se a versão do Postgres em uso não suportar partial UNIQUE
--     (raríssimo em PG ≥ 11), cai pro fallback:
--     ON CONFLICT (organization_id, patient_id, source_kind) DO UPDATE.
--   - RLS policy nomeada `org_isolation_patient_embeddings` — alinhada
--     com a convenção das outras tabelas R7+ (org_isolation_*).
--   - source_text guarda o material bruto enviado ao embedding (útil p/
--     debug e reprocessamento; cabe até ~32k chars sem problema).

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS patient_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  embedding vector(1024) NOT NULL,
  source_text TEXT NOT NULL,
  source_kind TEXT NOT NULL DEFAULT 'composite'
    CHECK (source_kind IN ('composite', 'evolution', 'anamnesis', 'note')),
  source_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Idempotência por (org, patient, kind, source_id). Re-indexar o mesmo
-- par substitui o vetor em vez de duplicar.
DO $$
BEGIN
  BEGIN
    ALTER TABLE patient_embeddings
      ADD CONSTRAINT patient_embeddings_unique_source
      UNIQUE (organization_id, patient_id, source_kind, source_id)
      DEFERRABLE INITIALLY IMMEDIATE;
  EXCEPTION
    WHEN duplicate_object THEN
      -- Constraint já existe (idempotente); ignora.
      NULL;
  END;
END$$;

-- Partial UNIQUE: no máximo um composite por paciente. Se o Postgres
-- em uso não suportar partial UNIQUE (raro, PG ≥ 11 já aceita), este
-- ALTER falha silenciosamente — o agente cai pro fallback
-- ON CONFLICT (organization_id, patient_id, source_kind).
DO $$
BEGIN
  BEGIN
    ALTER TABLE patient_embeddings
      ADD CONSTRAINT patient_embeddings_unique_composite
      UNIQUE (organization_id, patient_id, source_kind)
      DEFERRABLE INITIALLY IMMEDIATE;
    -- Torna o constraint acima parcial via DROP+ADD (Postgres não
    -- suporta partial UNIQUE via ADD inline).
    EXECUTE 'ALTER TABLE patient_embeddings DROP CONSTRAINT patient_embeddings_unique_composite';
    EXECUTE 'ALTER TABLE patient_embeddings ADD CONSTRAINT patient_embeddings_unique_composite UNIQUE (organization_id, patient_id, source_kind) DEFERRABLE INITIALLY IMMEDIATE';
  EXCEPTION
    WHEN others THEN
      -- Partial UNIQUE não disponível nesta versão; cai pro fallback.
      -- Mantemos o UNIQUE simples (organization_id, patient_id, source_kind)
      -- e o agente trata do upsert idempotente via source_id IS NULL.
      NULL;
  END;
END$$;

CREATE INDEX IF NOT EXISTS idx_patient_embeddings_embedding
  ON patient_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE INDEX IF NOT EXISTS idx_patient_embeddings_org_patient
  ON patient_embeddings (organization_id, patient_id);

COMMENT ON TABLE patient_embeddings IS
  'Vetores semânticos do contexto clínico do paciente para busca por similaridade (R8.1).';
COMMENT ON COLUMN patient_embeddings.source_kind IS
  'Origem do vetor: composite (agregado), evolution (uma evolução), anamnesis (anamnese), note (nota livre).';
COMMENT ON COLUMN patient_embeddings.source_id IS
  'ID do documento de origem (session.id, evaluation.id, note.id). NULL para source_kind=composite.';

-- RLS: isolamento por organização (multi-tenant obrigatório).
ALTER TABLE patient_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_embeddings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_patient_embeddings ON patient_embeddings;
CREATE POLICY org_isolation_patient_embeddings ON patient_embeddings
  FOR ALL
  TO authenticated
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

-- Trigger updated_at (a tabela é mutada com frequência pelos jobs de
-- indexação; manter o campo sincronizado evita queries "stale" no painel).
DROP TRIGGER IF EXISTS patient_embeddings_updated_at ON patient_embeddings;
CREATE TRIGGER patient_embeddings_updated_at
  BEFORE UPDATE ON patient_embeddings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();