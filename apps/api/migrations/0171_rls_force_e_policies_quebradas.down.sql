-- Reverte 0171.
--
-- Nao ha lista fixa das 96 tabelas que receberam FORCE: a migration usou
-- varredura de catalogo. Este down devolve NO FORCE apenas as tabelas que
-- possuem policy de isolamento por organizacao, que e o conjunto que a 0171
-- tocou na pratica. Se precisar de reversao exata, use o snapshot da branch
-- Neon anterior a aplicacao.
--
-- Aviso: reverter recoloca as policies quebradas em vigor. So faca isso se o
-- FORCE tiver causado quebra concreta apos o cutover de role — antes do
-- cutover, a 0171 e inerte e nao pode ser a causa de nada.

DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace nsp ON nsp.oid = c.relnamespace
    WHERE nsp.nspname = 'public' AND c.relkind = 'r'
      AND c.relrowsecurity AND c.relforcerowsecurity
    ORDER BY c.relname
  LOOP
    EXECUTE format('ALTER TABLE public.%I NO FORCE ROW LEVEL SECURITY', r.relname);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'NO FORCE devolvido em % tabelas', n;
END $$;

ALTER POLICY org_isolation_digital_twin_snapshots ON public.digital_twin_snapshots
  USING      (current_setting('app.org_id', true) IS NOT NULL)
  WITH CHECK (current_setting('app.org_id', true) IS NOT NULL);

ALTER POLICY org_isolation_organizations ON public.organizations
  USING (current_setting('app.org_id', true) IS NOT NULL);

ALTER POLICY user_self_user_vouchers ON public.user_vouchers
  USING (user_id = current_setting('request.jwt.claim.sub', true)
         OR current_setting('app.org_id', true) IS NOT NULL);
