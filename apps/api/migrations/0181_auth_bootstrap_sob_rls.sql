-- 0181_auth_bootstrap_sob_rls.sql
--
-- Destrava o login depois do corte para a role sem BYPASSRLS.
--
-- ---------------------------------------------------------------------------
-- O PROBLEMA (ovo e galinha)
-- ---------------------------------------------------------------------------
--
-- `resolveAuthContext` (apps/api/src/lib/auth.ts) descobre a organizacao do
-- usuario lendo `profiles` — e essa leitura acontece ANTES de existir org, logo
-- antes de qualquer `runWithOrg`. Ou seja, ela roda com `app.org_id` = ''.
--
-- Enquanto o Worker conectava como `neondb_owner` (BYPASSRLS), isso funcionava
-- por acidente: a RLS era inerte. Com a role `app_rls` (sem bypass) a mesma
-- query passa a ser avaliada pelas policies de `profiles`, e todas as quatro
-- dependem de um contexto que ainda nao foi estabelecido:
--
--   org_isolation_profiles ...... organization_id::text = app.org_id
--   policy_profiles_isolation ... organization_id = NULLIF(app.org_id,'')::uuid
--   profiles_org_all ............ organization_id::text = app.org_id
--   profiles_self_read .......... id::text = request.jwt.claim.sub  (o Worker
--                                 nao seta esse GUC; so a Data API setava)
--
-- Medido em producao com a GUC vazia: 0 de 15 perfis visiveis. O efeito em
-- cascata e pior que uma tela em branco — `resolveAuthContext` nao acha o
-- perfil, cai no DEFAULT_ORG_ID (04f4477c-7833-4f96-8571-33157940787e), que
-- nao corresponde a nenhuma linha de `organizations` (a unica org real e
-- 00000000-0000-0000-0000-000000000001). Todo usuario logado passaria a operar
-- num tenant inexistente, sem `profileId` e com role "viewer".
--
-- ---------------------------------------------------------------------------
-- POR QUE SECURITY DEFINER E NAO UMA POLICY NOVA
-- ---------------------------------------------------------------------------
--
-- A tentacao e criar uma policy do tipo "se app.org_id estiver vazia, libera".
-- Isso reabriria a tabela inteira para qualquer caminho de codigo que esqueca
-- de abrir o contexto — exatamente a classe de falha que o corte de RLS existe
-- para eliminar, e que a migration 0173 fechou.
--
-- A funcao abaixo inverte a logica: em vez de afrouxar a tabela, expoe UMA
-- consulta especifica, com assinatura fixa, sem EXECUTE para PUBLIC, e com
-- `search_path` fixado (sem isso, SECURITY DEFINER e um vetor de escalonamento
-- classico: o chamador troca o search_path e a funcao passa a ler a tabela
-- dele). O que ela concede e "resolver o proprio perfil a partir de um uid/
-- email ja verificados no JWT", nao "ler profiles".
--
-- O `LIMIT 1` e o `ORDER BY` replicam exatamente o que auth.ts fazia, para que
-- a troca nao mude qual perfil vence quando ha mais de um.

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
AS $$
BEGIN
  IF p_uid IS NOT NULL AND p_uid <> '' THEN
    RETURN QUERY
      SELECT p.id, p.user_id, p.email, p.role, p.roles, p.organization_id, 'user_id'::text
        FROM public.profiles p
       WHERE p.user_id = p_uid
         AND p.organization_id IS NOT NULL
       ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC NULLS LAST
       LIMIT 1;

    IF FOUND THEN
      RETURN;
    END IF;
  END IF;

  -- Auto-sincronizacao por e-mail: o perfil existe mas foi criado com outro
  -- uid (troca de provedor de auth). auth.ts corrige o user_id em seguida.
  IF p_email IS NULL OR p_email = '' THEN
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
$$;

-- O UPDATE de auto-sincronizacao sofre do mesmo problema: roda sem org, entao
-- sob RLS ele nao falha — ele afeta zero linhas, silenciosamente, e o usuario
-- volta a cair no caminho lento em todo login seguinte.
CREATE OR REPLACE FUNCTION public.auth_sincroniza_user_id(p_email text, p_uid text)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.profiles
     SET user_id = p_uid, updated_at = now()
   WHERE email = p_email;
$$;

-- Funcao em Postgres nasce com EXECUTE para PUBLIC. Sem estes REVOKE, a
-- migration 0179 (que fechou a Data API) seria parcialmente desfeita aqui:
-- `authenticated` reganharia um caminho de leitura de `profiles`.
REVOKE ALL ON FUNCTION public.auth_resolve_perfil(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_sincroniza_user_id(text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.auth_resolve_perfil(text, text) TO app_rls;
GRANT EXECUTE ON FUNCTION public.auth_sincroniza_user_id(text, text) TO app_rls;

-- Guarda: a funcao so cumpre seu papel se o dono tiver BYPASSRLS. Se um dia o
-- dono mudar para uma role comum, ela passa a devolver zero linhas e o login
-- quebra de novo — do mesmo jeito silencioso. Falhar aqui e melhor.
DO $$
DECLARE
  dono text;
  dono_bypassa boolean;
  publico_executa boolean;
BEGIN
  SELECT r.rolname, r.rolbypassrls
    INTO dono, dono_bypassa
    FROM pg_proc p
    JOIN pg_roles r ON r.oid = p.proowner
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'auth_resolve_perfil';

  IF NOT dono_bypassa THEN
    RAISE EXCEPTION
      'auth_resolve_perfil pertence a % , que nao tem BYPASSRLS: a funcao devolveria zero linhas e o login continuaria quebrado.',
      dono;
  END IF;

  SELECT has_function_privilege('authenticated', 'public.auth_resolve_perfil(text,text)', 'EXECUTE')
    INTO publico_executa;

  IF publico_executa THEN
    RAISE EXCEPTION
      '`authenticated` pode executar auth_resolve_perfil: isso reabriria leitura de profiles pela Data API.';
  END IF;

  RAISE NOTICE 'Bootstrap de auth disponivel para app_rls (dono: %), fechado para authenticated.', dono;
END
$$;
