-- Rollback: 0221_document_signatures.down.sql
--
-- ATENÇÃO: destrutivo. Apaga TODAS as assinaturas digitais criadas após
-- a aplicação da migration 0221. Antes de aplicar em produção:
--   1. Confirmar que nenhum agent está ativo
--      (SELECT * FROM pg_stat_activity WHERE query ILIKE '%document_signatures%')
--   2. Snapshot opcional via pg_dump -t document_signatures
--
-- Restaura a tabela legada (`document_signatures` R8.1) sob o nome
-- original, se ela existia antes do rename. Sem o snapshot da legacy,
-- os dados do R8.1 (consentimento eletrônico) ficam perdidos — a
-- migration 0221 é SEMPRE aplicada em conjunto com a substituição do
-- código R8.2, então o cenário de rollback é teórico.

BEGIN;

DROP POLICY IF EXISTS org_isolation_document_signatures ON document_signatures;

DROP INDEX IF EXISTS idx_doc_sig_org_doc;
DROP INDEX IF EXISTS idx_doc_sig_org_signer;

DROP TABLE IF EXISTS document_signatures;

-- Restaura a tabela legada, se ainda existir (a 0221 a renomeou).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name   = 'document_signatures_legacy'
  )
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name   = 'document_signatures'
  ) THEN
    ALTER TABLE public.document_signatures_legacy
      RENAME TO document_signatures;
  END IF;
END$$;

COMMIT;
