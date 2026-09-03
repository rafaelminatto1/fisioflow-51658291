#!/usr/bin/env bash
#
# provision-data-api.sh
#
# Provisiona o Neon Data API para o branch de PRODUCAO do FisioFlow.
# Este script NAO deve ser executado por agentes automaticamente — ele faz
# mutacoes reais (POST em /api/data-api/provision + grants no Postgres).
#
# Pre-requisitos:
#   1. `.env.cloudflare.local` presente na raiz do monorepo com:
#         NEON_PROJECT_ID, NEON_BRANCH_ID_PRODUCTION, NEON_API_KEY
#         ADMIN_TEST_TOKEN  (opcional — ver passo 2)
#   2. `psql` no PATH (cliente Postgres 14+)
#   3. `neonctl` no PATH (passo 2 alternativo) e `neonctl auth login` feito
#   4. `DATABASE_URL` ou `HYPERDRIVE_URL` apontando para o branch de producao
#      (apenas para os psql de verificacao no fim)
#
# Uso:
#   bash scripts/provision-data-api.sh
#
# Saida:
#   - endpoint (URL do Data API provisionado)
#   - jwt      (token de acesso admin do Data API)
#   - dbId     (id do database Neon associado)
#   - resultado dos psql de verificacao (role + grants)
#
# Por que `cloudflare-env.sh` em vez de source direto: o .env.local tem
# aspas e espacos que quebram o source. O helper faz o parse correto e
# exporta tudo limpo via `exec`.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CF_ENV="$ROOT_DIR/scripts/cloudflare-env.sh"

if [[ ! -x "$CF_ENV" && ! -f "$CF_ENV" ]]; then
  echo "[provision-data-api] ERRO: $CF_ENV nao encontrado." >&2
  exit 2
fi

# Carrega o .env.cloudflare.local via wrapper do projeto e roda tudo dentro
# do subshell dele. Variaveis exportadas pelo wrapper ficam disponiveis aqui.
echo "[provision-data-api] carregando .env.cloudflare.local via $CF_ENV"
# shellcheck disable=SC1090
source "$CF_ENV"

# ---------- validacoes de pre-requisito ----------
: "${NEON_PROJECT_ID:?NEON_PROJECT_ID nao definido em .env.cloudflare.local}"
: "${NEON_BRANCH_ID_PRODUCTION:?NEON_BRANCH_ID_PRODUCTION nao definido em .env.cloudflare.local}"

API_BASE="${FISIOFLOW_API_BASE:-https://api-pro.moocafisio.com.br}"
PROVISION_URL="$API_BASE/api/data-api/provision"

# ---------- passo 2: obter JWT de admin ----------
if [[ -n "${ADMIN_TEST_TOKEN:-}" ]]; then
  echo "[provision-data-api] usando ADMIN_TEST_TOKEN do env"
  ADMIN_TOKEN="$ADMIN_TEST_TOKEN"
else
  if ! command -v neonctl >/dev/null 2>&1; then
    echo "[provision-data-api] ERRO: ADMIN_TEST_TOKEN ausente e 'neonctl' nao esta no PATH." >&2
    echo "  -> Defina ADMIN_TEST_TOKEN ou instale neonctl (npm i -g neonctl)." >&2
    exit 3
  fi
  echo "[provision-data-api] gerando JWT via 'neonctl auth jwt-issue'..."
  ADMIN_TOKEN="$(neonctl auth jwt-issue --project-id "$NEON_PROJECT_ID")"
fi

# ---------- passo 3: POST /api/data-api/provision ----------
echo "[provision-data-api] POST $PROVISION_URL"
RESPONSE_FILE="$(mktemp -t fisioflow-provision-XXXXXX.json)"
trap 'rm -f "$RESPONSE_FILE"' EXIT

HTTP_CODE="$(curl -sS -o "$RESPONSE_FILE" -w '%{http_code}' \
  -X POST "$PROVISION_URL" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  -H "Content-Type: application/json" \
  --data-raw '{}')"

if [[ "$HTTP_CODE" != "200" && "$HTTP_CODE" != "201" ]]; then
  echo "[provision-data-api] ERRO: provision retornou HTTP $HTTP_CODE" >&2
  cat "$RESPONSE_FILE" >&2
  exit 4
fi

# Extrai campos. Requeremos `jq`; se nao tiver, aborta com mensagem clara.
if ! command -v jq >/dev/null 2>&1; then
  echo "[provision-data-api] ERRO: 'jq' nao encontrado. Instale-o (apt: jq, brew: jq)." >&2
  cat "$RESPONSE_FILE" >&2
  exit 5
fi

ENDPOINT="$(jq -r '.endpoint // .data.endpoint // empty' "$RESPONSE_FILE")"
JWT="$(jq -r '.jwt // .data.jwt // empty' "$RESPONSE_FILE")"
DB_ID="$(jq -r '.dbId // .db_id // .data.dbId // .data.db_id // empty' "$RESPONSE_FILE")"

if [[ -z "$ENDPOINT" || -z "$JWT" || -z "$DB_ID" ]]; then
  echo "[provision-data-api] ERRO: resposta sem endpoint/jwt/dbId." >&2
  cat "$RESPONSE_FILE" >&2
  exit 6
fi

echo
echo "============================================================"
echo " Data API provisionado com sucesso"
echo "   endpoint : $ENDPOINT"
echo "   dbId     : $DB_ID"
echo "   jwt      : ${JWT:0:12}...${JWT: -6} (NUNCA logar inteiro)"
echo "============================================================"
echo

# ---------- passo 4: verificar role neon_data_api ----------
PSQL_URL="${HYPERDRIVE_URL:-$DATABASE_URL:-}"
if [[ -z "$PSQL_URL" ]]; then
  echo "[provision-data-api] AVISO: nem HYPERDRIVE_URL nem DATABASE_URL definidos — pulando psql." >&2
  echo "  -> Defina um deles no .env.cloudflare.local para rodar as verificacoes abaixo."
  exit 0
fi

echo "[provision-data-api] verificando role neon_data_api..."
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c \
  "SELECT 1 FROM pg_roles WHERE rolname='neon_data_api'"

echo
echo "[provision-data-api] verificando grants aplicados (5 primeiros):"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c \
  "SELECT grantee, privilege_type FROM information_schema.role_table_grants WHERE grantee='neon_data_api' LIMIT 5"

echo
echo "[provision-data-api] OK."