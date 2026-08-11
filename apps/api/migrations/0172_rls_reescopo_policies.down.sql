-- Reverte 0172.
--
-- ATENCAO: reverter devolve o estado em que 123 tabelas retornam zero linhas
-- para qualquer role sem BYPASSRLS. Enquanto o Worker conectar como
-- `neondb_owner` isso e invisivel, porque ele bypassa. Depois do cutover de
-- role, reverter apaga a agenda, o prontuario e o financeiro da tela.
--
-- So faca isso se o reescopo tiver causado quebra concreta e comprovada.

-- Devolve para `TO authenticated` apenas as policies que usam o GUC do Worker,
-- que e o conjunto que a 0172 tocou. Policies originalmente `TO public` que
-- usam o mesmo GUC ficariam indevidamente restritas — por isso o filtro extra
-- por nome, que casa o padrao das que vieram da Data API.
DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public'
      AND roles::text = '{public}'
      AND qual ILIKE '%app.org_id%'
      AND policyname LIKE 'policy_%_isolation'
    ORDER BY tablename, policyname
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated', r.policyname, r.tablename);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'policies devolvidas para authenticated: %', n;
END $$;

-- Remove as policies criadas pela Parte 2.
DROP POLICY IF EXISTS org_isolation_blocked_times                ON public.blocked_times;
DROP POLICY IF EXISTS org_isolation_clinical_resource_suggestions ON public.clinical_resource_suggestions;
DROP POLICY IF EXISTS org_isolation_notification_preferences      ON public.notification_preferences;
DROP POLICY IF EXISTS org_isolation_recurring_series              ON public.recurring_series;
