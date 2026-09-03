-- Rollback: 0220_patient_embeddings.down.sql
--
-- Drop da tabela `patient_embeddings` (incluindo índices, RLS, trigger).
-- ATENÇÃO: destrutivo — apaga TODOS os embeddings de pacientes. Antes de
-- aplicar em produção:
--   1. Confirmar que nenhum job de backfill está rodando
--      (SELECT * FROM pg_stat_activity WHERE query LIKE '%patient_embeddings%')
--   2. Snapshot opcional via pg_dump -t patient_embeddings

DROP TRIGGER IF EXISTS patient_embeddings_updated_at ON patient_embeddings;
DROP POLICY IF EXISTS org_isolation_patient_embeddings ON patient_embeddings;

DROP INDEX IF EXISTS idx_patient_embeddings_embedding;
DROP INDEX IF EXISTS idx_patient_embeddings_org_patient;

DROP TABLE IF EXISTS patient_embeddings;