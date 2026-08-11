-- 0171_rls_force_e_policies_quebradas.sql
--
-- Duas correcoes independentes, ambas testadas na branch Neon isolada
-- br-quiet-mouse-ac42hlws antes de virarem este arquivo.
--
-- CONTEXTO OBRIGATORIO ANTES DE APLICAR
--
-- Hoje NADA disto muda comportamento em producao, e a razao importa: o
-- Hyperdrive de producao conecta como `neondb_owner`, que e dono das 343
-- tabelas e tem BYPASSRLS. BYPASSRLS ignora o sistema de row security inteiro,
-- FORCE inclusive. Ou seja, as 291 tabelas "com RLS" nao filtram nada para a
-- aplicacao.
--
-- Esta migration NAO conserta isso — conserta o que estara errado no dia em que
-- o cutover de role acontecer. Aplicar agora e barato e correto; aplicar depois,
-- junto do cutover, seria empilhar duas fontes de risco na mesma janela.
--
-- O cutover de role (trocar o usuario do Hyperdrive para app_runtime e remover
-- BYPASSRLS) exige antes conceder grants: `app_runtime` hoje so tem CRUD em 219
-- das 343 tabelas. Isso e trabalho proprio, nao entra aqui.

-- ---------------------------------------------------------------------------
-- PARTE 1 — FORCE ROW LEVEL SECURITY nas tabelas que tinham ENABLE sem FORCE
-- ---------------------------------------------------------------------------
-- Sem FORCE, o dono da tabela ignora as policies (esse e o default do Postgres:
-- NO FORCE). Como a aplicacao conecta justamente como dono, toda tabela com
-- ENABLE e sem FORCE tem RLS decorativo mesmo depois de removido o BYPASSRLS.
--
-- Eram 96 tabelas. Aplicado por varredura de catalogo em vez de lista fixa,
-- para nao desatualizar entre a escrita e a aplicacao.

DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace nsp ON nsp.oid = c.relnamespace
    WHERE nsp.nspname = 'public' AND c.relkind = 'r'
      AND c.relrowsecurity AND NOT c.relforcerowsecurity
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', r.relname);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'FORCE ROW LEVEL SECURITY aplicado em % tabelas', n;
END $$;

-- ---------------------------------------------------------------------------
-- PARTE 2 — policies que nao isolavam nada
-- ---------------------------------------------------------------------------
-- Tres policies usavam `current_setting('app.org_id', true) IS NOT NULL` como
-- condicao. Isso e sempre verdadeiro quando ha qualquer org no contexto — e
-- `apps/api/src/lib/db.ts` reseta o GUC para string vazia, nao NULL, entao a
-- condicao passa ate fora de contexto de organizacao. Efeito pratico: qualquer
-- organizacao le as linhas de todas as outras.

-- digital_twin_snapshots: gemeo digital do paciente, ou seja, dado clinico.
-- A tabela JA tinha uma coluna `org_id` utilizavel — a policy generica foi
-- escrita ignorando a coluna que existia.
ALTER POLICY org_isolation_digital_twin_snapshots ON public.digital_twin_snapshots
  USING      (org_id::text = current_setting('app.org_id', true))
  WITH CHECK (org_id::text = current_setting('app.org_id', true));

-- organizations e tenant-root: nao tem organization_id, o filtro correto e
-- sobre a propria chave. Sem WITH CHECK de proposito — criar organizacao nova
-- nunca satisfaria `id = app.org_id`, porque o id so existe apos o INSERT.
ALTER POLICY org_isolation_organizations ON public.organizations
  USING (id::text = current_setting('app.org_id', true));

-- user_vouchers: a policy correta por usuario existia, mas um `OR
-- current_setting(...) IS NOT NULL` no fim anulava tudo que vinha antes.
-- Preserva o acesso do proprio usuario e devolve o escopo de organizacao.
ALTER POLICY user_self_user_vouchers ON public.user_vouchers
  USING (user_id = current_setting('request.jwt.claim.sub', true)
         OR organization_id::text = current_setting('app.org_id', true));

-- ---------------------------------------------------------------------------
-- NAO CORRIGIDO AQUI — exige decisao de modelagem, nao de sintaxe
-- ---------------------------------------------------------------------------
-- 18 policies `public_catalog_read_*` com USING (true), em exercises,
-- exercise_categories, pathologies, wiki_pages, session_templates e afins.
-- Sao leitura de catalogo compartilhado e provavelmente deliberadas — mas as
-- mesmas tabelas guardam linhas especificas de organizacao (exercise_protocols
-- tem 43 linhas com organization_id preenchido), entao hoje uma clinica le o
-- catalogo customizado das outras. Resolver exige decidir o modelo de
-- "catalogo global + customizacao por clinica", com coluna explicita tipo
-- `is_global`, e nao dá para deduzir da estrutura atual.
--
-- exercise_media_attachments: so tem exercise_id e media_id. Isolamento so por
-- join com exercises, que hoje e catalogo global (399 de 399 linhas com
-- organization_id NULL) — o join nao discriminaria nada.
--
-- rate_limits: tabela de infraestrutura, tem apenas `id`. Nao possui dimensao
-- de tenant; a policy de organizacao ali e ficcao. Decidir entre remover a
-- policy e desligar RLS (assumindo tabela de infra) ou modelar por chave.
