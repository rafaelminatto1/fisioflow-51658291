-- 0177_assinatura_estado_pendente.sql
--
-- Permite que uma assinatura exista no estado PENDENTE. Sem isso o fluxo de
-- assinatura por link (0176 + POST /:id/send-for-signature) nao pode funcionar,
-- e a 0176 estaria protegendo um caminho incapaz de executar.
--
-- ---------------------------------------------------------------------------
-- O PROBLEMA
-- ---------------------------------------------------------------------------
--
-- Em producao a tabela nasceu modelando so o caso "assinatura presencial ja
-- concluida":
--
--   signed_at        NOT NULL DEFAULT now()
--   signature_image  NOT NULL   (sem default)
--   signature_hash   NOT NULL   (sem default)
--
-- Consequencia direta, verificada no schema de producao: toda linha nasce com
-- `signed_at` preenchido. E `GET /sign/:token` faz
--
--   if (row.signed_at) return 409 "Documento ja foi assinado"
--
-- entao o link do paciente responde 409 SEMPRE — nao existe valor de
-- `signed_at` que represente "aguardando assinatura". As duas colunas de
-- assinatura serem NOT NULL fecham a outra ponta: nem inserindo a mao da para
-- criar a linha pendente, porque nao ha imagem nem hash antes de o paciente
-- assinar.
--
-- ---------------------------------------------------------------------------
-- A MUDANCA
-- ---------------------------------------------------------------------------
--
-- NULL passa a ser o estado "pendente" das tres colunas. O caminho presencial
-- (POST /) nao muda de comportamento: ele passa a preencher `signed_at`
-- explicitamente em vez de depender do DEFAULT, o que e o que ja pretendia
-- fazer.
--
-- A tabela esta VAZIA em producao (0 linhas), entao nao ha backfill: nenhuma
-- linha existente perde informacao e nenhuma passa a violar a CHECK.

ALTER TABLE public.document_signatures
  ALTER COLUMN signed_at DROP DEFAULT,
  ALTER COLUMN signed_at DROP NOT NULL,
  ALTER COLUMN signature_image DROP NOT NULL,
  ALTER COLUMN signature_hash DROP NOT NULL;

-- Afrouxar tres NOT NULL sem nada no lugar deixaria passar o estado sem
-- sentido "assinado, mas sem comprovante" — que e exatamente o bug que o
-- confirm podia produzir antes de checar rowCount. A CHECK amarra o par: quem
-- tem data de assinatura tem hash. `signature_image` fica de fora de proposito
-- porque a tela publica de consentimento (src/pages/public/DocumentSigning.tsx)
-- e por caixa de selecao, sem desenho — o comprovante ali e o hash, nao a
-- imagem.
ALTER TABLE public.document_signatures
  ADD CONSTRAINT document_signatures_assinada_tem_hash
  CHECK (signed_at IS NULL OR signature_hash IS NOT NULL);

COMMENT ON COLUMN public.document_signatures.signed_at IS
  'NULL = aguardando assinatura do paciente (link enviado, ainda nao confirmado). Preenchido = assinado. Ver 0177.';
