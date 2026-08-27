-- 0201_rls_org_id_sem_erro.sql
--
-- Oito policies de RLS chamavam `current_setting('app.org_id')` SEM o segundo
-- argumento. Nessa forma, o Postgres levanta
--
--   ERROR: unrecognized configuration parameter "app.org_id"
--
-- quando a variável não foi setada na sessão, em vez de devolver NULL. O
-- resultado é que qualquer caminho que esqueça de setar o org — um script, um
-- job, um psql de investigação — recebe erro em vez de zero linhas.
--
-- O isolamento em si NÃO muda: com `true`, `current_setting` devolve NULL,
-- `organization_id = NULL` é NULL, e a linha continua invisível. As duas formas
-- negam acesso; só uma delas falha de um jeito que dá para tratar.
--
-- `NULLIF(..., '')` cobre o caso de a variável existir vazia, que sem ele
-- estouraria no cast para uuid. Este é exatamente o padrão que
-- `withOrganizationPolicy()` (packages/db/src/schema/rls_helper.ts) já gera —
-- o schema Drizzle estava certo, o banco é que divergiu, porque estas oito
-- foram criadas por SQL manual (0165 e a original de patologias).
--
-- ALTER em vez de DROP+CREATE de propósito: DROP abriria uma janela, ainda que
-- de milissegundos, com a tabela sem policy nenhuma.
--
-- Papéis preservados: todas são FOR ALL TO PUBLIC. Não mexer nisso aqui.

ALTER POLICY policy_biomechanics_annotations_isolation ON biomechanics_annotations
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

ALTER POLICY policy_biomechanics_events_isolation ON biomechanics_events
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

ALTER POLICY policy_biomechanics_frames_isolation ON biomechanics_frames
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

ALTER POLICY policy_biomechanics_jobs_isolation ON biomechanics_jobs
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

ALTER POLICY policy_biomechanics_media_isolation ON biomechanics_media
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

ALTER POLICY policy_biomechanics_review_actions_isolation ON biomechanics_review_actions
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid))
  WITH CHECK (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));

-- Híbrida: protocolo de seed tem organization_id NULL e é visível a todos.
-- Preservar o OR, senão os 5 protocolos de seed somem.
ALTER POLICY policy_biomechanics_protocols_hybrid_isolation ON biomechanics_protocols
  USING (
    organization_id IS NULL
    OR organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid)
  )
  WITH CHECK (
    organization_id IS NULL
    OR organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid)
  );

-- Esta não tem WITH CHECK. Adicionar um aqui seria endurecer a escrita de
-- passagem, o que é outra mudança — fica só a correção do USING.
ALTER POLICY policy_patient_pathologies_isolation ON patient_pathologies
  USING (organization_id = (NULLIF(current_setting('app.org_id', true), '')::uuid));
