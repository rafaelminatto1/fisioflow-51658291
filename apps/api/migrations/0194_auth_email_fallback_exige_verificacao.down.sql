-- Rollback 0194 — restaura o fallback por e-mail SEM exigir verificação.
--
-- ATENÇÃO: reabre o caminho em que registrar-se com o e-mail de um profissional
-- concede o perfil dele. Só use para destravar um login legítimo, e reaplique a
-- 0194 em seguida.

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
       WHERE p.user_id = p_uid AND p.organization_id IS NOT NULL
       ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
       LIMIT 1;
    IF FOUND THEN RETURN; END IF;
  END IF;
  IF p_email IS NULL OR p_email = '' THEN RETURN; END IF;
  RETURN QUERY
    SELECT p.id, p.user_id, p.email, p.role, p.roles, p.organization_id, 'email'::text
      FROM public.profiles p
     WHERE p.email = p_email AND p.organization_id IS NOT NULL
     ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
     LIMIT 1;
END
$function$;
