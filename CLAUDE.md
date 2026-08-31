# FisioFlow — Convenções para agentes

## Stack canônica

- Neon Postgres 17 + Hyperdrive + Drizzle ORM (Worker via `pg`)
- Cloudflare Workers (Hono) — `apps/api/`, `compatibility_date = 2026-06-06`
- React 19.2 + Vite 8.0.13 + Tailwind v4 + Shadcn/Radix — `src/` (dashboard) + `apps/web/`
- Auth: Neon Auth (JWT, JWKS); logout via POST `/sign-out` (não `keepalive`)
- 100% Cloudflare + Neon — Firebase removido completamente

## Workflow Spec-Driven (Spec Kit instalado)

Qualquer feature > 3 tasks:

1. Cria `specs/<slug>/spec.md` (user stories P1/P2/P3 + acceptance scenarios)
2. `specs/<slug>/plan.md` (technical context + Constitution Check)
3. `specs/<slug>/tasks.md` (tasks T0xx por user story)
4. Constitution em `.specify/memory/constitution.md` — gates obrigatórios

## Documentação atualizada (fetchar quando precisar)

- `https://developers.cloudflare.com/changelog/llms.txt` — índice changelog Cloudflare
- `https://developers.cloudflare.com/workers/llms.txt` — Workers API
- `https://developers.cloudflare.com/agents/llms.txt` — Agents SDK
- `https://developers.cloudflare.com/r2/llms.txt` — R2 storage + SQL
- `https://neon.com/docs/llms.txt` — Neon docs
- `https://developers.cloudflare.com/agent-setup/prompt.md` — Cloudflare agent setup

## MCP servers configurados

- `Neon` — MCP oficial; usar para SQL + branches + Data API provisioning
- `context7` — fetchar docs de libs/frameworks (preferir sobre web search)
- `exa` + `brave` — web search com snippets
- `chrome-devtools` — inspeção de UI quando necessário
- TODO: `cloudflare` MCP (`claude mcp add cloudflare --transport http https://mcp.cloudflare.com/sse`)

## Convenções de código

- TypeScript strict; sem comentários supérfluos
- Português (PT-BR) em UI
- Sem glassmorphism (sem backdrop-blur/transparências) — superfícies sólidas
- Tests: Vitest + Testing Library; Playwright p/ E2E
- RLS pattern: `current_setting('app.org_id', true)` para Worker; `current_setting('request.jwt.claim.sub', true)` para Data API

## Áreas críticas

- `apps/api/src/lib/workersAi.ts` — registry centralizado de modelos AI (não hardcode strings `@cf/...`)
- `apps/api/migrations/` — usar próximo número sequencial; sempre criar `.down.sql` se destrutivo
- Cloudflare AI deprecações: ver `DEPRECATED_MODELS_2026_05_30` em `workersAi.ts`
- Data API CORS: `server_cors_allowed_origins` (CSV) via PATCH `/projects/.../data-api/{db}`

## Arquitetura IA (Cloudflare AI Gateway Nativo)

### Provider Unificado
- **Arquivo**: `apps/api/src/lib/ai/providers/cloudflareGateway.ts`
- **Endpoint**: `https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/v1/chat/completions`
- **Auth**: `CF_API_TOKEN` (secret) + `CF_ACCOUNT_ID` (var)
- **Headers**: `cf-aig-cache-ttl`, `cf-aig-skip-cache`, `cf-aig-metadata` (orgId, taskType)

### Model Registry
- **Workers AI (Free)**: `apps/api/src/lib/workersAi.ts` → `WORKERS_AI_MODELS`
  - GLM-5.3 Flash (multimodal), Kimi K2.7 Code, DeepSeek V4, GPT-OSS, Qwen 3.8, Llama 3.3/3.1/4, GLM-5.2, Whisper, BGE-M3
- **Frontier via Gateway (Pay-per-token)**: `apps/api/src/lib/ai/modelRegistry.ts` → `MODEL_DEFINITIONS`
  - `openai/gpt-5-mini`, `google/gemini-3.5-flash`, `anthropic/claude-sonnet-5`
- **Deprecados**: `DEPRECATED_MODELS_2026_05_30` em `workersAi.ts`

### Roteamento Inteligente (AIRouter)
- **Arquivo**: `apps/api/src/lib/ai/aiRouter.ts`
- **Complexidade baixa** → Workers AI free (`llama-3.1-8b-fast`)
- **Complexidade média** → Workers AI free (`glm-5.3-flash` multimodal)
- **Complexidade alta** → Frontier via Gateway (`gpt-5-mini`, `gemini-3.5-flash`, `claude-sonnet-5`)
- **Visão**: default `glm-5.3-flash` (free), fallback `gemini-3.5-flash`
- **Budget**: `AI_DAILY_BUDGET_BRL` (default 50 BRL/dia)

### Workers AI Binding
- `env.AI` no `wrangler.toml` → roteado via Cloudflare AI Gateway nativo
- Ganha: cache edge, rate limiting, guardrails, unified billing
- Secrets: `CF_API_TOKEN`, `CF_ACCOUNT_ID` (prod + staging)

### Observabilidade
- **Dashboard nativo**: AI Gateway → métricas por modelo/org, custos, latência, erros
- **Analytics Engine**: `fisioflow_events` + `fisioflow_ai_usage` (relatórios custom)
- **Alertas**: spend > 80%, rate limit hits

### Limpeza
- `apps/ai-gateway/` removido (gateway custom legado)
- `MONITOR_AI_GATEWAY_URL` aponta para health check nativo do Cloudflare AI Gateway
