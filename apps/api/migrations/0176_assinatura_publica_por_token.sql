-- 0176_assinatura_publica_por_token.sql
--
-- Destrava o caminho PUBLICO de assinatura eletronica para o dia do cutover de
-- RLS. E o item 1 da secao "O QUE ESTA MIGRATION NAO RESOLVE" da 0175.
--
-- PRE-REQUISITO: 0175_rls_fecha_polimorficas.sql (cria
-- `document_signatures.organization_id`). O bloco DO abaixo aborta se faltar,
-- em vez de criar uma funcao que devolveria NULL para sempre — falha silenciosa
-- num caminho que ninguem testa manualmente e a pior saida possivel aqui.
--
-- Investigado E aplicado na branch Neon isolada br-quiet-mouse-ac42hlws
-- (copia de producao). Producao nao foi tocada.
--
-- ---------------------------------------------------------------------------
-- O PROBLEMA
-- ---------------------------------------------------------------------------
--
-- Tres handlers de apps/api/src/routes/documentSignatures.ts rodam SEM
-- `requireAuth`, por desenho: o paciente clica num link recebido por WhatsApp
-- sem estar logado.
--
--   GET  /verify              (documentId + signature_hash)
--   GET  /sign/:token
--   POST /sign/:token/confirm
--
-- Sem `requireAuth` nao ha `runWithOrg` (apps/api/src/lib/auth.ts), logo
-- `app.org_id` fica vazio. Com a policy da 0175 — ou com QUALQUER policy nesta
-- tabela — `organization_id::text = current_setting('app.org_id', true)` nunca
-- casa: o link vira 404 e o confirm vira UPDATE de zero linhas. O paciente nao
-- consegue assinar.
--
-- ---------------------------------------------------------------------------
-- POR QUE NAO AS OUTRAS SAIDAS
-- ---------------------------------------------------------------------------
--
-- (a) A rota resolve a org a partir do token e so entao seta `app.org_id`.
--     E o desenho certo do lado da aplicacao, mas sozinho e CIRCULAR: para
--     descobrir a org e preciso ler a linha, e ler a linha e exatamente o que
--     a policy bloqueia enquanto nao ha org. Precisa de um passo privilegiado
--     para quebrar o circulo — que e o que esta migration entrega. Ou seja,
--     (a) e (b) nao sao alternativas: (b) e a peca que falta para (a).
--
-- (c) Policy adicional permitindo SELECT quando `signing_token` casa com um GUC
--     (`current_setting('app.signing_token', true)`). Funciona, e foi a
--     candidata mais forte. Descartada por tres motivos:
--       * granularidade: policy vale para a LINHA inteira. Quem apresenta o
--         token passa a enxergar tambem `signature_image`, `ip_address` e
--         `user_agent` — a imagem da assinatura e o IP de quem assinou. O
--         caminho publico precisa de quatro campos; a policy entregaria
--         quinze. A funcao abaixo devolve so `organization_id`.
--       * superficie: cria um segundo mecanismo de destravamento no banco
--         (um GUC que abre linha) valido para TODA query da transacao, nao so
--         para a que pretendia usa-lo. Qualquer codigo que setasse esse GUC
--         por engano abriria a linha inteira.
--       * auditabilidade: uma policy nao aparece em `pg_proc`, nao tem
--         COMMENT, e nao da para revogar EXECUTE dela. A funcao tem dono,
--         comentario, e privilegio explicito.
--     Enumeracao NAO foi o motivo da recusa, em nenhuma das duas opcoes: o
--     token e 32 bytes de `crypto.getRandomValues` em hex (256 bits) e o hash
--     e SHA-256. Adivinhar qualquer um dos dois esta fora de alcance, e a
--     comparacao e igualdade exata — nao ha prefixo nem LIKE por onde subir.
--
-- ESCOLHA: (b), duas funcoes SECURITY DEFINER de superficie minima. Cada uma
-- recebe o segredo que o paciente ja tem em maos e devolve UM uuid. Nao
-- devolvem dado de assinatura, nao escrevem, nao aceitam filtro livre. Com o
-- uuid em maos, a rota abre `runWithOrg(orgId)` e TODO o resto do trabalho —
-- inclusive o UPDATE do confirm — volta a passar pela policy normal, com o
-- tenant certo. O privilegio fica confinado a uma unica linha de SQL por
-- request.
--
-- ---------------------------------------------------------------------------
-- VALIDACAO NA BRANCH, com a role `rls_probe` (sem BYPASSRLS)
-- ---------------------------------------------------------------------------
--   * sem `app.org_id`, SELECT direto na tabela -> 0 linhas (a cegueira que
--     esta migration existe para contornar);
--   * sem `app.org_id`, `signing_token_organization('<token valido>')`
--     -> devolve o uuid da org;
--   * token inexistente / token vazio / NULL -> NULL;
--   * com o uuid setado em `app.org_id`, SELECT e UPDATE na linha voltam a
--     funcionar normalmente;
--   * com o uuid de OUTRA org setado -> 0 linhas (o isolamento continua de pe;
--     a funcao nao e um portao para o resto da tabela).
--   (as linhas de teste foram inseridas e revertidas na mesma transacao)

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'document_signatures'
       AND column_name = 'organization_id'
  ) THEN
    RAISE EXCEPTION
      'pre-requisito ausente: aplique 0175_rls_fecha_polimorficas.sql antes desta migration';
  END IF;
END
$$;

-- Unicidade do token. A resolucao e "token -> org", entao dois tokens iguais
-- em orgs diferentes tornariam a resposta ambigua — e `LIMIT 1` escolheria uma
-- delas em silencio. Com 256 bits de entropia a colisao e teorica; o indice
-- transforma o teorico em impossivel, e de quebra troca o Seq Scan da busca
-- por token por um Index Scan. Parcial porque a esmagadora maioria das linhas
-- tem `signing_token` NULL (documento assinado presencialmente nunca recebe
-- token).
CREATE UNIQUE INDEX IF NOT EXISTS idx_document_signatures_signing_token
  ON public.document_signatures (signing_token)
  WHERE signing_token IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 1. Token de assinatura -> organizacao
-- ---------------------------------------------------------------------------
--
-- STABLE e nao VOLATILE: nao escreve nada.
-- `SET search_path` fixo: obrigatorio em SECURITY DEFINER, senao quem chama
-- pode plantar um `public` falso no search_path e sequestrar o corpo.
--
-- NAO filtra por expiracao nem por `signed_at` DE PROPOSITO. A rota distingue
-- 404 (token inexistente), 409 (ja assinado) e 410 (expirado), e o frontend
-- src/pages/public/DocumentSigning.tsx mostra tela diferente para cada um.
-- Se a funcao filtrasse, expirado e ja-assinado degradariam para 404 e o
-- paciente perderia a explicacao. A distincao continua sendo feita na rota,
-- lendo a linha ja sob o contexto de org correto.
CREATE OR REPLACE FUNCTION public.signing_token_organization(p_token text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT ds.organization_id
    FROM public.document_signatures ds
   WHERE p_token IS NOT NULL
     AND length(p_token) >= 32
     AND ds.signing_token = p_token
   LIMIT 1;
$$;

COMMENT ON FUNCTION public.signing_token_organization(text) IS
  'Caminho publico de assinatura: troca o signing_token (256 bits, enviado ao paciente por WhatsApp) pelo organization_id da linha, para que a rota sem requireAuth possa setar app.org_id e seguir sob RLS normal. Devolve NULL se o token nao existir. Nao expoe nenhum dado de assinatura. Ver 0176.';

-- ---------------------------------------------------------------------------
-- 2. Verificacao de autenticidade (documento + hash) -> organizacao
-- ---------------------------------------------------------------------------
--
-- Mesmo problema, outro segredo: `GET /verify` recebe documentId + hash e
-- responde se a assinatura confere. O hash e SHA-256 de
-- `document_id:signer_name:timestamp`, gerado no confirm; quem o apresenta ja
-- tem o comprovante em maos. Exigir os DOIS campos e o que ja fazia a query
-- original — a funcao nao afrouxa nada, so devolve a org.
CREATE OR REPLACE FUNCTION public.document_signature_hash_organization(
  p_document_id text,
  p_hash text
)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT ds.organization_id
    FROM public.document_signatures ds
   WHERE p_document_id IS NOT NULL
     AND p_hash IS NOT NULL
     AND length(p_hash) >= 32
     AND ds.document_id = p_document_id
     AND ds.signature_hash = p_hash
   LIMIT 1;
$$;

COMMENT ON FUNCTION public.document_signature_hash_organization(text, text) IS
  'Caminho publico de verificacao: troca (document_id, signature_hash) pelo organization_id, para que GET /verify possa setar app.org_id e reler a linha sob RLS normal. Devolve NULL se o par nao existir. Nao expoe nenhum dado de assinatura. Ver 0176.';

-- Privilegio explicito em vez de herdado. Postgres concede EXECUTE a PUBLIC
-- por default em toda funcao nova; o REVOKE + GRANT deixa isso escrito, para
-- que a intencao apareca em `\df+` e num diff de catalogo, em vez de ser um
-- default invisivel. PUBLIC porque a role de runtime do cutover ainda nao
-- existe — quando existir, trocar por GRANT nominal e o aperto natural.
REVOKE ALL ON FUNCTION public.signing_token_organization(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.document_signature_hash_organization(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.signing_token_organization(text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.document_signature_hash_organization(text, text) TO PUBLIC;

-- ---------------------------------------------------------------------------
-- O QUE ESTA MIGRATION NAO RESOLVE
-- ---------------------------------------------------------------------------
--
-- 1. As funcoes dependem de o dono (`neondb_owner`) enxergar a tabela. Hoje
--    ele enxerga por BYPASSRLS; depois do cutover continua enxergando, porque
--    o SECURITY DEFINER executa como o dono e nao como a role de runtime. Se
--    algum dia o dono das funcoes mudar para uma role sem bypass, elas param
--    de resolver e o caminho publico cega de novo. Fica registrado: o dono
--    destas duas funcoes e parte do contrato do cutover.
--
-- 2. Nao ha rate limit no caminho publico. Adivinhar 256 bits nao e ameaca,
--    mas as rotas de token seguem sem o limitador por IP que
--    `publicBooking` usa. Se um dia o token encolher, isso vira requisito.
--
-- 3. `signing_token` continua em texto claro na tabela. Guardar so o hash do
--    token (como se faz com senha) reduziria o estrago de um vazamento de
--    dump, mas muda o fluxo de geracao e o envio por WhatsApp — nao cabe numa
--    migration cujo escopo e nao quebrar a assinatura no cutover.
