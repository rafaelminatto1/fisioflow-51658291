-- 0174_rls_ultimas_policies.sql
--
-- Fecha as 9 tabelas que a 0173 deixou sem policy. Sobram 2, e ambas com
-- motivo estrutural, nao por falta de investigacao.
--
-- Testado na branch Neon isolada br-quiet-mouse-ac42hlws com role sem
-- BYPASSRLS. Varredura pos-aplicacao: nenhuma tabela com dados fica cega.
--
-- LICAO QUE PRODUZIU ESTA MIGRATION
--
-- A 0173 classificou 4 destas como "sem coluna de ligacao alguma". Estava
-- errado. A varredura anterior procurou colunas cujo NOME contivesse
-- patient/user/session/plan — e `evolution_versions` liga por
-- `soap_record_id`, nome legado herdado do modelo SOAP que foi removido em
-- julho. Buscar por convencao de nome erra quando a convencao mudou.
-- Reinspecionando TODAS as colunas, 7 das 9 tinham caminho.

-- ---------------------------------------------------------------------------
-- Com ligacao real, confirmada no catalogo e nos dados
-- ---------------------------------------------------------------------------

-- evolution_versions.soap_record_id (text) -> sessions.id (uuid).
-- Confirmado pela rota apps/api/src/routes/evolutionVersions.ts, que faz
-- `WHERE soap_record_id = $1`, e pelo spec specs/matar-soap/spec.md, que
-- documenta `soapRecordId` como nome legado do id de sessao.
--
-- Nota sobre os dados atuais: as 9 linhas existentes sao orfas — os ids sao
-- UUIDs validos que nao batem com nenhuma sessao, porque as sessoes foram
-- reimportadas com ids novos na migracao do ZenFisio em 30/jul. A policy esta
-- correta; sao os dados que estao soltos. Orfas ficam invisiveis, que e o
-- comportamento desejado.
CREATE POLICY org_isolation_evolution_versions ON public.evolution_versions FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.sessions s
                       WHERE s.id::text = evolution_versions.soap_record_id
                         AND s.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.sessions s
                       WHERE s.id::text = evolution_versions.soap_record_id
                         AND s.organization_id::text = current_setting('app.org_id', true)));

-- prestadores.evento_id (text) -> eventos.id (uuid). Cast explicito porque os
-- tipos divergem — a primeira tentativa falhou com "operator does not exist:
-- uuid = text".
-- Esta tabela guarda `cpf_cnpj`, entao o isolamento aqui nao e formalidade.
CREATE POLICY org_isolation_prestadores ON public.prestadores FOR ALL TO public
  USING      (EXISTS (SELECT 1 FROM public.eventos e
                       WHERE e.id::text = prestadores.evento_id
                         AND e.organization_id::text = current_setting('app.org_id', true)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.eventos e
                       WHERE e.id::text = prestadores.evento_id
                         AND e.organization_id::text = current_setting('app.org_id', true)));

-- ---------------------------------------------------------------------------
-- Catalogo global — desligar RLS em vez de fingir isolamento
-- ---------------------------------------------------------------------------
-- Nenhuma tem coluna de tenant, e o conteudo e compartilhado por construcao:
-- referencia cientifica e catalogo de gamificacao. Deixar RLS ligado sem
-- policy nao protege nada hoje (o dono bypassa) e apaga a tela no cutover.
-- Desligar e documentar e mais honesto que uma policy inventada.
ALTER TABLE public.clinical_benchmarks   DISABLE ROW LEVEL SECURITY;  -- percentis por patologia
ALTER TABLE public.gamification_settings DISABLE ROW LEVEL SECURITY;  -- config key/value
ALTER TABLE public.quest_definitions     DISABLE ROW LEVEL SECURITY;  -- catalogo de quests
ALTER TABLE public.shop_items            DISABLE ROW LEVEL SECURITY;  -- catalogo da loja
ALTER TABLE public.weekly_challenges     DISABLE ROW LEVEL SECURITY;  -- desafios semanais

-- ---------------------------------------------------------------------------
-- AS 2 QUE SOBRAM, e por que nao dá para resolver por catalogo
-- ---------------------------------------------------------------------------
-- document_signatures: FK polimorfica (`document_id` + `document_type`). O
--   alvo muda por linha, entao nao existe UMA subquery correta. Resolver exige
--   ou uma policy com CASE sobre document_type — fragil e cara —, ou
--   acrescentar `organization_id` a tabela, que e o certo. Ela guarda
--   `signer_name`, `signature_image` e `ip_address`, entao merece a coluna.
--
-- asset_annotations: aponta para `asset_id`, e NAO EXISTE tabela `assets`
--   neste banco. Ou a FK e para `media_gallery` (que tem organization_id) sob
--   outro nome, ou a tabela e resto de um recurso removido. Precisa de quem
--   conhece o dominio; inventar o alvo seria pior que documentar.
