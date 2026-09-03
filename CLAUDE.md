# FisioFlow — Convenções para agentes

## Stack canônica

- Neon Postgres 17 + Hyperdrive + Drizzle ORM (Worker via `pg`)
- Cloudflare Workers (Hono) — `apps/api/`, `compatibility_date = 2026-06-06`
- React 19.2 + Vite 8.0.13 + Tailwind v4 + Shadcn/Radix — `src/` (dashboard) + `apps/web/`
- Auth: Neon Auth (JWT, JWKS); logout via POST `/sign-out` (não `keepalive`)
- 100% Cloudflare + Neon — Firebase removido completamente

### Onde construir: `src/`

O app em produção é `src/` (servido por `apps/web`, ~2.400 arquivos). É ele que
atende `moocafisio.com.br`.

`moocafisio/` é um recomeço em estágio inicial (~13 arquivos, "primeiro slice
vertical", sem wiki). O `vite.config.ts` dele chama o repositório externo de
"legado", o que já causou trabalho duplicado — a mesma trava de placeholder do
Neon Auth foi escrita duas vezes, em cada app.

**Toda feature nova vai em `src/`** até que exista um plano escrito de migração
com data. Enquanto isso, não replique correções no `moocafisio/`.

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

### Typecheck: `tsc -p tsconfig.json` NÃO verifica nada

O `tsconfig.json` da raiz é solution-style (`"files": []` + `references`). Rodar
`npx tsc --noEmit -p tsconfig.json` sai com **0 erros checando 0 arquivos** —
confirme com `--listFilesOnly`. É um falso verde: já levou a reportar "tsc
limpo" em cima de código que nunca foi verificado.

Use um destes:

```bash
pnpm type-check                              # tsc -p apps/web/tsconfig.app.json
node scripts/typecheck-ratchet.mjs           # compara com typecheck-baseline.json
node scripts/typecheck-ratchet.mjs --update  # trava um ganho; commite o baseline
```

O frontend tem ~3.4k erros de tipo herdados, então "0 erros" não é a meta: o
gate é o **ratchet**, que só falha se o número SUBIR. Baixou? Rode `--update` e
commite o baseline, senão o ganho não fica travado.

Nem todo arquivo está no escopo do `tsconfig.app.json` — `ExerciseLibrary.tsx`
ficou de fora e acumulou `<X />` e `<FileText />` usados sem import, que são
ReferenceError em runtime e nenhum typecheck pegaria.

## Áreas críticas

- `apps/api/src/lib/workersAi.ts` — registry centralizado de modelos AI (não hardcode strings `@cf/...`)
- `apps/api/migrations/` — usar próximo número sequencial; sempre criar `.down.sql` se destrutivo
- Cloudflare AI deprecações: ver `DEPRECATED_MODELS_2026_05_30` em `workersAi.ts`
- Data API CORS: `server_cors_allowed_origins` (CSV) via PATCH `/projects/.../data-api/{db}`
