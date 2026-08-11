-- 0172_rls_reescopo_policies.sql
--
-- Faz o RLS valer para o caminho do Worker, e nao so para o da Data API.
-- Testado na branch Neon isolada br-quiet-mouse-ac42hlws com uma role sem
-- BYPASSRLS antes de virar este arquivo.
--
-- POR QUE ISTO EXISTE
--
-- A documentacao do Neon trata RLS como recurso da Data API: a role
-- `authenticated` e aquela para a qual a Data API troca ao receber um JWT
-- valido, e o padrao recomendado e `TO authenticated USING (auth.user_id() = ...)`.
--
-- Este projeto tem DOIS caminhos de acesso — Data API e Worker via Hyperdrive —
-- e as 110 policies foram escritas escopadas `TO authenticated` mas usando
-- `current_setting('app.org_id')`, que e o mecanismo do Worker. Auditoria:
--
--   escopadas TO authenticated ....... 110
--   usando current_setting(app.org_id)  110
--   usando auth.user_id() ..............  0
--
-- Ou seja: nao protegiam o Worker (que conecta como dono e bypassa) e
-- bloqueavam a Data API (que nunca seta esse GUC). Nao serviam a nenhum dos
-- dois. Nunca foram exercitadas: `src/lib/api/neon-data-api.ts` so e
-- referenciado pelo barrel `src/lib/api/index.ts`, sem consumidor real.
--
-- MEDICAO ANTES E DEPOIS, com role sem bypass e app.org_id setado:
--
--   appointments   0 -> 14.604
--   notes          0 -> 13
--   patients       1.022 (ja funcionava; policy dela era TO public)
--
--   tabelas que retornariam zero indevidamente: 123 -> 0
--
-- Como no cutover a role deixara de ser dona, `TO public` e o escopo correto:
-- vale para qualquer role, incluindo `authenticated` (Data API) e a role de
-- runtime que o Worker vier a usar.

-- ---------------------------------------------------------------------------
-- PARTE 1 — reescopar de `TO authenticated` para `TO public`
-- ---------------------------------------------------------------------------
-- ALTER POLICY sem USING/WITH CHECK preserva as expressoes; so a clausula TO
-- muda. Varredura de catalogo em vez de lista fixa, para nao desatualizar entre
-- escrever e aplicar.

DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND roles::text = '{authenticated}'
    ORDER BY tablename, policyname
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO public', r.policyname, r.tablename);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'policies reescopadas de authenticated para public: %', n;
END $$;

-- ---------------------------------------------------------------------------
-- PARTE 2 — policy para tabelas com RLS ligado e nenhuma policy
-- ---------------------------------------------------------------------------
-- `ENABLE ROW LEVEL SECURITY` sem policy nenhuma e default-deny: a propria doc
-- do Neon documenta esse estado como "acesso bloqueado, ninguem ve nada". Eram
-- 28 tabelas nessa situacao; 4 delas tem `organization_id` e recebem aqui a
-- policy padrao do projeto.

DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace nsp ON nsp.oid = c.relnamespace
    WHERE nsp.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
      AND NOT EXISTS (SELECT 1 FROM pg_policies p
                       WHERE p.schemaname = 'public' AND p.tablename = c.relname)
      AND EXISTS (SELECT 1 FROM pg_attribute a
                   WHERE a.attrelid = c.oid AND a.attname = 'organization_id'
                     AND a.attnum > 0 AND NOT a.attisdropped)
    ORDER BY c.relname
  LOOP
    EXECUTE format(
      'CREATE POLICY org_isolation_%s ON public.%I FOR ALL TO public '
      'USING (organization_id::text = current_setting(''app.org_id'', true)) '
      'WITH CHECK (organization_id::text = current_setting(''app.org_id'', true))',
      r.relname, r.relname);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'policies criadas para tabelas sem policy: %', n;
END $$;

-- ---------------------------------------------------------------------------
-- NAO RESOLVIDO — 24 tabelas sem `organization_id`, exigem desenho por tabela
-- ---------------------------------------------------------------------------
-- Continuam com RLS ligado e sem policy, ou seja, default-deny. Hoje isso e
-- inofensivo porque o Worker bypassa; deixa de ser no cutover. Cada uma precisa
-- de policy por subquery pelo caminho de FK, e o caminho varia:
--
--   derivadas de paciente/sessao:
--     evolution_versions, treatment_cycles, package_session_log,
--     patient_challenges, exercise_sessions, document_signatures
--   derivadas de plano/exercicio:
--     exercise_plans, exercise_plan_items
--   derivadas de board/formulario:
--     board_columns, evaluation_form_fields, asset_annotations
--   por usuario, nao por organizacao:
--     fcm_tokens, push_tokens, timer_drafts, user_inventory,
--     gamification_notifications, notification_preferences
--   catalogo global provavel (avaliar se RLS deve mesmo ficar ligado):
--     clinical_benchmarks, quest_definitions, shop_items, weekly_challenges,
--     gamification_settings
--   outras: crm_campanha_envios, google_sync_logs, prestadores
--
-- Recomendacao: resolver junto do cutover, com a mesma sonda que produziu a
-- medicao acima — criar role sem BYPASSRLS, setar app.org_id, e conferir que
-- nenhuma tabela com dados retorna zero.
