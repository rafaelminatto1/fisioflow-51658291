-- Reverte 0177.
--
-- ATENCAO: so e seguro com a tabela sem linhas pendentes. Restaurar os NOT NULL
-- falha se existir qualquer assinatura aguardando o paciente (signed_at NULL),
-- que e justamente o estado que a 0177 criou. Nesse caso, decida antes o que
-- fazer com essas linhas — o reverso NAO as descarta em silencio.
--
-- Reverter tambem devolve o DEFAULT now() a signed_at, e com ele o bug que a
-- 0177 corrige: toda linha nova volta a nascer assinada e GET /sign/:token
-- volta a responder 409 sempre.

ALTER TABLE public.document_signatures
  DROP CONSTRAINT IF EXISTS document_signatures_assinada_tem_hash;

ALTER TABLE public.document_signatures
  ALTER COLUMN signed_at SET NOT NULL,
  ALTER COLUMN signed_at SET DEFAULT now(),
  ALTER COLUMN signature_image SET NOT NULL,
  ALTER COLUMN signature_hash SET NOT NULL;
