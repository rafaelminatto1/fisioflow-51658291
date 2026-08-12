-- Reverte 0175.
--
-- ATENCAO 1: reverter devolve `document_signatures` ao estado default-deny
-- (RLS ligado, zero policies). Enquanto o Worker conectar como `neondb_owner`,
-- que tem BYPASSRLS, isso e invisivel. Depois do cutover de role, reverter
-- apaga as assinaturas eletronicas da tela — inclusive a verificacao de
-- autenticidade por hash.
--
-- ATENCAO 2: o DROP COLUMN abaixo e destrutivo e IRREVERSIVEL. Ele apaga o
-- vinculo de tenant das assinaturas; reaplicar a 0175 depois so consegue
-- recuperar a org das linhas cujo `document_type` = 'session' ainda casem com
-- uma sessao existente. Se a tabela tiver dados, prefira apenas dropar a
-- policy e deixar a coluna.

DROP POLICY IF EXISTS org_isolation_document_signatures ON public.document_signatures;

DROP INDEX IF EXISTS public.idx_document_signatures_org;

ALTER TABLE public.document_signatures
  ALTER COLUMN organization_id DROP NOT NULL;

ALTER TABLE public.document_signatures
  ALTER COLUMN organization_id DROP DEFAULT;

ALTER TABLE public.document_signatures
  DROP COLUMN IF EXISTS organization_id;

-- Volta `asset_annotations` ao default-deny original. Nao ha policy para
-- recriar: ela nunca teve nenhuma.
ALTER TABLE public.asset_annotations ENABLE ROW LEVEL SECURITY;
