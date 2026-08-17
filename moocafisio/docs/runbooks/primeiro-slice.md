# Runbook — primeiro slice

## O que existe hoje

Fatia vertical: **login → agenda da clínica inteira → lista paginada de pacientes → detalhe read-only**, com RLS real e testes de isolamento entre organizações.

Decisões que governam este slice: DEC-020 (visibilidade financeira por cargo), DEC-022 (sem seleção de clínica), DEC-031 (agenda no primeiro slice), DEC-032 (o projeto vive em `moocafisio/`, subpasta do repositório legado).

## Desenvolvimento

```bash
pnpm install
```

```bash
pnpm -r run typecheck
```

```bash
pnpm -r run test
```

Gates de política, que rodam sem banco e sem dependências:

```bash
node tooling/scripts/greenfield-scan.mjs && node tooling/scripts/exclusions-scan.mjs
```

## Testes de isolamento (a prova de RLS)

São a razão de ser do slice e **não rodam sem um Postgres real**. Sem as três variáveis abaixo eles são pulados explicitamente — nunca passam em silêncio.

Suba o Postgres local:

```bash
docker compose -f infra/neon/docker-compose.test.yml up -d
```

Exporte as senhas locais no shell — elas nunca são versionadas, e o gate
greenfield falha se alguma connection string com credencial for commitada:

```bash
export PGADMIN_DSN="postgresql://moocafisio_admin:$LOCAL_ADMIN_PASSWORD@127.0.0.1:55432/moocafisio_test"
```

Crie os logins de runtime uma vez:

```bash
psql "$PGADMIN_DSN" -v staff_password="$LOCAL_STAFF_PASSWORD" -v patient_password="$LOCAL_PATIENT_PASSWORD" -v auth_password="$LOCAL_AUTH_PASSWORD" -v jobs_password="$LOCAL_JOBS_PASSWORD" -v migrator_password="$LOCAL_MIGRATOR_PASSWORD" -f infra/neon/bootstrap-roles.sql
```

> O bootstrap depende das capability roles, criadas pela migration. Na primeira
> execução, aplique a migration antes: os testes fazem isso sozinhos, então
> basta rodar a suíte uma vez com as variáveis definidas e repetir o bootstrap.

Rode a suíte apontando para os logins de runtime:

```bash
TEST_DB_ADMIN_URL="$PGADMIN_DSN" TEST_DB_STAFF_URL="postgresql://fisioflow_staff_login:$LOCAL_STAFF_PASSWORD@127.0.0.1:55432/moocafisio_test" TEST_DB_AUTH_URL="postgresql://fisioflow_auth_login:$LOCAL_AUTH_PASSWORD@127.0.0.1:55432/moocafisio_test" pnpm --filter @moocafisio/api run test
```

O primeiro teste da suíte verifica que o login usado **não** é owner, **não** é superuser e **não** tem `BYPASSRLS`. Se essa asserção falhar, todas as outras perdem o valor — teste rodado como owner não prova isolamento nenhum.

## Migrations

Ledger único em `packages/db/migrations/`, numeração sequencial, nunca reescrito depois de aplicado. Correção é sempre um novo número.

- `0001_foundation.up.sql` — schema `app`, RLS forçado, agenda, outbox, auditoria
- `0001_foundation.down.sql` — **destrutivo** (`DROP SCHEMA app CASCADE`). Só aceitável enquanto o ambiente tiver apenas fixtures sintéticas. Depois do primeiro dado real, rollback vira restore por PITR, não este script.

O DDL roda como `app_owner`; quem executa é o login de migrator. Segredos nunca nascem em migration.

## Antes do primeiro dado real

Bloqueiam a entrada de qualquer dado real (DEC-016 e `product-manifest.json.dataPolicy`):

- PITR e backup do Neon ativos;
- versionamento e lifecycle do R2 ativos;
- restore drill integrado aprovado (Postgres + objetos + auditoria, com hashes reconciliados);
- RLS e permissions validados com os logins reais;
- runbooks de consentimento, retenção e incidente aprovados;
- seeds sintéticos identificados e removidos do ambiente que receberá dado real.

## Fronteiras

- `apps/*` importam `packages/*`; pacotes nunca importam apps.
- O Worker web não recebe binding de banco, R2 clínico nem segredo da API.
- `packages/db` exporta por subpath (`/runtime`, `/modules/*`); o root não exporta tabela nem query interna.
- Acesso ao banco só acontece na API. Nenhum app recebe connection string.
- Cada pacote tem `vitest.config.ts` com `root` próprio — sem isso a suíte sobe a árvore e roda os testes do repositório legado.
