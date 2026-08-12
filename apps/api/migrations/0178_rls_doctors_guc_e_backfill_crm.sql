-- 0178_rls_doctors_guc_e_backfill_crm.sql
--
-- Fecha as duas ultimas causas REAIS de cegueira medidas por
-- `scripts/rls-probe.mjs` depois de 0171..0177 aplicadas. A sonda apontou 4
-- tabelas; duas sao bug e estao aqui, duas sao esperadas e estao explicadas
-- no fim deste arquivo (e registradas em scripts/rls-probe-excecoes.json).
--
-- Medicao na branch Neon isolada br-plain-snow-aco9v8fi (copia de producao):
-- 29 tabelas cegas antes de 0171..0174, 4 depois, 2 depois desta.
--
-- ---------------------------------------------------------------------------
-- 1. doctors — a policy le um GUC que o Worker quase nunca seta
-- ---------------------------------------------------------------------------
--
-- A policy `doctors_org_policy` compara com `current_setting('app.organization_id')`.
-- O resto do banco usa `app.org_id`, que e o que `RlsPoolWrapper` seta em toda
-- query (apps/api/src/lib/db.ts). `app.organization_id` so e setado num unico
-- caminho de db.ts, que seta os tres nomes de uma vez; por qualquer outro
-- caminho o GUC vem vazio, `current_setting(..., true)` devolve NULL, a
-- comparacao da NULL e a policy nao casa com nada.
--
-- Resultado no cutover: as 5 linhas de `doctors` — todas com o organization_id
-- CERTO — sumiriam da tela. Nao e dado errado, e a policy perguntando pela
-- variavel errada.
--
-- O cast tambem sai: `(current_setting(...))::uuid` sobre string vazia levanta
-- `invalid input syntax for type uuid` em vez de simplesmente nao casar. Comparar
-- como texto e o padrao das outras 300+ policies deste banco.

DROP POLICY IF EXISTS doctors_org_policy ON public.doctors;

CREATE POLICY doctors_org_policy ON public.doctors FOR ALL TO public
  USING      (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

-- ---------------------------------------------------------------------------
-- 2. crm_automation_rules — 8 linhas legadas sem organizacao
-- ---------------------------------------------------------------------------
--
-- A policy esta certa e a rota que insere (apps/api/src/routes/crmAutomations.ts)
-- ja preenche organization_id. As 8 linhas com NULL sao anteriores a isso.
-- Como ha exatamente UMA organizacao neste banco, a atribuicao nao e um chute:
-- nao existe outro tenant a quem elas pudessem pertencer.
--
-- O guard aborta se aparecer uma segunda organizacao — nesse mundo, atribuir
-- todas a primeira seria vazar regra de automacao de um tenant para outro, e o
-- certo passa a ser decidir linha a linha.

DO $$
DECLARE
  n_orgs int;
  n_backfill int;
BEGIN
  SELECT count(*) INTO n_orgs FROM public.organizations;

  IF n_orgs <> 1 THEN
    RAISE EXCEPTION
      'backfill abortado: % organizacoes neste banco. Com mais de uma, atribuir as linhas orfas a primeira vazaria dados entre tenants — decida linha a linha.',
      n_orgs;
  END IF;

  UPDATE public.crm_automation_rules
     SET organization_id = (SELECT id FROM public.organizations LIMIT 1)
   WHERE organization_id IS NULL;

  GET DIAGNOSTICS n_backfill = ROW_COUNT;
  RAISE NOTICE 'crm_automation_rules: % linha(s) orfas atribuidas a unica organizacao', n_backfill;
END
$$;

-- ---------------------------------------------------------------------------
-- O QUE ESTA MIGRATION DEIXA CEGO DE PROPOSITO
-- ---------------------------------------------------------------------------
--
-- `scripts/rls-probe.mjs` continua apontando duas tabelas depois desta
-- migration. Nos dois casos a invisibilidade e a resposta CERTA, e mexer nelas
-- para deixar a sonda verde seria maquiar o resultado:
--
-- 1. ai_usage (2 linhas com organization_id NULL)
--    A policy de INSERT aceita NULL e a de SELECT exige NOT NULL — de caso
--    pensado. Sao chamadas de AI sem contexto de tenant (tarefas de sistema),
--    e `callAI.ts` grava `usage.orgId ?? null` justamente para nao atribui-las
--    a ninguem. Fazer backfill aqui inventaria uma atribuicao: essas linhas
--    passariam a contar no relatorio de consumo de AI de uma clinica que nao
--    fez as chamadas. Ficam invisiveis por tenant, que e o correto.
--
-- 2. evolution_versions (9 linhas, 6 soap_record_id distintos)
--    A policy da 0174 esta certa: `soap_record_id` e um `sessions.id` — o
--    frontend o preenche com o id vindo de `sessionsApi.list`
--    (src/hooks/soap/useSoapQueries.ts). Mas NENHUM dos 6 ids existe em
--    `sessions` (11.495 linhas) nem em `appointments`. Sao orfas de
--    2026-05-13 a 2026-06-12, de sessoes que nao existem mais.
--    Ja sao inalcancaveis hoje: `GET /api/evolution-versions` exige
--    `soapRecordId`, e ninguem consegue informar o id de uma sessao apagada.
--    O cutover nao tira nada de ninguem — so torna explicito que sao lixo.
--    Limpa-las e uma decisao de dado, nao de seguranca, e nao entra aqui.
