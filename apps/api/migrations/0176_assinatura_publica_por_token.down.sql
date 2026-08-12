-- Reverte 0176.
--
-- ATENCAO: enquanto o Worker conectar como `neondb_owner` (BYPASSRLS), remover
-- estas funcoes e invisivel — o caminho publico continua lendo a tabela
-- direto. DEPOIS do cutover de role, reverter esta migration quebra a
-- assinatura eletronica do paciente: o link do WhatsApp volta a 404 e o
-- confirm volta a ser UPDATE de zero linhas.
--
-- Antes de reverter, confira que apps/api/src/routes/documentSignatures.ts nao
-- chama mais `signing_token_organization` nem
-- `document_signature_hash_organization` — o codigo trata a falha como token
-- invalido, entao a quebra apareceria como "link invalido" e nao como erro.

DROP FUNCTION IF EXISTS public.document_signature_hash_organization(text, text);

DROP FUNCTION IF EXISTS public.signing_token_organization(text);

-- O indice unico e independente das funcoes e nao atrapalha nada, mas some
-- junto para a reversao ser completa.
DROP INDEX IF EXISTS public.idx_document_signatures_signing_token;
