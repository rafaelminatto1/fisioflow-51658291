-- 0173_rls_policies_derivadas.sql
--
-- Policies para as tabelas que nao tem `organization_id` proprio e por isso
-- ficaram de fora da 0172. Testado na branch Neon isolada
-- br-quiet-mouse-ac42hlws com role sem BYPASSRLS antes de virar arquivo.
--
-- Contexto: `ENABLE ROW LEVEL SECURITY` sem nenhuma policy e default-deny — a
-- doc do Neon descreve o estado como "acesso bloqueado, ninguem ve nada". Eram
-- 24 tabelas assim depois da 0172. Esta migration resolve 15; as 9 restantes
-- estao documentadas no fim com o motivo.
--
-- Nada disto muda comportamento hoje: o Worker conecta como `neondb_owner`,
-- que tem BYPASSRLS. Ver docs/rls-cutover-diagnostico.md.
--
-- NOTA DE PERFORMANCE: todas as subqueries abaixo casam pela CHAVE PRIMARIA da
-- tabela referenciada (`WHERE b.id = ...`), que ja e indexada. Nao ha
-- necessidade de indice adicional. Se alguma vier a filtrar por coluna nao
-- indexada no futuro, ai sim vale medir.

-- ---------------------------------------------------------------------------
-- GRUPO A — derivadas por FK declarada para tabela que tem organization_id
-- ---------------------------------------------------------------------------

CREATE POLICY org_isolation_board_columns ON public.board_columns FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.boards b
                       WHERE b.id = board_columns.board_id
                         AND b.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.boards b
                       WHERE b.id = board_columns.board_id
                         AND b.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_crm_campanha_envios ON public.crm_campanha_envios FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.crm_campanhas k
                       WHERE k.id = crm_campanha_envios.campanha_id
                         AND k.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.crm_campanhas k
                       WHERE k.id = crm_campanha_envios.campanha_id
                         AND k.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_evaluation_form_fields ON public.evaluation_form_fields FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.evaluation_forms f
                       WHERE f.id = evaluation_form_fields.form_id
                         AND f.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.evaluation_forms f
                       WHERE f.id = evaluation_form_fields.form_id
                         AND f.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_google_sync_logs ON public.google_sync_logs FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.google_integrations g
                       WHERE g.id = google_sync_logs.integration_id
                         AND g.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.google_integrations g
                       WHERE g.id = google_sync_logs.integration_id
                         AND g.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_package_session_log ON public.package_session_log FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patient_packages p
                       WHERE p.id = package_session_log.patient_package_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patient_packages p
                       WHERE p.id = package_session_log.patient_package_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

-- ---------------------------------------------------------------------------
-- GRUPO B — derivadas por `patient_id` -> patients.organization_id
-- ---------------------------------------------------------------------------
-- Estas nao tinham FK declarada, so a coluna. O caminho foi confirmado no
-- catalogo antes de escrever, nao presumido pelo nome.

CREATE POLICY org_isolation_exercise_plans ON public.exercise_plans FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = exercise_plans.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = exercise_plans.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_exercise_sessions ON public.exercise_sessions FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = exercise_sessions.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = exercise_sessions.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_gamification_notifications ON public.gamification_notifications FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = gamification_notifications.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = gamification_notifications.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_patient_challenges ON public.patient_challenges FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = patient_challenges.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = patient_challenges.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_treatment_cycles ON public.treatment_cycles FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = treatment_cycles.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.patients p
                       WHERE p.id = treatment_cycles.patient_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

-- ---------------------------------------------------------------------------
-- GRUPO C — dois saltos
-- ---------------------------------------------------------------------------
-- exercise_plan_items tem FK para `exercises`, mas exercises e catalogo global
-- (399 de 399 linhas com organization_id NULL), entao aquele caminho nao
-- discrimina nada. O caminho util e via `plan_id`.

CREATE POLICY org_isolation_exercise_plan_items ON public.exercise_plan_items FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.exercise_plans ep
                        JOIN public.patients p ON p.id = ep.patient_id
                       WHERE ep.id = exercise_plan_items.plan_id
                         AND p.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.exercise_plans ep
                        JOIN public.patients p ON p.id = ep.patient_id
                       WHERE ep.id = exercise_plan_items.plan_id
                         AND p.organization_id::text = current_setting('app.org_id', true)));

-- ---------------------------------------------------------------------------
-- GRUPO D — tabelas por usuario, resolvidas via organization_members
-- ---------------------------------------------------------------------------
-- Estas guardam dado por `user_id`, nao por organizacao. A tentacao seria usar
-- `current_setting('request.jwt.claim.sub')` — mas esse GUC e setado pela Data
-- API, e o Worker seta apenas `app.org_id` (ver apps/api/src/lib/db.ts). Uma
-- policy dependendo dele deixaria estas tabelas cegas no cutover, que e
-- exatamente o bug que esta serie de migrations existe para corrigir.
--
-- O caminho correto e `organization_members`, que liga user_id a
-- organization_id (NOT NULL).

CREATE POLICY org_isolation_fcm_tokens ON public.fcm_tokens FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = fcm_tokens.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = fcm_tokens.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_push_tokens ON public.push_tokens FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = push_tokens.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = push_tokens.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_timer_drafts ON public.timer_drafts FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = timer_drafts.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = timer_drafts.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)));

CREATE POLICY org_isolation_user_inventory ON public.user_inventory FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = user_inventory.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.organization_members m
                       WHERE m.user_id = user_inventory.user_id
                         AND m.organization_id::text = current_setting('app.org_id', true)));

-- ---------------------------------------------------------------------------
-- NAO RESOLVIDO — 9 tabelas, e o motivo de cada grupo
-- ---------------------------------------------------------------------------
-- Continuam com RLS ligado e sem policy, ou seja, default-deny apos o cutover.
-- Nao inventei caminho para nenhuma: o catalogo nao oferece um.
--
-- Sem coluna de ligacao alguma (nem patient_id, nem user_id, nem FK):
--   asset_annotations, document_signatures, evolution_versions, prestadores
--
--   `evolution_versions` e a mais surpreendente e a mais urgente das quatro:
--   guarda versao de evolucao clinica e nao tem nenhuma coluna que a ligue a
--   paciente, sessao ou organizacao. Ou existe uma ligacao implicita no codigo
--   da aplicacao, ou a tabela nao esta modelada. Precisa de olhar humano antes
--   de qualquer policy.
--
-- Catalogo global de gamificacao — avaliar se RLS deveria mesmo estar ligado,
-- em vez de escrever policy:
--   clinical_benchmarks, gamification_settings, quest_definitions,
--   shop_items, weekly_challenges
--
--   Se sao mesmo compartilhadas entre clinicas, o correto e
--   `DISABLE ROW LEVEL SECURITY` e documentar a excecao — nao deixar RLS
--   ligado sem policy, que hoje parece protecao e amanha e apagao.
