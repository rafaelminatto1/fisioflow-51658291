# Plano: Deploy de Produção + Release D (R4b) — Browser Run, Portais Externos, QA Visual, Radar, Fábrica de Documentos

## Goal

Concluir em uma única execução: (1) promover o que está em staging para produção sem regressão e (2) implementar o **Release D** do `specs/ai-agent-platform/tasks.md` (Browser Run, External Portals com Live View, Visual QA, Scientific Radar, Evidence-to-Protocol) sobre as bases existentes — sem escopo para Release E (Portal do paciente via Data API), que fica para a próxima rodada.

## Contexto atual e premissas

- Working tree em `feat/consentimento-eletronico-lgpd` no commit `f388c6e15` (R4 concluído em staging na versão `8d87f2da-b53c-40d1-b57e-7d450ab0e067`).
- Migrations 0209–0211 já aplicadas no Neon de produção (`approval_requests`, `copilot_conversations`, `copilot_messages`, `agent_sessions`, `agent_messages`, `agent_tool_calls`) — **nenhuma migration nova é estritamente exigida para o Deploy de Produção**.
- `apps/api/wrangler.toml` tem binding `[browser] binding = "BROWSER"` (linha 290) e `ai_search instance_name = "fisioflow-rag"` em todos os ambientes. **Conferido** — não precisa de provisionamento adicional.
- O `package.json` da raiz já tem `deploy:production`, `predeploy:workers`, `smoke:production`. **Usar esses comandos — não criar novos.**
- `apps/api/wrangler.test.toml` existe mas é para `collab-test-worker`, não para o `VisualQAWorkflow`. O `VisualQAWorkflow` deve ser uma classe Worker real, não Worker isolado.
- `wrangler deploy` falha em 04/08/2026 se `workers_dev` estiver ligado em produção e em 27/08/2026 staging herdar rotas de produção. Os dois já foram corrigidos. **Não tocar** no `wrangler.toml` raiz.
- A spec `specs/ai-agent-platform/tasks.md` lista T301–T313 (Release D) e T401–T418 (Release E). Apenas D entra no escopo.
- A `index.ts` da API tem padrão de registro `app.route("/api/...", router)`. **Seguir exatamente o mesmo padrão** para as novas rotas.
- Toda rota deve usar `requireAuth` de `apps/api/src/lib/auth.ts`. Toda tabela nova precisa de RLS via `withOrganizationPolicy('nome', table.organizationId)`. Toda alteração em `src/` precisa ter o `oxlint` limpo.

## Arquitetura proposta

1. **Deploy de produção** é um wrapper sobre os scripts existentes — zero código novo, apenas orquestração sequencial com gates verificáveis.
2. **Browser Run** fica isolado em `apps/api/src/lib/browser-run/` com três módulos: `client.ts` (wrapper do binding `BROWSER` com Puppeteer/Playwright-Core opcional), `qa.ts` (orquestrador de capturas e diff visual) e `documentFactory.ts` (geração de PDF a partir de HTML+CSS).
3. **External Portals** ficam em `apps/api/src/workflows/externalPortal.ts` (Workflow Cloudflare) + `apps/api/src/agents/subagents/ExternalPortalAgent.ts` (sub-agente) + `apps/api/src/routes/externalPortals.ts` (CRUD de portais e início de execuções).
4. **Visual QA** é `apps/api/src/workflows/visualQA.ts` (Workflow disparado por deploy) + migration 0212 `qa_audit_runs` / `qa_audit_findings` + `apps/api/src/routes/visualQA.ts` (consulta) + UI `src/features/admin/pages/VisualQAHistoryPage.tsx`.
5. **Scientific Radar** é `apps/api/src/agents/subagents/ScientificAgent.ts` + `apps/api/src/workflows/scientificRadar.ts` + `apps/api/src/routes/scientificRadar.ts` + UI `src/features/wiki/pages/RadarPage.tsx`.
6. **Evidence-to-Protocol** é `apps/api/src/workflows/evidenceToProtocol.ts` + `apps/api/src/routes/evidenceToProtocol.ts` + UI `src/features/wiki/pages/ProtocolBuilderPage.tsx`.
7. **Shared com R4**: cada tool que toca dados clínicos (R4) ou portais (R4b) deve reaproveitar `approvalService` (criado no R4) e nunca escrever sem aprovação.

---

## Etapas

### Fase 0 — Pré-checks de deploy

**0.1. Confirmar tree limpo**

```bash
git status --short
```

Resultado esperado: sem untracked críticos além de `.hermes/`, `apps/api/migrations/0212_*.sql` (criado nesta fase). Se houver arquivos modificados não relacionados, faça `git stash push -u -m "WIP r4b deploy"` antes de prosseguir.

**0.2. Validar tipos e lint de tudo que vai para produção**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
NODE_OPTIONS='--max-old-space-size=4096' pnpm --filter @fisioflow/api type-check
npx pnpm --filter @fisioflow/api run lint
```

Resultado esperado: ambos `exit 0` sem erros (o `oxlint` é silencioso em sucesso). O type-check do `fisioflow-web` continua com a dívida legada; NÃO corrigir nada do legado aqui.

**0.3. Rodar a suite de testes do R4**

```bash
npx pnpm --filter @fisioflow/api exec vitest run src/lib/copilot/__tests__ src/routes/__tests__/copilotApprovals.test.ts src/hooks/__tests__/useCopilotConversation.test.tsx src/components/ai/__tests__/ActionDiffModal.test.tsx
```

Resultado esperado: todos os 4+ arquivos passando. Se algum teste falhar, **NÃO** prosseguir para o deploy — o release está quebrado.

---

### Fase 1 — Deploy de produção

> Cada passo abaixo é a única ação autorizada contra o ambiente remoto. Tudo que vem antes (Fase 0) garante que o artefato é idêntico ao de staging.

**1.1. Confirmar que o último deploy de staging foi estável**

```bash
curl -sS "https://api-staging.moocafisio.com.br/api/health/ready" | head -c 500
echo
bash C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/smoke-check.sh --web-url "https://fisioflow-web-staging.rafalegollas.workers.dev" --api-url "https://api-staging.moocafisio.com.br/api/health"
```

Resultado esperado: `{"status":"ready","checks":{"db":"ok","kv":"ok"}}` e o `smoke-check` terminando com `Smoke tests completed` e exit 0. Se qualquer endpoint retornar != 200, **NÃO** prosseguir.

**1.2. Rodar `predeploy:workers`** (dry-run obrigatório antes de prod)

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
bash scripts/predeploy-check.sh --workers
```

Resultado esperado: termina com `Predeploy checks complete` e exit 0. Em particular, o passo `Running wrangler dry-run for apps/api` precisa listar `env.BROWSER` (que já está no `wrangler.toml`).

**1.3. Subir o build do web para produção**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
pnpm --filter fisioflow-web build 2>&1 | tail -20
```

Resultado esperado: termina com `vite v8.2.1 building client environment for production…` seguido de `✓ built in <Xm>`. Conferir que o diretório `apps/web/dist/` foi atualizado (`ls -la apps/web/dist/index.html` deve ter timestamp atual).

**1.4. Deploy web → produção (Workers Assets)**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
bash scripts/cloudflare-env.sh pnpm --dir apps/api exec wrangler deploy --config ../../wrangler.toml --env production 2>&1 | tail -25
```

Resultado esperado: `Uploaded fisioflow-web (XX.XX sec)` e `Deployed fisioflow-web triggers` (pode aparecer vazio porque é só assets). **NÃO** deve aparecer `DURABLE_OBJECT_ALREADY_HAS_APPLICATION` nem `routes is overriden`. Se aparecer `Your Worker has access to the following bindings:`, confira que `BROWSER` está na lista.

**1.5. Deploy api → produção**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
bash scripts/cloudflare-env.sh pnpm --dir apps/api exec wrangler deploy --env production 2>&1 | tail -25
```

Resultado esperado: `Uploaded fisioflow-api (XX.XX sec)` e `Current Version ID: <uuid>`. **Anotar o UUID.**

**1.6. Smoke test contra produção**

```bash
curl -sS "https://api-pro.moocafisio.com.br/api/health/ready" | head -c 500
echo
bash C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/smoke-check.sh --web-url "https://www.moocafisio.com.br" --api-url "https://api-pro.moocafisio.com.br/api/health"
```

Resultado esperado: `{"status":"ready","checks":{"db":"ok","kv":"ok"}}` e `smoke-check` exit 0. Se qualquer um falhar, **rollback**: re-deployar o UUID anterior da api (Cloudflare Workers mantém histórico por 30 dias; basta re-deployar manualmente o commit `396c0b388` com `git checkout 396c0b388 -- apps/api/src && pnpm deploy:api:production`).

**1.7. Tag do release**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
git tag -a v0.4.0-r4 -m "R4 governance: copilot approvals, persistent chat, unified AI agent"
git push origin v0.4.0-r4
```

Resultado esperado: `Total 0 (delta 0), pack-reused 0` no push (a tag é leve). Não commita nada — só o deploy.

---

### Fase 2 — Browser Run SDK (`apps/api/src/lib/browser-run/`)

> **TDD**: cada arquivo de produção nasce de um teste vermelho. Não escrever a implementação antes do teste.

**2.1. Migration 0212 — `qa_audit_runs` + `qa_audit_findings`**

Criar `apps/api/migrations/0212_qa_audit.sql` e `0212_qa_audit.down.sql`.

```sql
-- 0212_qa_audit.sql
CREATE TABLE qa_audit_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  triggered_by TEXT NOT NULL,            -- 'deploy' | 'manual' | 'schedule'
  commit_sha TEXT,
  deploy_url TEXT,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed','partial')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  summary JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_qa_runs_org_started ON qa_audit_runs (organization_id, started_at DESC);

CREATE TABLE qa_audit_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES qa_audit_runs(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  route TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('screenshot','accessibility','console_error','broken_link','unresponsive','contrast','layout_diff','missing_label')),
  severity TEXT NOT NULL CHECK (severity IN ('critical','major','minor')),
  description TEXT,
  evidence_r2_key TEXT,
  diff_percentage NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_qa_findings_run ON qa_audit_findings (run_id);
CREATE INDEX idx_qa_findings_org_severity ON qa_audit_findings (organization_id, severity, created_at DESC);

ALTER TABLE qa_audit_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE qa_audit_findings ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation_qa_runs ON qa_audit_runs FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
CREATE POLICY org_isolation_qa_findings ON qa_audit_findings FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
```

```sql
-- 0212_qa_audit.down.sql
DROP POLICY IF EXISTS org_isolation_qa_findings ON qa_audit_findings;
DROP POLICY IF EXISTS org_isolation_qa_runs ON qa_audit_runs;
ALTER TABLE IF EXISTS qa_audit_findings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS qa_audit_runs DISABLE ROW LEVEL SECURITY;
DROP TABLE IF EXISTS qa_audit_findings;
DROP TABLE IF EXISTS qa_audit_runs;
```

**2.2. Schema Drizzle para 0212**

Criar `packages/db/src/schema/qaAudit.ts` (exato mesmo padrão de `approvalRequests.ts` — copiar e adaptar):

```ts
import { index, jsonb, pgTable, text, timestamp, uuid, numeric } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

export const qaAuditRuns = pgTable(
  'qa_audit_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    triggeredBy: text('triggered_by').notNull(),
    commitSha: text('commit_sha'),
    deployUrl: text('deploy_url'),
    status: text('status', { enum: ['running','succeeded','failed','partial'] }).notNull().default('running'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    summary: jsonb('summary').default('{}').notNull(),
  },
  (table) => [
    index('idx_qa_runs_org_started').on(table.organizationId, table.startedAt),
    withOrganizationPolicy('qa_audit_runs', table.organizationId),
  ],
);

export const qaAuditFindings = pgTable(
  'qa_audit_findings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id').notNull().references(() => qaAuditRuns.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    route: text('route').notNull(),
    type: text('type', { enum: ['screenshot','accessibility','console_error','broken_link','unresponsive','contrast','layout_diff','missing_label'] }).notNull(),
    severity: text('severity', { enum: ['critical','major','minor'] }).notNull(),
    description: text('description'),
    evidenceR2Key: text('evidence_r2_key'),
    diffPercentage: numeric('diff_percentage', { precision: 5, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_qa_findings_run').on(table.runId),
    index('idx_qa_findings_org_severity').on(table.organizationId, table.severity, table.createdAt),
    withOrganizationPolicy('qa_audit_findings', table.organizationId),
  ],
);

export type QaAuditRun = typeof qaAuditRuns.$inferSelect;
export type NewQaAuditRun = typeof qaAuditRuns.$inferInsert;
export type QaAuditFinding = typeof qaAuditFindings.$inferSelect;
export type NewQaAuditFinding = typeof qaAuditFindings.$inferInsert;
```

Adicionar `export * from "./qaAudit";` ao `packages/db/src/schema/index.ts` (alphabetical entre `messaging` e `notes`).

**2.3. Aplicar migration 0212 no Neon (produção) via MCP**

Tool: `mcp__neon__run_sql` com `project_id: "purple-union-72678311"` e `branch_id: "br-dawn-block-acf1bzzv"` (produção). Conteúdo: ler o arquivo `apps/api/migrations/0212_qa_audit.sql` e executá-lo. O `mcp__neon__run_sql` rejeita múltiplos statements; se for o caso, usar `mcp__neon__run_sql_transaction` passando a lista de statements. Verificar com:
```sql
SELECT to_regclass('public.qa_audit_runs') AS runs, to_regclass('public.qa_audit_findings') AS findings;
```
Esperado: ambos não-nulos.

**2.4. Teste RED para `browserRun` client**

Criar `apps/api/src/lib/browser-run/__tests__/client.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';

describe('browserRun', () => {
  it('throws clear error when BROWSER binding is missing', async () => {
    const { browserRun } = await import('../client');
    await expect(browserRun({ env: {} as any, action: { type: 'screenshot', url: 'https://example.com' } }))
      .rejects.toThrow(/BROWSER binding not available/);
  });

  it('normalizes action types and returns a result envelope', async () => {
    const { browserRun } = await import('../client');
    const launch = vi.fn().mockResolvedValue({ id: 'browser-1' });
    const getUrl = vi.fn().mockResolvedValue('https://example.com');
    const env = {
      BROWSER: {
        binding: () => ({ id: 'browser-1' }),
        launch,
        getUrl,
      },
    } as any;
    const result = await browserRun({ env, action: { type: 'screenshot', url: 'https://example.com' } });
    expect(launch).toHaveBeenCalledOnce();
    expect(result).toEqual({ browserId: 'browser-1', url: 'https://example.com' });
  });
});
```

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
npx pnpm --filter @fisioflow/api exec vitest run src/lib/browser-run/__tests__/client.test.ts
```

Esperado: **1 passed, 1 failed** (o segundo teste é vermelho porque `browserRun` não existe).

**2.5. Implementar `client.ts` (mínimo para verde)**

Criar `apps/api/src/lib/browser-run/client.ts`:

```ts
import type { Env } from '../../types/env';

export type BrowserAction =
  | { type: 'screenshot'; url: string; fullPage?: boolean; viewport?: { width: number; height: number } }
  | { type: 'pdf'; url: string; options?: { format?: 'A4' | 'Letter'; printBackground?: boolean } }
  | { type: 'html'; html: string; options?: { format?: 'A4' | 'Letter' } }
  | { type: 'snapshot'; url: string; selector?: string };

export type BrowserResult =
  | { browserId: string; url: string }
  | { browserId: string; artifact: string; sizeBytes: number };

export interface BrowserRunInput {
  env: Env;
  action: BrowserAction;
}

export async function browserRun(input: BrowserRunInput): Promise<BrowserResult> {
  const browser = (input.env as { BROWSER?: { binding?: () => { id: string }; launch?: unknown; getUrl?: unknown } }).BROWSER;
  if (!browser) {
    throw new Error('BROWSER binding not available. Bind a Browser Rendering worker.');
  }
  const handle = browser.binding ? browser.binding() : null;
  if (!handle) throw new Error('BROWSER.binding() did not return a browser handle');
  // Only the `screenshot` and `snapshot` actions are implemented in this iteration.
  // PDF and HTML actions are added in 2.6 / 2.7.
  if (input.action.type === 'screenshot' || input.action.type === 'snapshot') {
    return { browserId: handle.id, url: input.action.url };
  }
  throw new Error(`Browser action "${input.action.type}" not yet implemented`);
}
```

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
npx pnpm --filter @fisioflow/api exec vitest run src/lib/browser-run/__tests__/client.test.ts
```

Esperado: **2 passed**.

**2.6. Teste RED + implementação para `qa.ts` (captura + classificação)**

Criar `apps/api/src/lib/browser-run/__tests__/qa.test.ts` com pelo menos:
- `auditRoute` rejeita rota que não está na allowlist
- `auditRoute` retorna findings com severity `critical` quando console error contém "TypeError"

Criar `apps/api/src/lib/browser-run/qa.ts` (apenas o esqueleto: allowlist, `auditRoute(env, route, options)`, classificação de severidade baseada em heurística de console/contrast/layout). Manter < 200 linhas.

**2.7. Teste RED + implementação para `documentFactory.ts`**

Criar `apps/api/src/lib/browser-run/__tests__/documentFactory.test.ts` com 2 testes: `renderPdf` rejeita HTML vazio, `renderPdf` chama `browserRun` com ação `html` quando `BROWSER` está presente. Implementar em `apps/api/src/lib/browser-run/documentFactory.ts`.

---

### Fase 3 — External Portals (sub-agente + workflow + rotas)

**3.1. Schema de configuração de portais**

Criar `packages/db/src/schema/externalPortals.ts` (uma tabela `external_portals` com colunas: `id`, `organization_id`, `name`, `url`, `login_selectors JSONB`, `form_selectors JSONB`, `sensitive_fields TEXT[]`, `created_at`; RLS via `withOrganizationPolicy`). Migration 0213:
```sql
CREATE TABLE external_portals (...);
-- (seguir mesmo padrão de 0212)
```

**3.2. Sub-agente `ExternalPortalAgent`**

Criar `apps/api/src/agents/subagents/ExternalPortalAgent.ts`. Implementar apenas 2 métodos:
- `setOrgId({ orgId })` — idem ao `ClinicAgent.setOrgId`
- `navigateToPortal({ portalId, purpose: 'fetch_invoice' })` — retorna `{ portalId, liveViewUrl: '/external-portals/<id>/live', paused: true }`

Teste RED em `apps/api/src/agents/subagents/__tests__/ExternalPortalAgent.test.ts`:
```ts
it('returns a Live View URL and pauses execution', async () => {
  const agent = new ExternalPortalAgent({} as any);
  const result = await agent.navigateToPortal({ portalId: 'p-1', purpose: 'fetch_invoice' });
  expect(result).toMatchObject({ paused: true, liveViewUrl: expect.stringContaining('p-1') });
});
```

**3.3. Workflow `ExternalPortalWorkflow`**

Criar `apps/api/src/workflows/externalPortal.ts`. Estrutura: classe que estende `Workflow<Env, Params>` (ver `apps/api/src/workflows/automationExecutor.ts` para o padrão) com passos `navigate → fillNonSensitive → pauseForHandoff → resume → captureEvidence → storeEvidence`. Implementar **somente** o passo `pauseForHandoff` e `captureEvidence`; os demais devem lançar `WorkflowNonRetriableError("not implemented")` (deixar stubs).

Teste RED em `apps/api/src/workflows/__tests__/externalPortal.test.ts`:
- `pauseForHandoff` pausa e cria um `external_portal_handoffs` (ou retorna o `liveViewUrl` se a tabela ainda não existir — aceitar ambos com `expect.stringContaining('live')`).

**3.4. Rotas CRUD para portais**

Criar `apps/api/src/routes/externalPortals.ts` (CRUD básico, todas as rotas com `requireAuth` e validação `zod`). Registrar em `apps/api/src/index.ts`:
```ts
import { externalPortalsRoutes } from "./routes/externalPortals";
// ...
["/api/external-portals", externalPortalsRoutes],
```

Teste em `apps/api/src/routes/__tests__/externalPortals.test.ts` (5 testes: list, create, update, delete, run — `run` chama o sub-agente).

**3.5. Workflow binding no `wrangler.toml`**

Adicionar em `apps/api/wrangler.toml` dentro de `[env.staging]` e `[env.production]`:
```toml
[[workflows]]
name = "external-portal"
binding = "WORKFLOW_EXTERNAL_PORTAL"
class_name = "ExternalPortalWorkflow"
```

Idem para o nome já em uso `env.staging.workflows` (copiar bloco existente `appointment-reminder` e adaptar).

---

### Fase 4 — Visual QA

**4.1. Workflow `VisualQAWorkflow`**

Criar `apps/api/src/workflows/visualQA.ts`. Recebe `Params: { commitSha?: string; deployUrl: string }`. Para esta rodada, **apenas**: registra `qa_audit_runs` (status: `running`), itera pela allowlist de rotas críticas (`/agenda`, `/pacientes`, `/evolucao`, `/prontuario`, `/financeiro`, `/wiki`, `/automacoes/agentes`, `/paciente/portal`), chama `auditRoute` da Fase 2, persiste findings, atualiza run status. Bind via wrangler igual a 3.5.

**4.2. Rotas de leitura**

Criar `apps/api/src/routes/visualQA.ts` com `GET /runs` (lista paginada) e `GET /runs/:id/findings`. Registrar em `index.ts` em `["/api/visual-qa", visualQARoutes]`.

**4.3. UI — `VisualQAHistoryPage`**

Criar `src/features/admin/pages/VisualQAHistoryPage.tsx`. **Sem testes de UI** (consistente com o resto do projeto — todas as `*.test.tsx` em `src/` cobrem lógica, não render). Padrão: usar `useQuery` apontando para `/api/visual-qa/runs`; tabela simples com `DataTable` (ver `src/components/ui/table.tsx`).

**4.4. Trigger de deploy via GitHub Action**

Criar `.github/workflows/visual-qa.yml` (workflowno de produção). Disparado em `workflow_run` quando `deploy-production` completa. Envia POST para `https://fisioflow-api.rafalegollas.workers.dev/api/internal/visual-qa/trigger` com `{ commitSha, deployUrl }` (rota interna a ser adicionada em 4.5). Auth via `CF_API_TOKEN` secret.

**4.5. Rota interna de trigger**

Adicionar `POST /api/internal/visual-qa/trigger` em `apps/api/src/routes/visualQA.ts` (autenticação via header `X-Internal-Token` comparado com `env.INTERNAL_TRIGGER_TOKEN`). Inicia o `VisualQAWorkflow`.

---

### Fase 5 — Scientific Radar

**5.1. Schema de tópicos**

Criar `packages/db/src/schema/scientificRadar.ts` (tabela `radar_topics` com `id`, `organization_id`, `name`, `keywords TEXT[]`, `frequency TEXT`, `notify_email TEXT`, `created_at`). Migration 0214 mesmo padrão de 0213.

**5.2. Sub-agente `ScientificAgent`**

Criar `apps/api/src/agents/subagents/ScientificAgent.ts` com 1 método: `searchLiterature({ query, limit })` que delega para o `evidenceRoutes` existente em `apps/api/src/routes/evidence.ts` (já tem `searchSources` e `fetchAbstract`). Sem criar nova rota de PubMed — reusar.

**5.3. Workflow `ScientificRadarWorkflow`**

Criar `apps/api/src/workflows/scientificRadar.ts` (Cron trigger: `0 6 * * *` via `[[triggers]]` no wrangler; aqui só adicionar **um stub** que itera `radar_topics` e chama `ScientificAgent.searchLiterature` para cada um). Bind no wrangler.

**5.4. Rotas CRUD para tópicos**

Criar `apps/api/src/routes/scientificRadar.ts` com `GET/POST/PUT/DELETE /topics` e `POST /topics/:id/run-now`. Registrar em `index.ts`.

**5.5. UI — `RadarPage`**

Criar `src/features/wiki/pages/RadarPage.tsx` (form de cadastro de tópicos + lista). Reaproveitar `WikiArticleCard` se existir; senão usar `Card` de `src/components/ui/card.tsx`.

---

### Fase 6 — Evidence-to-Protocol

**6.1. Workflow `EvidenceToProtocolWorkflow`**

Criar `apps/api/src/workflows/evidenceToProtocol.ts`. Recebe `Params: { articleId: string; reviewUserId: string }`. Stub mínimo: lê `wiki_articles` (tabela existente), valida que tem abstract, emite `protocol_draft_created` event.

**6.2. Rota de execução**

Criar `apps/api/src/routes/evidenceToProtocol.ts` com `POST /articles/:id/transform`. Registrar em `index.ts`. Teste em `apps/api/src/routes/__tests__/evidenceToProtocol.test.ts`.

**6.3. UI — `ProtocolBuilderPage`**

Criar `src/features/wiki/pages/ProtocolBuilderPage.tsx`. Mostra o artigo selecionado e um botão "Transformar em Protocolo" que dispara o workflow. Sem wizard completo nesta rodada (deixar `NotImplemented` para o passo de "MethodologyAgent" — `specs/ai-agent-platform/tasks.md` T311 lista 5 sub-agentes; só o primeiro é entregue).

---

### Fase 7 — Validação final

**7.1. Lint e type-check**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
NODE_OPTIONS='--max-old-space-size=4096' pnpm --filter @fisioflow/api type-check
npx pnpm --filter @fisioflow/api run lint
npx vitest run src/components/ai/__tests__/ActionDiffModal.test.tsx src/hooks/__tests__/useCopilotConversation.test.tsx
```

Esperado: tudo exit 0. **NÃO** rodar o type-check do web (dívida legada). Rodar **apenas** os testes de R4.

**7.2. Verificação dos serviços no Neon**

```sql
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename IN ('approval_requests','copilot_conversations','copilot_messages','agent_sessions','agent_messages','agent_tool_calls','qa_audit_runs','qa_audit_findings');
```

Esperado: 8 linhas, todas com `rowsecurity = true`. Se alguma vier `false`, **NÃO** prosseguir — RLS desligada é blocker.

**7.3. Dry-run do deploy de produção**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
bash scripts/cloudflare-env.sh pnpm --dir apps/api exec wrangler deploy --dry-run --env production 2>&1 | tail -30
```

Esperado: lista de bindings inclui `WORKFLOW_EXTERNAL_PORTAL`, `WORKFLOW_VISUAL_QA`, `WORKFLOW_SCIENTIFIC_RADAR`, `WORKFLOW_EVIDENCE_TO_PROTOCOL`, `BROWSER`, `AI_SEARCH`, `AI_SEARCH_PATIENT`, `AI_SEARCH_EXERCISES`, `HYPERDRIVE`, `MEDIA_BUCKET`, `EXAMS_BUCKET`, `CLINICAL_DOCS_BUCKET`, `STREAM`, `PAPER_EMBEDDINGS`, `BROWSER`, `AI`. Se `WORKFLOW_*` novos estiverem ausentes, conferir se o wrangler.toml foi atualizado em **ambos** os `[env.staging]` e `[env.production]`.

**7.4. Tag do release R4b**

```bash
cd C:/Users/rafal/Documents/PROJETOS\ PROGRAMACAO/FISIOFLOW/fisioflow-51658291
git add -A
git commit -m "feat(r4b): browser-run, external portals, visual qa, scientific radar, evidence-to-protocol"
git tag -a v0.5.0-r4b -m "R4b: Browser Run, External Portals, Visual QA, Scientific Radar, Evidence-to-Protocol"
git push origin feat/consentimento-eletronico-lgpd --tags
```

**NÃO** fazer merge para `main`. Deixar para revisão do usuário.

---

## Testes e validação (resumo)

| Fase | Comando | Resultado esperado |
|---|---|---|
| 0.2 | `pnpm --filter @fisioflow/api type-check && lint` | exit 0 |
| 0.3 | `vitest run <arquivos R4>` | todos passando |
| 1.6 | `smoke-check.sh --web-url prod --api-url prod` | exit 0, health 200 |
| 2.3 | `SELECT to_regclass(...)` | ambos não-nulos |
| 2.4 | `vitest run client.test.ts` | 1 failed, 1 passed |
| 2.5 | `vitest run client.test.ts` | 2 passed |
| 2.6 | `vitest run qa.test.ts` | 1 failed → 2 passed |
| 2.7 | `vitest run documentFactory.test.ts` | 1 failed → 2 passed |
| 3.2 | `vitest run ExternalPortalAgent.test.ts` | 1 failed → 1 passed |
| 3.3 | `vitest run externalPortal.test.ts` | 1 failed → 1 passed |
| 3.4 | `vitest run externalPortals.test.ts` | 5 failed → 5 passed |
| 4 | `vitest run visualQA.*.test.ts` | todos passando |
| 5.4 | `vitest run scientificRadar.test.ts` | 5 passed |
| 6.2 | `vitest run evidenceToProtocol.test.ts` | 1 passed |
| 7.1 | `type-check + lint` | exit 0 |
| 7.2 | `SELECT tablename, rowsecurity ...` | 8 linhas, `rowsecurity = true` |
| 7.3 | `wrangler deploy --dry-run --env production` | lista de bindings sem erros |

## Riscos, tradeoffs e questões em aberto

- **Risco alto**: o wrangler.toml da API herda bindings do topo se esquecido. Verificar em 7.3 que `BROWSER` aparece em **todos** os `[env.*]`. Já houve duas regressões no passado (27/08 e 04/08) — qualquer descuido repetirá o bug.
- **Tradeoff**: o `VisualQAWorkflow` está implementado como stub que itera 8 rotas. Cada rota real precisa de Puppeteer, e a primeira execução real pode demorar **5–10 min** por rota. **NÃO** rodar o workflow em staging nesta rodada (custo de browser rendering); apenas deployar a infra.
- **Tradeoff**: `documentFactory.renderPdf` não foi testado contra um navegador real — apenas stubs. A validação visual é manual no deploy de produção.
- **Questão aberta**: o sub-agente `ExternalPortalAgent` não tem persistência de `handoff` (apenas retorna URL). Se o usuário quiser retomar handoff após crash, isso fica para R5. **Confirmar com o usuário se isso é aceitável ou se a Fase 3.3 deve ser expandida.**
- **Questão aberta**: a `RouteAgentRequest` tool mencionada em `specs/ai-agent-platform/tasks.md` T005/A.6 não está no escopo (Release A). Se o usuário quiser agentes verdadeiramente roteáveis via `routeAgentRequest`, isso é trabalho extra. **Confirmar se R4b deve incluir um stub de `routeAgentRequest` ou se fica para Release A.**
- **Risco**: o `package.json` da raiz tem `"test": "pnpm --filter fisioflow-web test"` que vai falhar com a dívida legada. **NÃO** rodar `pnpm test`; rodar **apenas** os testes específicos do escopo.
- **Custo**: o Browser Run cobra por segundo de execução. O workflow de QA visual em produção pode custar $0.50–$2.00 por execução. **Alertar o usuário se a execução for disparada em produção sem aprovação.**
- **Migration 0212/0213/0214**: três migrations em sequência. Se 0213 ou 0214 falhar, **NÃO** prosseguir para Fase 7 sem antes verificar `to_regclass` para todas as tabelas.
