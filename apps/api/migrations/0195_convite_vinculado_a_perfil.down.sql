-- Rollback 0195 — remove o vínculo convite → perfil.
--
-- Destrutivo: convites pendentes perdem o alvo e voltam a criar perfil novo no
-- signup, reabrindo a órfandade de histórico descrita na 0195.

DROP INDEX IF EXISTS idx_user_invitations_profile;
ALTER TABLE user_invitations DROP COLUMN IF EXISTS profile_id;
