-- Reverte 0181.
--
-- ATENCAO: derrubar estas funcoes quebra o login enquanto o Worker estiver
-- conectando com uma role sem BYPASSRLS (`app_rls`). `resolveAuthContext`
-- voltaria a ler `profiles` sem contexto de organizacao, receberia zero linhas
-- e jogaria todo usuario no DEFAULT_ORG_ID.
--
-- So faz sentido rodar isto junto com a reversao do Hyperdrive para
-- `neondb_owner`.

DROP FUNCTION IF EXISTS public.auth_resolve_perfil(text, text);
DROP FUNCTION IF EXISTS public.auth_sincroniza_user_id(text, text);
