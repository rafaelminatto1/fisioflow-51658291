# Tokens de producao — FisioFlow R6a

Lista canonica de **secrets** (definidos via `wrangler secret put`) que o
Worker precisa em producao, com a justificativa de cada um.

> Todos os valores sao configurados por linha de comando (`wrangler secret put`)
> e ficam disponiveis em `env.<NOME>` no codigo. NAO coloquem estes valores em
> `[vars]` do `wrangler.toml` — vars sao publicos.

## 1. Obrigatorios

### `INTERNAL_TRIGGER_TOKEN`

- **Usado em**: `POST /api/visual-qa/trigger` (jobs internos de QA visual).
- **Tipo**: string opaca (>= 32 bytes randomicos; sugiro `openssl rand -hex 32`).
- **Rotacao**: a cada 90 dias.
- **Como gerar**:
  ```bash
  openssl rand -hex 32
  pnpm --filter @fisioflow/api exec wrangler secret put INTERNAL_TRIGGER_TOKEN --env production
  ```
- **Verificacao no startup**: `requireProductionToken('INTERNAL_TRIGGER_TOKEN', env)`.

### `NEON_API_KEY`

- **Usado em**: chamadas administrativas ao Neon API (provision de Data API,
  gestao de branches). Lido por `lib/dataApi/neonMcp.ts`.
- **Tipo**: API key do Neon (formato `napi_...`).
- **Rotacao**: a cada 180 dias (ou apos qualquer incidente).
- **Origem**: Neon Console -> Account Settings -> API Keys.
- **Cuidado**: este token da' poder total sobre o projeto Neon. Mantenha
  escopo minimo possivel (um unico projeto).

### `SUPERVISOR_MFA_SECRET`

- **Usado em**: gerar codigos TOTP para o painel `/api/supervisor/*`.
- **Tipo**: base32 (>= 26 chars; sugerido `openssl rand -base32 32`).
- **Rotacao**: a cada 180 dias.
- **Cuidado**: perder este secret invalida os TOTPs ja' emitidos. Avise os
  supervisores ANTES de rotacionar.

### `PATIENT_PORTAL_EMAIL_JWT`

- **Usado em**: jobs de magic-link do Portal do Paciente
  (`POST /portal/:slug/magic-link`).
- **Tipo**: segredo HMAC (>= 32 bytes randomicos; `openssl rand -hex 32`).
- **Rotacao**: **semanal automatica** via cron `CRON_PORTAL_TOKEN_ROTATION`
  (`0 3 * * 0`). Toda terca-feira anterior a rotacao, o job emite o novo
  valor e persiste; magic-links antigos continuam validos por 7 dias (TTL).
- **Cuidado**: rotacao automatica exige deploy previo de um worker que leia
  do KV (FISIOFLOW_CONFIG) e use como fallback se env estiver vazio.

## 2. Opcionais

### `HEALTH_MONITOR_PAGER_WEBHOOK`

- **Usado em**: `lib/observability/monitor.runHealthMonitor` para alertas
  criticos alem do ntfy (Padrao ja' cobre 99% dos casos).
- **Tipo**: URL completa (`https://...`).
- **Quando definir**: se voce quiser pager em PagerDuty / Opsgenie / Slack
  incoming webhook alem do canal ntfy principal.
- **Ausencia**: o monitor continua funcionando via ntfy. `getOptionalProductionToken`
  devolve `null` e o handler pula o envio.

## 3. Como aplicar todos de uma vez

```bash
# 1. Gere os 4 obrigatorios:
openssl rand -hex 32        # INTERNAL_TRIGGER_TOKEN
echo -n "napi_..."          # NEON_API_KEY (colar do Neon Console)
openssl rand -base32 32     # SUPERVISOR_MFA_SECRET
openssl rand -hex 32        # PATIENT_PORTAL_EMAIL_JWT

# 2. Aplique em staging primeiro:
for s in INTERNAL_TRIGGER_TOKEN NEON_API_KEY SUPERVISOR_MFA_SECRET PATIENT_PORTAL_EMAIL_JWT; do
  pnpm --filter @fisioflow/api exec wrangler secret put "$s" --env staging
done

# 3. Smoke test em staging (ver docs/operations/data-api-provision.md para o equivalente de secrets).

# 4. Aplique em producao (MESMA ordem):
for s in INTERNAL_TRIGGER_TOKEN NEON_API_KEY SUPERVISOR_MFA_SECRET PATIENT_PORTAL_EMAIL_JWT; do
  pnpm --filter @fisioflow/api exec wrangler secret put "$s" --env production
done

# 5. Opcional:
pnpm --filter @fisioflow/api exec wrangler secret put HEALTH_MONITOR_PAGER_WEBHOOK --env production
```

## 4. Como o codigo le os secrets

- `lib/secrets/production.ts` expoe:
  - `getProductionToken(name, env)` — retorna string ou throw.
  - `requireProductionToken(name, env)` — variante void, aborta o startup.
  - `getOptionalProductionToken(name, env)` — para opcionais; retorna `null`.
  - `redactToken(token)` — mascara para logs (4 + 4 + `…`).
  - `assertAllRequiredSecrets(env)` — valida os 4 obrigatorios de uma vez.
- Os NOMES estao exportados em `REQUIRED_PRODUCTION_SECRETS` e
  `OPTIONAL_PRODUCTION_SECRETS`. Use-os em vez de strings hardcoded
  para evitar drift entre este doc e o codigo.

## 5. Auditoria

Para listar os secrets ja' configurados em um ambiente:

```bash
pnpm --filter @fisioflow/api exec wrangler secret list --env production
```

A saida NAO mostra valores (apenas nomes). Compare com a lista deste doc
para detectar drift.