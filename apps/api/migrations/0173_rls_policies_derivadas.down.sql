-- Reverte 0173.
--
-- ATENCAO: reverter devolve estas 15 tabelas ao estado default-deny (RLS
-- ligado, zero policies). Enquanto o Worker conectar como `neondb_owner`, que
-- tem BYPASSRLS, isso e invisivel. Depois do cutover de role, reverter apaga
-- planos de exercicio, ciclos de tratamento e colunas de board da tela.

DROP POLICY IF EXISTS org_isolation_board_columns               ON public.board_columns;
DROP POLICY IF EXISTS org_isolation_crm_campanha_envios         ON public.crm_campanha_envios;
DROP POLICY IF EXISTS org_isolation_evaluation_form_fields      ON public.evaluation_form_fields;
DROP POLICY IF EXISTS org_isolation_google_sync_logs            ON public.google_sync_logs;
DROP POLICY IF EXISTS org_isolation_package_session_log         ON public.package_session_log;
DROP POLICY IF EXISTS org_isolation_exercise_plans              ON public.exercise_plans;
DROP POLICY IF EXISTS org_isolation_exercise_sessions           ON public.exercise_sessions;
DROP POLICY IF EXISTS org_isolation_gamification_notifications  ON public.gamification_notifications;
DROP POLICY IF EXISTS org_isolation_patient_challenges          ON public.patient_challenges;
DROP POLICY IF EXISTS org_isolation_treatment_cycles            ON public.treatment_cycles;
DROP POLICY IF EXISTS org_isolation_exercise_plan_items         ON public.exercise_plan_items;
DROP POLICY IF EXISTS org_isolation_fcm_tokens                  ON public.fcm_tokens;
DROP POLICY IF EXISTS org_isolation_push_tokens                 ON public.push_tokens;
DROP POLICY IF EXISTS org_isolation_timer_drafts                ON public.timer_drafts;
DROP POLICY IF EXISTS org_isolation_user_inventory              ON public.user_inventory;
