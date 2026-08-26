-- 0194 — O fallback por e-mail do login passa a exigir e-mail verificado
--
-- ---------------------------------------------------------------------------
-- O BURACO
-- ---------------------------------------------------------------------------
--
-- `auth_resolve_perfil` (migration 0181) resolve o perfil por `user_id` e, se
-- não achar, POR E-MAIL. Quando casa por e-mail, `auth.ts` chama
-- `auth_sincroniza_user_id` e reescreve o `user_id` do perfil para a conta que
-- acabou de logar.
--
-- Não havia checagem de verificação em lugar nenhum: nem na função, nem em
-- `auth.ts`, nem no `ProtectedRoute`. O cadastro é aberto (o token de convite
-- só pré-preenche o e-mail; não é exigido).
--
-- Consequência: quem se registrasse com o e-mail de um profissional assumia o
-- perfil dele — organização, papel e acesso ao prontuário dos pacientes.
--
-- Enquanto os perfis usavam `nome@sem-acesso.invalid` isso dependia de adivinhar
-- uma convenção interna. Ao migrar a equipe para `nome@moocafisio.com.br`, o
-- endereço passou a ser derivável de informação pública (domínio da clínica +
-- nome do profissional), e o ataque virou trivial.
--
-- ---------------------------------------------------------------------------
-- A CORREÇÃO
-- ---------------------------------------------------------------------------
--
-- O caminho por `user_id` fica intacto: quem já está ligado continua entrando.
-- Só o fallback por e-mail passa a exigir que a conta que está logando tenha o
-- e-mail verificado em `neon_auth."user"`.
--
-- Isso mantém o caso legítimo (perfil criado antes da conta, ou troca de
-- provedor de auth) e fecha o de posse não comprovada do endereço.
--
-- Sem risco de travar ninguém no momento da aplicação: só existem 3 contas em
-- `neon_auth."user"`, todas do admin, e o perfil dele casa por `user_id`.

CREATE OR REPLACE FUNCTION public.auth_resolve_perfil(p_uid text, p_email text)
RETURNS TABLE (
  id uuid,
  user_id text,
  email text,
  role text,
  roles text[],
  organization_id uuid,
  casou_por text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF p_uid IS NOT NULL AND p_uid <> '' THEN
    RETURN QUERY
      SELECT p.id, p.user_id, p.email, p.role, p.roles, p.organization_id, 'user_id'::text
        FROM public.profiles p
       WHERE p.user_id = p_uid
         AND p.organization_id IS NOT NULL
       ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
       LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;

  IF p_email IS NULL OR p_email = '' THEN RETURN; END IF;

  -- Assumir um perfil pelo e-mail exige provar posse do endereço.
  IF NOT EXISTS (
    SELECT 1
      FROM neon_auth."user" u
     WHERE u.id::text = p_uid
       AND lower(u.email) = lower(p_email)
       AND u."emailVerified"
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT p.id, p.user_id, p.email, p.role, p.roles, p.organization_id, 'email'::text
      FROM public.profiles p
     WHERE p.email = p_email
       AND p.organization_id IS NOT NULL
     ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
     LIMIT 1;
END
$function$;
