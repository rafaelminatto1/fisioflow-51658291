-- =============================================================================
-- 0207 — Estreita a leitura anônima do token do pré-cadastro
-- =============================================================================
-- Endurecimento da policy criada na 0206, feito antes de ir para produção.
--
-- A 0206 permitia, com `app.org_id` vazio, ler QUALQUER token ativo — de
-- qualquer organização. A rota sempre filtra por `WHERE token = $1`, mas uma
-- policy não sabe da cláusula WHERE: bastava um `SELECT` sem filtro nesse mesmo
-- contexto para listar os links de todas as clínicas.
--
-- Hoje o banco tem uma só organização, então o vazamento é latente, não atual.
-- Mas este é o caminho anônimo exposto à internet, e o código é multi-tenant
-- por desenho — o custo de fechar agora é uma migration; depois é um incidente.
--
-- Duas restrições novas:
--   1. `TO app_rls` — a policy deixa de valer para PUBLIC. Se um dia alguém der
--      GRANT nesta tabela para os papéis `anonymous`/`authenticated` da Data
--      API, o acesso anônimo NÃO abre junto por acidente.
--   2. O token pedido precisa estar em `app.precadastro_token`. A rota grava
--      esse setting na mesma transação do SELECT, então o chamador só enxerga
--      o token que já possui — nunca a lista.
--
-- Efeito: de "quem conhece um token pode enumerar todos" para "quem conhece o
-- token X enxerga só o X".
-- =============================================================================

DROP POLICY IF EXISTS anon_token_lookup_pre_registration_tokens ON pre_registration_tokens;

CREATE POLICY anon_token_lookup_pre_registration_tokens ON pre_registration_tokens
  FOR SELECT
  TO app_rls
  USING (
    is_active = true
    AND coalesce(current_setting('app.org_id', true), '') = ''
    -- coalesce para '' e comparação direta: com o setting ausente nenhum token
    -- casa, porque `token` é NOT NULL e nunca é string vazia.
    AND token = coalesce(current_setting('app.precadastro_token', true), '')
  );

COMMENT ON POLICY anon_token_lookup_pre_registration_tokens ON pre_registration_tokens IS
  'Rota pública /api/precadastro/public/:token. Só leitura, só links ativos, só '
  'sem contexto de organização, e só o token declarado em app.precadastro_token. '
  'A rota grava esse setting na mesma transação do SELECT.';
