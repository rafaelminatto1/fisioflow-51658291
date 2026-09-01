-- Reverte 0207, voltando à policy mais ampla da 0206.
-- Atenção: a versão da 0206 permite ler qualquer token ativo de qualquer
-- organização quando não há contexto de org. Só reverta junto com a mudança
-- correspondente na rota (que passa a não gravar `app.precadastro_token`).
DROP POLICY IF EXISTS anon_token_lookup_pre_registration_tokens ON pre_registration_tokens;

CREATE POLICY anon_token_lookup_pre_registration_tokens ON pre_registration_tokens
  FOR SELECT
  USING (
    is_active = true
    AND coalesce(current_setting('app.org_id', true), '') = ''
  );
