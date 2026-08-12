-- 0175_rls_fecha_polimorficas.sql
--
-- Fecha as 2 ultimas tabelas com RLS ligado e ZERO policies — o estado
-- default-deny que a 0174 deixou documentado por falta de evidencia. Com o
-- catalogo e o codigo na mao, as duas tem resposta, e sao respostas
-- diferentes: uma ganha coluna de tenant, a outra perde o RLS.
--
-- Investigado E aplicado na branch Neon isolada br-quiet-mouse-ac42hlws
-- (copia de producao). Producao nao foi tocada.
--
-- VALIDACAO NA BRANCH, com a role `rls_probe` (sem BYPASSRLS):
--   * INSERT sem passar organization_id, com app.org_id setado
--     -> coluna preenchida pelo DEFAULT, 1 linha visivel;
--   * mesma linha com app.org_id vazio -> 0 linhas;
--   * `asset_annotations` volta a ser legivel sem bypass;
--   * varredura final: tabelas com RLS ligado e ZERO policies = 0.
--   (a linha de teste foi inserida e revertida na mesma transacao)
--
-- ---------------------------------------------------------------------------
-- 1. document_signatures — FK polimorfica resolvida por coluna propria
-- ---------------------------------------------------------------------------
--
-- O QUE O CATALOGO DIZ: a tabela esta VAZIA (0 linhas). Entao
-- `SELECT document_type, count(*) GROUP BY 1` volta vazio: nao existe dado
-- historico para descobrir quais tipos o polimorfismo assumiu. A resposta
-- teve que vir do codigo.
--
-- O QUE O CODIGO DIZ: existe UM unico produtor de linhas em todo o repo —
-- src/pages/ProntuarioEletronico.tsx, que posta
-- `document_type: "session"` com `document_id: session.id`. O tipo e text no
-- banco e string no TypeScript (src/hooks/useDigitalSignature.ts), sem enum e
-- sem validacao no INSERT de apps/api/src/routes/documentSignatures.ts, entao
-- o polimorfismo e teorico: hoje ha exatamente um alvo, `sessions`.
--
-- POR QUE NAO A OPCAO (a), policy com CASE/OR sobre document_type:
--   * custo: uma policy `CASE document_type WHEN 'session' THEN EXISTS(...)
--     WHEN 'atestado' THEN EXISTS(...) ...` roda uma subquery correlacionada
--     POR LINHA e POR RAMO avaliado. O planner nao consegue transformar isso
--     em join nem usar indice da tabela alvo de forma estavel, porque o alvo
--     so e conhecido em tempo de execucao. Numa listagem por documento isso e
--     irrelevante; num scan da tabela cresce linear com N * ramos.
--   * fragilidade: e uma policy que precisa ser editada toda vez que alguem
--     inventar um `document_type` novo no frontend — e como nao ha enum nem
--     CHECK, nada avisa. Um tipo nao previsto cai no ELSE e some da tela
--     (ou, se o ELSE for permissivo, vaza entre clinicas).
--
-- ESCOLHA: opcao (b), coluna `organization_id` propria. A policy vira
-- comparacao direta de coluna, sem subquery nenhuma — custo zero de plano — e
-- para de depender de adivinhar o alvo. Esta tabela guarda `signer_name`,
-- `signature_image`, `ip_address` e `signing_token`: material de assinatura
-- eletronica e dado pessoal. Merece a coluna.

ALTER TABLE public.document_signatures
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- DEFAULT a partir do GUC do Worker. Motivo: o INSERT em
-- apps/api/src/routes/documentSignatures.ts nao envia organization_id, e a
-- rota e `requireAuth` — que envolve o handler em `runWithOrg` (ver
-- apps/api/src/lib/auth.ts), garantindo `app.org_id` setado na transacao.
-- Assim a coluna se preenche sozinha sem tocar no codigo da rota.
-- NULLIF porque `current_setting(..., true)` devolve '' quando nao setado, e
-- ''::uuid explode; NULL nao explode e e barrado pelo NOT NULL abaixo.
ALTER TABLE public.document_signatures
  ALTER COLUMN organization_id
  SET DEFAULT NULLIF(current_setting('app.org_id', true), '')::uuid;

-- Backfill por tipo. Hoje e no-op (0 linhas), mas fica escrito para o caso de
-- a migration rodar depois de a tabela receber dados — e para documentar qual
-- e o alvo de cada tipo conhecido.
UPDATE public.document_signatures ds
   SET organization_id = s.organization_id
  FROM public.sessions s
 WHERE ds.organization_id IS NULL
   AND ds.document_type = 'session'
   AND s.id::text = ds.document_id;

-- Rede de seguranca: qualquer linha de tipo desconhecido que ainda esteja sem
-- org vai para a unica organizacao existente, se e somente se houver
-- exatamente uma. Com mais de uma organizacao isto nao faz nada — e ai o
-- SET NOT NULL abaixo falha de proposito, obrigando quem rodar a decidir em
-- vez de deixar linhas orfas invisiveis.
UPDATE public.document_signatures
   SET organization_id = (SELECT id FROM public.organizations LIMIT 1)
 WHERE organization_id IS NULL
   AND (SELECT count(*) FROM public.organizations) = 1;

-- NOT NULL e seguro: 0 linhas hoje, e o DEFAULT cobre o unico caminho de
-- escrita autenticado. Se algum caminho SEM contexto de org tentar inserir,
-- agora falha alto em vez de gravar assinatura sem dono.
ALTER TABLE public.document_signatures
  ALTER COLUMN organization_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_document_signatures_org
  ON public.document_signatures (organization_id);

-- Policy sem subquery: comparacao de coluna contra o GUC. Nada de EXISTS,
-- nada de CASE, nada que dependa de document_type.
CREATE POLICY org_isolation_document_signatures ON public.document_signatures FOR ALL TO public
  USING      (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

-- ---------------------------------------------------------------------------
-- 2. asset_annotations — orfa; desligar RLS em vez de inventar alvo
-- ---------------------------------------------------------------------------
--
-- A 0174 suspeitou que `asset_id` apontasse para `media_gallery` sob outro
-- nome. Nao da para confirmar nem negar pelos dados, e a razao e simples:
--
--   asset_annotations : 0 linhas
--   media_gallery     : 0 linhas
--
-- Zero contra zero nao prova ligacao. O que decide e o codigo: `rg
-- "asset_annotations"` em apps/api/src, src e apps/web nao retorna NADA.
-- Nenhuma rota, nenhum hook, nenhum componente le ou escreve nessa tabela. As
-- unicas ocorrencias no repo sao DDL e inventario:
--   * scripts/migration/20260319_next_worker_schema_batch.sql — onde nasceu,
--     num lote de tabelas criadas para um "next worker schema" de marco/2026;
--   * packages/db/baselines/2026-08-11/schema.sql — o baseline;
--   * new-project-kickoff/migration/source-table-disposition-ledger.csv, que
--     ja a classifica como `discard_no_export_no_backup`.
--
-- Ou seja: tabela de recurso que nunca foi ligado, sem dados e sem consumidor.
-- Escrever uma policy contra `media_gallery` seria inventar uma FK que
-- ninguem exercita — e, se o palpite estivesse errado, o dia em que o recurso
-- voltasse a existir traria uma policy silenciosamente errada junto.
--
-- Desligar RLS aqui nao expoe nada (a tabela esta vazia e nao ha leitor), e
-- tira do caminho do cutover uma tabela default-deny. Se o recurso voltar, a
-- decisao certa e criar `organization_id` na tabela — nao adivinhar o alvo de
-- `asset_id`.
ALTER TABLE public.asset_annotations DISABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- O QUE ESTA MIGRATION NAO RESOLVE
-- ---------------------------------------------------------------------------
--
-- 1. As rotas PUBLICAS de assinatura vao cegar no cutover. Em
--    apps/api/src/routes/documentSignatures.ts, tres handlers rodam SEM
--    `requireAuth` e portanto SEM `app.org_id` setado:
--      GET  /verify
--      GET  /sign/:token
--      POST /sign/:token/confirm
--    Com a policy acima, `current_setting('app.org_id', true)` e '' nesses
--    handlers e nenhuma linha casa: o link de assinatura enviado ao paciente
--    por WhatsApp passa a devolver 404, e o confirm vira UPDATE de 0 linhas.
--    Isto NAO e regressao introduzida aqui — e a mesma cegueira que qualquer
--    policy nesta tabela causaria, incluindo a opcao (a) com CASE. A correcao
--    e de aplicacao, nao de migration: o caminho publico precisa resolver a
--    org pelo proprio token (SELECT organization_id ... WHERE signing_token=$1
--    num contexto privilegiado) e so entao abrir a transacao com
--    `createPoolForOrg`. Fica registrado como pre-requisito do cutover, nao
--    como coisa a fazer numa migration de RLS.
--
-- 2. `document_type` continua sem enum e sem CHECK. Depois desta migration o
--    isolamento nao depende mais dele, entao isso deixou de ser problema de
--    seguranca — mas continua sendo integridade fraca: nada impede o frontend
--    de gravar um tipo que nenhum leitor entende.
--
-- 3. `asset_annotations` fica no banco, vazia e sem RLS. A remocao de fato
--    (DROP TABLE) e decisao de dominio, ja encaminhada no ledger de kickoff, e
--    nao cabe numa migration cujo escopo e nao apagar a tela no cutover.
--
-- Com esta migration, o conjunto "RLS ligado e ZERO policies" fica VAZIO.
