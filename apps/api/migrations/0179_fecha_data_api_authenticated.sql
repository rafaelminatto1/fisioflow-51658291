-- 0179_fecha_data_api_authenticated.sql
--
-- Fecha a exposicao da Neon Data API.
--
-- ---------------------------------------------------------------------------
-- O QUE ESTAVA ABERTO
-- ---------------------------------------------------------------------------
--
-- A Data API do Neon esta provisionada e responde na internet publica:
--
--   $ curl https://ep-wandering-bonus-acj4zwvo.apirest.sa-east-1.aws.neon.tech\
--          /neondb/rest/v1/patients?select=id
--   {"message":"missing authentication credentials: required authorization
--     bearer token in JWT format"}
--
-- Ela e um PostgREST que conecta como a role `authenticated` e aceita qualquer
-- JWT emitido pelo Neon Auth — isto e, o token de qualquer pessoa que consiga
-- logar no sistema. Medido em producao antes desta migration:
--
--   tabelas em public ........................... 343
--   `authenticated` com SELECT .................. 343
--   `authenticated` com INSERT/UPDATE/DELETE .... 343
--   sem RLS nenhuma ............................. 58   <- sem policy p/ avaliar
--
-- Nas 285 com RLS o estrago ja estava contido: as policies comparam com
-- `app.org_id`, que o PostgREST nao seta, entao a Data API le zero linhas.
-- Nas 58 sem RLS nao ha o que avaliar, e o acesso era total — leitura E
-- escrita. A pior delas e `zenfisio_artifact_cleanup_backup_20260730`, que
-- guarda `patient_id, full_name, original_physical_exam`: nome do paciente e
-- texto de exame fisico, 16 linhas, sem policy nenhuma. As duas maiores em
-- volume (backup_appointments_therapist_20260730, 14.604 linhas, e
-- backup_sessions_therapist_20260730, 11.346) guardam so
-- `(id, therapist_id_antigo, backup_em)` — vinculo, nao conteudo clinico.
--
-- ---------------------------------------------------------------------------
-- POR QUE REVOGAR EM VEZ DE ESCREVER 58 POLICIES
-- ---------------------------------------------------------------------------
--
-- Porque nada usa a Data API. `src/lib/api/neon-data-api.ts` existe, mas o
-- unico arquivo que o referencia e `src/lib/api/index.ts`, que apenas o
-- re-exporta; nenhum componente importa. `VITE_NEON_DATA_API_URL` so aparece
-- em `.env.example` e num workflow de staging com default vazio. Todo o
-- trafego real passa pelo Worker, que conecta com a role de runtime.
--
-- Escrever policy para 58 tabelas fecharia o buraco de hoje e deixaria a porta
-- aberta para o de amanha: a proxima tabela criada sem policy volta a ficar
-- exposta. Revogar o privilegio fecha a classe inteira, e de uma vez, inclusive
-- para tabelas que ainda nao existem (ver ALTER DEFAULT PRIVILEGES abaixo).
--
-- Se um dia a Data API for realmente usada, o caminho certo NAO e desfazer esta
-- migration: e conceder de volta tabela a tabela, com policies escritas sobre
-- `request.jwt.claim.sub` — o usuario — e nao sobre `app.org_id`, que numa
-- instalacao de clinica unica tem o mesmo valor para todo mundo e portanto nao
-- separa ninguem de ninguem.

REVOKE ALL PRIVILEGES ON ALL TABLES    IN SCHEMA public FROM authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
REVOKE ALL PRIVILEGES ON SCHEMA public FROM authenticated;

REVOKE ALL PRIVILEGES ON ALL TABLES    IN SCHEMA public FROM anonymous;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anonymous;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anonymous;
REVOKE ALL PRIVILEGES ON SCHEMA public FROM anonymous;

-- Sem isto, toda tabela criada dali em diante voltaria a nascer acessivel, e o
-- buraco se reabriria sozinho na proxima migration.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anonymous;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anonymous;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anonymous;

-- Guarda: se sobrar qualquer privilegio, a migration falha em vez de declarar
-- vitoria. O objetivo aqui e ZERO, nao "quase".
DO $$
DECLARE
  n_le int;
  n_escreve int;
BEGIN
  SELECT count(*) FILTER (WHERE has_table_privilege('authenticated', c.oid, 'SELECT')),
         count(*) FILTER (WHERE has_table_privilege('authenticated', c.oid, 'INSERT')
                             OR has_table_privilege('authenticated', c.oid, 'UPDATE')
                             OR has_table_privilege('authenticated', c.oid, 'DELETE'))
    INTO n_le, n_escreve
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r';

  IF n_le > 0 OR n_escreve > 0 THEN
    RAISE EXCEPTION
      'revogacao incompleta: `authenticated` ainda le % tabela(s) e escreve em %. A Data API continuaria aberta.',
      n_le, n_escreve;
  END IF;

  RAISE NOTICE 'Data API fechada: `authenticated` sem nenhum privilegio em public.';
END
$$;
