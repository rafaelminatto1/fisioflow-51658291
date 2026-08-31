-- =============================================================================
-- 0206 — Pré-cadastro por link: leitura anônima do token
-- =============================================================================
-- O pré-cadastro por link NUNCA funcionou. Verificado no banco em 31/08/2026:
-- `pre_registration_tokens` e `pre_registrations` estavam com 0 linhas desde
-- sempre.
--
-- Causa: o Worker conecta como `app_rls`, que NÃO é dono das tabelas e NÃO tem
-- BYPASSRLS — logo a RLS se aplica integralmente a ele. Na rota pública anônima
-- o `app.org_id` fica vazio, e a policy da 0091
--     organization_id::text = current_setting('app.org_id', true)
-- avalia falso. O SELECT do token devolve zero linhas e a rota responde
-- "Link expirado ou inválido" antes de chegar ao cadastro.
--
-- Isso também bloquearia a gravação de consentimento (0204), que depende dessa
-- mesma rota.
--
-- Conserto em duas partes; esta é a primeira:
--   1. (aqui) leitura anônima do token — o token é uma string aleatória e é ele
--      próprio a credencial, como um link de convite.
--   2. (no código) depois de resolver o token, a rota passa a abrir o pool com
--      `createPoolForOrg(env, organization_id)`, de modo que os INSERTs em
--      pre_registrations e consent_records satisfaçam a policy estrita.
--
-- Deliberadamente NÃO criamos policy de INSERT público: ela permitiria a
-- qualquer um gravar em qualquer organização bastando conhecer um
-- organization_id. Resolver o org no servidor é mais restrito e igualmente
-- funcional.
-- =============================================================================

-- Escopo mínimo: só SELECT, só linhas de link ATIVO, e só quando não há sessão
-- de organização (o caminho anônimo). Com `app.org_id` preenchido, esta policy
-- não se aplica e a isolação por organização segue mandando.
DROP POLICY IF EXISTS anon_token_lookup_pre_registration_tokens ON pre_registration_tokens;
CREATE POLICY anon_token_lookup_pre_registration_tokens ON pre_registration_tokens
  FOR SELECT
  USING (
    is_active = true
    AND coalesce(current_setting('app.org_id', true), '') = ''
  );

COMMENT ON POLICY anon_token_lookup_pre_registration_tokens ON pre_registration_tokens IS
  'Permite a rota pública /api/precadastro/public/:token resolver o link antes de '
  'existir contexto de organização. O token é a credencial. Só leitura, só links ativos.';
