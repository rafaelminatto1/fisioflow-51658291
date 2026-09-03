# Cron schedule — FisioFlow R6a

Este documento descreve como **adicionar** os cron triggers do FisioFlow ao
`apps/api/wrangler.toml` de forma segura.

> A edicao do `wrangler.toml` e' manual e deliberada. O arquivo e' sensivel
> a bindings (`[[hyperdrive]]`, `[[r2_buckets]]`, `[[durable_objects.bindings]]`,
> `[exports.*]`, etc.) e uma unica chave mal colocada quebra o deploy inteiro.
> Por isso nao usamos patch automatico.

## 1. Origem da verdade

As expressoes cron vem de `apps/api/src/lib/observability/cronSchedule.ts`:

| Constante | Expressao | Cadencia |
|---|---|---|
| `CRON_HEALTH_MONITOR` | `*/5 * * * *` | A cada 5 minutos |
| `CRON_DATA_API_RECONCILE` | `0 */6 * * *` | A cada 6 horas |
| `CRON_PORTAL_TOKEN_ROTATION` | `0 3 * * 0` | Domingo 03:00 UTC |

Qualquer mudanca de cadencia **deve** partir do `.ts` (com type-check +
testes em `__tests__/cronSchedule.test.ts`) e ser replicada para o snippet e
para o `wrangler.toml`.

## 2. Snippet pronto para colar

O bloco a seguir esta' disponivel em
`apps/api/wrangler.toml.d/snippet-crons.txt`:

```toml
[triggers]
crons = ["*/5 * * * *", "0 */6 * * *", "0 3 * * 0"]
```

## 3. Como adicionar (passos manuais)

1. Abra `apps/api/wrangler.toml` no editor (NUNCA com sed automatizado).
2. Localize a secao `[env.production]` (ja' existe; ver linhas em torno de
   `name = "fisioflow-api"`).
3. Cole o bloco `[triggers]` acima **dentro** de `[env.production]`, em uma
   linha vazia propria, sem misturar com outras secoes `[[...]]`.
4. (Opcional) Repita dentro de `[env.staging]` se os jobs devem rodar
   tambem em staging.
5. Rode `pnpm --filter @fisioflow/api exec wrangler deploy --dry-run --env production`
   para validar que o wrangler aceitou a mudanca **antes** de subir.
6. Commit da mudanca no `wrangler.toml` (separado do codigo, para que o
   deploy seja atomico).
7. Deploy: `pnpm --filter @fisioflow/api deploy:staging` e depois
   `pnpm --filter @fisioflow/api deploy` (so' apos smoke test em staging).

## 4. Validacao pos-deploy

- No painel Cloudflare -> Workers & Pages -> fisioflow-api -> Triggers:
  os 3 crons devem aparecer listados com a proxima execucao.
- Em ~5 minutos apos o deploy, o health monitor deve comecar a gerar
  datapoints em `ANALYTICS` (tag `route=/api/health`).
- O reconciliador do Data API aparece nos logs como `cron=data-api-reconcile`.

## 5. Rollback

Remover o bloco `[triggers]` do `wrangler.toml` (ou comentar com `#`) e
redeployar. O Worker volta a nao ter triggers; handlers em
`apps/api/src/cron.ts` simplesmente nao sao chamados.

## 6. Por que nao automatizar

Historico: ja' aconteceu de um PR que mexia em `[vars]` quebrar o deploy
porque a chave seguinte (`[triggers]`) nao existia, e a IA inferiu errado a
localizacao. O time optou por tratar o `wrangler.toml` como **infraestrutura
declarativa revisada por humanos**, e manter as expressoes cron em codigo
TypeScript testado como a fonte da verdade.