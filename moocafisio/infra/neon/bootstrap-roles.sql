-- Bootstrap de logins do Neon. NÃO é migration e não entra no ledger.
-- Rodar uma vez por ambiente, com senhas vindas do gerenciador de segredos.
-- Nenhuma senha é versionada aqui: os placeholders :'staff_password' etc. são
-- preenchidos por psql -v em execução manual autorizada.
--
-- Invariante que os testes verificam: todo login de runtime é NOBYPASSRLS,
-- não é owner do schema e não é superuser.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fisioflow_staff_login') THEN
    CREATE ROLE fisioflow_staff_login LOGIN NOBYPASSRLS IN ROLE app_staff_runtime;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fisioflow_patient_login') THEN
    CREATE ROLE fisioflow_patient_login LOGIN NOBYPASSRLS IN ROLE app_patient_runtime;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fisioflow_auth_login') THEN
    CREATE ROLE fisioflow_auth_login LOGIN NOBYPASSRLS IN ROLE app_auth_runtime;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fisioflow_jobs_login') THEN
    CREATE ROLE fisioflow_jobs_login LOGIN NOBYPASSRLS IN ROLE app_jobs_runtime;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fisioflow_migrator_login') THEN
    CREATE ROLE fisioflow_migrator_login LOGIN NOBYPASSRLS IN ROLE app_migrator;
  END IF;
END
$$;

ALTER ROLE fisioflow_staff_login WITH PASSWORD :'staff_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER ROLE fisioflow_patient_login WITH PASSWORD :'patient_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER ROLE fisioflow_auth_login WITH PASSWORD :'auth_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER ROLE fisioflow_jobs_login WITH PASSWORD :'jobs_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER ROLE fisioflow_migrator_login WITH PASSWORD :'migrator_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;

-- O migrator precisa poder assumir app_owner para o DDL da migration.
GRANT app_owner TO fisioflow_migrator_login;

-- Verificação imediata: qualquer login de runtime com BYPASSRLS aborta o script.
DO $$
DECLARE
  offending text;
BEGIN
  SELECT string_agg(rolname, ', ') INTO offending
  FROM pg_roles
  WHERE rolname LIKE 'fisioflow_%_login'
    AND (rolbypassrls OR rolsuper);

  IF offending IS NOT NULL THEN
    RAISE EXCEPTION 'logins com BYPASSRLS/SUPERUSER: %', offending;
  END IF;
END
$$;
