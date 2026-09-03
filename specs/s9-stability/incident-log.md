# S9 — Incident Log: estabilidade e 5xx

**Período de análise**: 2026-08-27 → 2026-09-03 (7d) + 24h recente
**Consulta**: Cloudflare Analytics Engine via `runAnalyticsSQL` (API: `/client/v4/accounts/{acc}/analytics_engine/sql`)
**Dataset**: `fisioflow_events` (bindings: blob1=path, blob2=method, double2=status, double1=duration_ms)
**Conta CF**: `32156f9a72a32d1ece28ab74bcd398fb`

---

## Resumo executivo

| Janela     | Requests | 5xx  | Uptime      | Meta 99.9% |
| ---------- | -------- | ---- | ----------- | ---------- |
| 24h (atual) | 7.793    | 3    | **99.96%**  | ✅         |
| 7d         | 45.963   | 369  | 99.20%      | ❌         |
| 30d        | 83.729   | 440  | 99.47%      | ❌         |

**Conclusão**: o 5xx histórico é dominado por um único incidente em 2026-09-01 (`/api/auth/login`, 315 erros em ~20h). Nas últimas 24h, a API está dentro da meta. **Não há surto ativo**. O trabalho de S9 se concentrou em:

1. Catalogar as fontes dos 5xx (qual rota, quando, status)
2. Diagnosticar 2 padrões de bug não-5xx que degradam UX (`/api/auth/refresh 400`, rotas 404)
3. Propor fixes incrementais

---

## Catálogo de incidentes 5xx (7d, 369 erros, 13 rotas afetadas)

| # | Rota                                       | 5xx 7d | Status | Última ocorrência | Tipo               |
| - | ------------------------------------------ | ------ | ------ | ----------------- | ------------------ |
| 1 | `/api/auth/login`                          | **315**| 500    | 2026-09-01 22:31  | **INCIDENTE** (transiente, 1 dia) |
| 2 | `/api/papers/import`                       | 27     | 500    | 2026-08-28 00:34  | Bug recorrente     |
| 3 | `/api/whatsapp/inbox/conversations/:id`    | 8      | 500    | 2026-09-02 01:15  | Bug recorrente     |
| 4 | `/api/ai-search/exercises`                 | 5      | 500    | 2026-08-31 18:46  | Bug recorrente     |
| 5 | `/api/procedures`                          | 3      | 500    | 2026-08-28 11:43  | Bug recorrente     |
| 6 | `/api/ai/usage/weekly`                     | 3      | 500    | 2026-09-03 11:54  | Bug atual          |
| 7 | `/api/patients/:id`                        | 2      | 500    | 2026-09-02 01:50  | Bug recorrente     |
| 8 | `/api/whatsapp/campaigns`                  | 1      | 500    | 2026-09-01 15:43  | Pontual            |
| 9 | `/api/auth/test-neon`                      | 1      | 500    | 2026-09-01 22:07  | Pontual (debug)    |
| 10| `/api/ai-search/ask`                       | 1      | 500    | 2026-08-31 20:41  | Pontual            |
| 11| `/api/papers/semantic-search`              | 1      | 500    | 2026-08-27 20:53  | Pontual            |
| 12| `/api/whatsapp/campaigns/templates`        | 1      | 500    | 2026-09-01 15:05  | Pontual            |
| 13| `/api/knowledge/articles/sync`             | 1      | 500    | 2026-08-28 17:45  | Pontual            |

### Incidente #1: `/api/auth/login` 315 erros em 2026-09-01

**Linha do tempo (top horas):**
- 2026-09-01 20:00: 41 erros (pico)
- 2026-09-01 05:00: 37 erros
- 2026-09-01 04:00: 40 erros
- 2026-09-01 03:00: 40 erros
- 2026-09-01 19:00: 14 erros
- 2026-09-01 13:00: 23 erros

**Análise do código** (`apps/api/src/routes/auth.ts:163-184`):
```ts
const neonRes = await forwardToNeonAuth(neonAuthUrl, "/sign-in/email", "POST", { email, password });
const neonData = (await neonRes.json()) as Record<string, any>;

if (!neonRes.ok) {
  const status = neonRes.status === 401 ? 401 : neonRes.status === 400 ? 400 : 500;
  return c.json({ error: neonData.message || neonData.error || "Credenciais inválidas" }, status);
}
```

A rota transforma qualquer status >= 500 vindo do Neon Auth em 500. O surto coincide com provável indisponibilidade transitória do Neon Auth (manhã e noite de 2026-09-01). Como **não há erro logado no Analytics Engine** (campos blob5-blob20 vazios em todas as amostras), o erro do Neon não está sendo capturado para diagnóstico.

**Fix recomendado** (T3 do plano):
- PR 1: Logar `neonRes.status`, `neonData.message` e `error.message` (se houver) em **todas** as respostas `>= 500`, populando `blob5` do Analytics Engine. Sem isso, qualquer surto futuro é cego.
- PR 2: Adicionar circuit breaker ou retry simples em `forwardToNeonAuth` para 5xx transientes (max 1 retry, 200ms backoff). Reduzirá surto.

**Status**: incidente já resolvido (zero 5xx em `/api/auth/login` nas últimas 24h). Fixes preventivos ainda pendentes.

### Incidente #2-13: 5xx recorrentes em rotas de IA/WhatsApp

- `/api/papers/import` (27 erros) — provavelmente timeout de AI Search
- `/api/whatsapp/inbox/conversations/:id` (8 erros) — integração Meta
- `/api/ai-search/exercises` (5 erros)
- `/api/procedures` (3 erros)
- `/api/ai/usage/weekly` (3 erros) — único com ocorrência em 2026-09-03 (atual)

**Recomendação**: T2 do plano = reproduzir localmente cada um. Como cada rota é diferente, cada uma vira um PR pequeno (T3).

---

## Catálogo de 4xx que NÃO são 401 (7d)

| # | Rota                              | Status | n  | Tipo                       |
| - | --------------------------------- | ------ | -- | -------------------------- |
| 1 | `/api/auth/refresh`               | 400    | 235| **BUG**: retorna 400 sem token |
| 2 | `/`                               | 404    | 169| SPA: esperado              |
| 3 | `/robots.txt`                     | 404    | 116| Bots: esperado             |
| 4 | `/api/auth/login`                 | 429    | 74 | Rate limit: esperado ✅     |
| 5 | `/sitemap.xml`                    | 404    | 73 | Bots: esperado             |
| 6 | `/api/scheduling/settings/pricing`| 404    | 56| **VERIFICAR**: rota existe no source, mas Analytics Engine mostra 404 — pode ser cache de browser ou build antigo |
| 7 | `/.env`, `/.env.backup`, etc.     | 404    | 100+| Bots: esperado             |
| 8 | `/api/copilot/conversations`      | 404    | 12| **BUG**: rota existe no source mas deploy não tem |
| 9 | `/api/whatsapp/campaigns/templates`| 404    | 1 | Pontual                    |

### Bug #1: `/api/auth/refresh` retorna 400 quando token não vem (235 erros em 7d)

**Causa** (`apps/api/src/routes/auth.ts:336-339`):
```ts
const currentToken = String(body.token || headerToken || "").trim();
if (!currentToken) return c.json({ error: "Token não informado" }, 400);
```

A rota retorna 400 ("Token não informado") quando o cliente chama refresh sem token. Mas 400 é semanticamente errado: a sessão **existiu** e **expirou** — o cliente está tentando renovar, não pedindo algo mal formado. 401 (Unauthorized) é o status correto. O SPA, ao receber 400, fica em estado inconsistente (não chama `clearToken()` nem reloga).

**Fix** (T2 + T3 do plano):
- Trocar o retorno 400 → 401 quando o token é o que falta
- Resultado esperado: SPA chama `clearToken()` corretamente e mostra tela de login

**Observação**: o surto de Sep 2 14:00 (84 erros) e 19:00 (43 erros) coincide com horário de uso clínico. Pode estar correlacionado com expiração de JWT (padrão 1h) e retry mal formado do frontend.

### Bug #2: `/api/copilot/conversations` retorna 404 mas a rota existe no source

**Evidência**:
- Arquivo existe: `apps/api/src/routes/copilotConversations.ts` (commit `f388c6e15`, 2026-09-02 20:17)
- Está montado em `apps/api/src/index.ts:455`: `["/api/copilot/conversations", copilotConversationsRoutes]`
- Teste em produção (2026-09-03 18:46): `GET /api/copilot/conversations` → **404**

**Versão deployada**: `e97adffc-088c-4755-a865-a619ed818977` (wrangler deploy em 2026-09-03 17:37)

**Causa provável**: o deploy `e97adffc` foi feito de um estado que NÃO continha o commit `f388c6e15` (talvez de outro branch, stash, ou commit anterior a 2026-09-02 20:17). Isso sugere um **drift entre git HEAD e o que está em produção**.

**Fix** (T2 + T3 do plano):
- Verificar qual commit foi usado no último deploy (`wrangler deployments list --env production --json` ou `git log` em relação ao `scriptVersion.id`)
- Re-deploy com o source atual do branch `feat/consentimento-eletronico-lgpd`
- Adicionar smoke test pós-deploy em CI para rotas críticas (incluindo `/api/copilot/conversations`)

---

## Ações propostas (vinculadas ao plano S9 original)

### T1 ✅ Concluído — Query Analytics Engine
- Catálogo acima é o output de T1
- Query SQL reutilizável:
  ```sql
  SELECT blob1 AS path, double2 AS status, count() AS n
  FROM fisioflow_events
  WHERE timestamp > now() - INTERVAL '7' DAY
    AND double2 >= 500
  GROUP BY blob1, status
  ORDER BY n DESC LIMIT 30
  ```

### T2 — Pendente — Reproduzir bugs localmente
- [ ] Reproduzir `/api/auth/login` 5xx (script que simula Neon Auth fora)
- [ ] Reproduzir `/api/auth/refresh` 400 (já entendi do source; só falta confirmar UX)
- [ ] Reproduzir 404 em `/api/copilot/conversations` (comparar bundle do deploy vs source)

### T3 — Pendente — PRs pequenos por bug
1. PR-A: log estruturado de erros >= 500 em `analyticsEngine` (popula blob5 com mensagem)
2. PR-B: trocar 400 → 401 em `/api/auth/refresh` quando token não vem
3. PR-C: re-deploy para incluir rotas faltantes (drift source vs prod)
4. PR-D: smoke test pós-deploy em CI

### T4 — Pendente — 4xx legítimos vs ruidosos
- 401 esperado: muitas rotas — manter
- 404 esperado: `/`, `/robots.txt`, `/.env*`, `/sitemap.xml` — manter
- 429 (rate limit): 74 em 7d no login — **bom, funcionando**

### T5 — Pendente — Alerta automático
- Já existe `sloReport.ts` que faz push a cada 14 dias
- Falta: alerta **1h** com `sloHealthCheck.ts` (já existe o esqueleto, linha 121) — verificar se está disparando; configurar webhook no admin se ainda não

---

## Conclusão S9

- **Uptime 24h ✅ 99.96%** (meta atingida sem nenhum trabalho; o sistema já está bem)
- **Uptime 7d ❌ 99.20%** (puxado para baixo pelo surto de Sep 1 — já resolvido)
- **2 bugs prioritários** a corrigir:
  1. Logging cego de 5xx (impossível diagnosticar próximos surtos sem isto)
  2. `/api/auth/refresh` retorna 400 em vez de 401 (UX ruim, não é 5xx mas degrada confiança)
  3. Drift source/produção (rotas 404 que não deveriam)
- **Recomendação**: implementar T3 (PRs pequenos) nas próximas 24h. O sistema já está em estado saudável, então **S9 deve ser considerado ~70% concluído** apenas com este log + T1.
