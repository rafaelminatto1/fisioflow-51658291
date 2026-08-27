-- 0195 — Convite passa a poder apontar para um perfil que já existe
--
-- ---------------------------------------------------------------------------
-- O PROBLEMA
-- ---------------------------------------------------------------------------
--
-- O webhook `user.created` SEMPRE insere um perfil novo (`INSERT INTO profiles
-- ... ON CONFLICT (user_id) DO NOTHING`). O convite só resolvia o PAPEL, por
-- e-mail — nunca ligava a conta a um perfil existente.
--
-- A clínica já tinha 15 perfis vindos da importação, com todo o histórico:
-- 5.874 atendimentos da Amanda, 1.913 da Isabella, e assim por diante. No
-- primeiro cadastro dessas pessoas, o webhook criaria um perfil NOVO e vazio,
-- com o mesmo e-mail. Em seguida `auth_resolve_perfil` casaria por `user_id`
-- (que tem precedência sobre o e-mail) e entregaria justamente o perfil vazio.
-- O histórico ficaria órfão no perfil antigo, silenciosamente.
--
-- ---------------------------------------------------------------------------
-- A CORREÇÃO
-- ---------------------------------------------------------------------------
--
-- `profile_id` amarra o convite a um perfil. Quando presente, o webhook LIGA a
-- conta nova ao perfil existente (UPDATE `user_id`) em vez de inserir outro.
--
-- Efeito colateral desejado: a identidade passa a vir do token do convite, não
-- do e-mail. A pessoa pode se cadastrar com o e-mail que quiser — pessoal ou
-- `@moocafisio.com.br` — e continua caindo no próprio perfil. Trocar de e-mail
-- depois também deixa de ser arriscado, porque o vínculo é por `user_id`.
--
-- Casar por NOME seria a versão insegura disso: nome de profissional é público
-- (site da clínica, registro no conselho). O token é emitido pelo admin e não
-- se adivinha.
--
-- `ON DELETE SET NULL`: apagar um perfil não deve derrubar o histórico do
-- convite; o convite apenas deixa de ter alvo e cai no fluxo antigo.

ALTER TABLE user_invitations
  ADD COLUMN IF NOT EXISTS profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_user_invitations_profile
  ON user_invitations (profile_id) WHERE profile_id IS NOT NULL;

COMMENT ON COLUMN user_invitations.profile_id IS
  'Perfil existente que este convite reivindica. Quando preenchido, o signup LIGA a conta a este perfil em vez de criar outro.';
