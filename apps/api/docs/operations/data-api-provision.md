# Provisionamento do Neon Data API — FisioFlow R6a

Documenta como provisionar (idempotentemente) o **Neon Data API** para o
branch de producao do FisioFlow, e como verificar que a role `neon_data_api`
e os grants foram aplicados corretamente.

## Quando rodar

- **Bootstrap inicial** (uma vez por branch de producao).
- Apos qualquer mudanca no schema que afete tabelas expostas ao Data API
  (o provisionamento recria a role e os grants quando o MCP `provision_neon_data_api`
  detecta inconsistencia).
- Apos um incidente em que a role `neon_data_api` foi removida por engano.

## Pre-requisitos

1. `bash`, `curl`, `jq`, `psql` no PATH.
2. `neonctl` no PATH (somente se voce NAO tiver `ADMIN_TEST_TOKEN`).
3. `.env.cloudflare.local` na raiz do monorepo contendo:

   | Variavel | Descricao |
   |---|---|
   | `NEON_PROJECT_ID` | ID do projeto Neon (ex.: `purple-union-72678311`) |
   | `NEON_BRANCH_ID_PRODUCTION` | ID do branch de producao (ex.: `br-dawn-block-acf1bzzv`) |
   | `NEON_API_KEY` | API key do Neon (tambem lida pelo MCP Neon; nao e' usada pelo script em si, mas precisa existir para o endpoint admin validar) |
   | `ADMIN_TEST_TOKEN` | (opcional) JWT de admin para chamar `POST /api/data-api/provision`. Se ausente, o script gera via `neonctl auth jwt-issue` |
   | `HYPERDRIVE_URL` **ou** `DATABASE_URL` | Conexao Postgres direta ao branch (apenas para os `psql` de verificacao) |
   | `FISIOFLOW_API_BASE` | (opcional) Default `https://api-pro.moocafisio.com.br` |

4. (Alternativa) `ADMIN_TEST_TOKEN` ja' configurado como secret do Worker:
   `wrangler secret list --env production | grep ADMIN_TEST_TOKEN`. Se estiver
   la', promova para o `.env.cloudflare.local` **apenas para a duracao deste
   script**; depois remova (o token tem vida curta).

## Como executar

A partir da raiz do monorepo:

```bash
bash scripts/provision-data-api.sh
```

O script faz, em ordem:

1. Carrega `.env.cloudflare.local` via `scripts/cloudflare-env.sh` (faz parse
   seguro de aspas/espacos e exporta limpo).
2. Resolve o JWT de admin: usa `$ADMIN_TEST_TOKEN` se existir; senao executa
   `neonctl auth jwt-issue --project-id "$NEON_PROJECT_ID"`.
3. `curl -X POST $FISIOFLOW_API_BASE/api/data-api/provision` com
   `Authorization: Bearer <jwt>` e corpo `{}`.
4. Extrai `endpoint`, `jwt`, `dbId` da resposta via `jq` e imprime em formato
   legivel (com o JWT mascarado).
5. Roda dois `psql` de verificacao:

   ```sql
   SELECT 1 FROM pg_roles WHERE rolname='neon_data_api';
   ```

   ```sql
   SELECT grantee, privilege_type
     FROM information_schema.role_table_grants
    WHERE grantee='neon_data_api'
    LIMIT 5;
   ```

   Ambos devem retornar 1 linha e 5 grants respectivamente. Grants ausentes
   indicam que o provisionamento ficou parcial — repita o script (e' idempotente).

## Saida esperada

```
[provision-data-api] carregando .env.cloudflare.local via ...
[provision-data-api] POST https://api-pro.moocafisio.com.br/api/data-api/provision
============================================================
 Data API provisionado com sucesso
   endpoint : https://ep-...apirest.sa-east-1.aws.neon.tech/neondb/rest/v1
   dbId     : neondb
   jwt      : eyJhbGciOi...bcD9s (NUNCA logar inteiro)
============================================================
[provision-data-api] verificando role neon_data_api...
 ?column?
----------
        1
(1 row)

[provision-data-api] verificando grants aplicados (5 primeiros):
   grantee      | privilege_type
----------------+----------------
 neon_data_api  | SELECT
 ...
(5 rows)
```

## Codigos de saida

| Codigo | Significado |
|---|---|
| 0 | Sucesso total (provision + verificacoes) |
| 2 | `cloudflare-env.sh` nao encontrado |
| 3 | `ADMIN_TEST_TOKEN` ausente e `neonctl` indisponivel |
| 4 | `POST /provision` retornou HTTP != 200/201 |
| 5 | `jq` nao encontrado |
| 6 | resposta sem `endpoint`/`jwt`/`dbId` |

## NAO commitar

- `ADMIN_TEST_TOKEN` mesmo que efemero.
- O JWT impresso na tela — copiar para lugar seguro (1Password / Bitwarden)
  e revogar no proximo ciclo.

## Quando NAO executar

- Em staging, a menos que voce queira replicar o setup. O branch de staging
  tem `NEON_BRANCH_ID_STAGING` e um Data API separado; adapte o `curl` se
  for o caso.
- Em CI automatizado: o script NAO foi feito para ser idempotente contra
  concorrencia (varias execucoes simultaneas podem gerar 409 do MCP Neon).