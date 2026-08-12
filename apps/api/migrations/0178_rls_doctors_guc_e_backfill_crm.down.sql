-- Reverte 0178.
--
-- ATENCAO: reverter a policy de `doctors` reintroduz o bug — depois do cutover
-- de role, as 5 linhas de doctors somem da tela por qualquer caminho de db.ts
-- que nao seta `app.organization_id`.
--
-- O backfill de `crm_automation_rules` NAO e revertido. Nao ha como distinguir
-- as 8 linhas que tinham organization_id NULL daquelas criadas depois pela
-- rota, que preenche o campo — devolver NULL a todas apagaria a organizacao de
-- regras legitimas. Se a reversao for mesmo necessaria, identifique as linhas
-- pelo created_at anterior a aplicacao da 0178 e faca o UPDATE a mao.

DROP POLICY IF EXISTS doctors_org_policy ON public.doctors;

CREATE POLICY doctors_org_policy ON public.doctors FOR ALL TO public
  USING (organization_id = (current_setting('app.organization_id', true))::uuid);
