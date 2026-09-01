# Tasks: Plataforma Unificada de Agentes Clínicos

## Convenção de IDs
- **T0xx** — Release A (Fundação)
- **T1xx** — Release B (Conhecimento)
- **T2xx** — Release C (Clínica)
- **T3xx** — Release D (Ações + Browser Run)
- **T4xx** — Release E (Escala)

---

## Release A — Fundação Segura

### T001: Migration Neon — Schema Chat Agent
- [ ] Criar `apps/api/migrations/0208_agent_chat.sql`
- [ ] Tabelas: `agent_sessions`, `agent_messages`, `agent_tool_calls`
- [ ] RLS policies: organização隔离, usuário próprio
- [ ] Índices: `session_id`, `organization_id`, `created_at`, `role`
- [ ] `.down.sql` para rollback

### T002: Drizzle Schema — Agent Chat
- [ ] Criar `packages/db/src/schema/agent-chat.ts`
- [ ] Exportar tabelas com tipos TypeScript
- [ ] Helpers para RLS: `organizationId`, `userId`

### T003: AI Gateway Config Expansion
- [ ] Expandir `apps/api/src/lib/ai/aiGateway.ts`
- [ ] Fallback chain: `@cf/meta/llama-3.3-70b-instruct` → `@cf/meta/gpt-oss-120b` → `@cf/meta/llama-3.1-8b-instruct`
- [ ] Semantic cache: `cacheTtl: 3600`, `cacheKey: hash(prompt+context)`
- [ ] Rate limit por org: `requestsPerMinute: 60` (configurável via env)
- [ ] DLP: mascarar PII em logs (CPF, CRM, emails, telefones)
- [ ] Structured logging: `promptHash`, `responseHash`, `tokensIn`, `tokensOut`, `latencyMs`, `costUsd`, `model`, `fallbackUsed`

### T004: UnifiedChatAgent — Base Agent
- [ ] Criar `apps/api/src/agents/UnifiedChatAgent.ts`
- [ ] Extende `AIChatAgent` (Agents SDK)
- [ ] Persistência: salva sessão/mensagens no Neon via Drizzle
- [ ] Tool approval flow: intercepta `onToolCall`, pausa, aguarda aprovação via UI
- [ ] Estado: `pendingApproval: ToolCall | null`
- [ ] Método `approveToolCall(callId: string, approved: boolean, modifiedArgs?: any)`
- [ ] Integração com `routeAgentRequest` tool

### T005: Route Agent Request Tool
- [ ] Criar `apps/api/src/agents/tools/routeAgentRequest.ts`
- [ ] Schema Zod: `intent: 'wiki' | 'clinical' | 'patient' | 'external' | 'help' | 'supervisor'`, `reason: string`, `context: Json`
- [ ] Retorna: `subAgentId`, `handoffMessage`
- [ ] Log de roteamento para auditoria

### T006: API Routes — Agent Chat
- [ ] Criar `apps/api/src/routes/agentChat.ts`
- [ ] `POST /api/agent/chat` — inicia/continua sessão, stream response
- [ ] `GET /api/agent/sessions` — lista sessões do usuário (paginado)
- [ ] `GET /api/agent/sessions/:id/messages` — histórico da sessão
- [ ] `POST /api/agent/sessions/:id/approve` — aprova/rejeita tool call
- [ ] Auth: JWT + RLS (organization_id do token)
- [ ] Rate limit: 30 req/min por usuário

### T007: Frontend — UnifiedChatWidget
- [ ] Criar `src/components/ai/UnifiedChatWidget.tsx`
- [ ] Substitui `GlobalAIChatWidget`, `AICommandBarPanel`, `WikiAskAI`, `PageAskAI`
- [ ] Estado: sessões, mensagens ativas, pending approval
- [ ] UI: sidebar collapsível, modal, bolha flutuante (Ctrl+K)
- [ ] Streaming response com `useAgentChat` hook
- [ ] Modal de aprovação de tool call com diff visual
- [ ] Persistência local (IndexedDB) para offline-first

### T008: Hook useAgentChat
- [ ] Criar `src/hooks/useAgentChat.ts`
- [ ] Gerencia WebSocket/Server-Sent Events para streaming
- [ ] Reconexão automática com backoff exponencial
- [ ] Queue de mensagens offline → sync ao reconectar

### T009: Sub-agentes Stub
- [ ] Criar stubs em `apps/api/src/agents/subagents/`:
  - `WikiAgent.ts`
  - `ClinicalAgent.ts`
  - `PatientAgent.ts`
  - `ExternalPortalAgent.ts`
  - `HelpAgent.ts`
  - `SupervisorAgent.ts`
- [ ] Cada um: `name`, `description`, `tools: string[]`, `systemPrompt`
- [ ] Registry centralizado: `apps/api/src/agents/registry.ts`

### T010: Testes Release A
- [ ] `apps/api/src/routes/__tests__/agentChat.test.ts` — persistência, streaming, aprovação
- [ ] `apps/api/src/agents/__tests__/UnifiedChatAgent.test.ts` — tool approval flow, routing
- [ ] `apps/api/src/lib/ai/__tests__/aiGateway.test.ts` — fallback, cache, rate limit, DLP
- [ ] `src/components/ai/__tests__/UnifiedChatWidget.test.tsx` — rendering, approval modal

---

## Release B — Conhecimento

### T101: AI Search Indexes Completos
- [ ] Expandir `apps/api/src/lib/cloudflareAiSearch.ts`
- [ ] Indexes: `wiki`, `articles`, `exercises`, `protocols`, `platform-manual`, `platform-help`
- [ ] Schema por index: campos searchable, filterable, sortable
- [ ] Metadata: `organization_id`, `specialty`, `tags`, `author`, `status`, `updated_at`

### T102: Queue AI Search Indexer
- [ ] Criar `apps/api/src/queues/aiSearchIndexer.ts`
- [ ] Consumer: `ai-search-index` queue
- [ ] Jobs: `upsert`, `delete`, `reindex`
- [ ] Batch upsert (100 docs/batch)
- [ ] Retry com backoff exponencial, DLQ após 3 falhas
- [ ] Webhook/trigger: Wiki save, article import, exercise create, protocol publish

### T103: Scripts de Indexação Inicial
- [ ] `scripts/index-wiki.ts` — varre Wiki, chunking semântico, upsert
- [ ] `scripts/index-articles.ts` — artigos importados + metadados
- [ ] `scripts/index-exercises.ts` — catálogo exercícios
- [ ] `scripts/index-protocols.ts` — protocolos aprovados
- [ ] `scripts/index-platform-manual.ts` — markdown do manual
- [ ] `scripts/index-platform-help.ts` — FAQ, docs, guias

### T104: Global Search UI
- [ ] `src/components/ai/GlobalSearchBar.tsx` — barra Ctrl+K no header
- [ ] `src/components/ai/SearchModal.tsx` — modal resultados com abas (Wiki, Artigos, Exercícios, Protocolos, Ajuda)
- [ ] `src/components/ai/SearchBubble.tsx` — bolha contextual em páginas específicas
- [ ] `src/components/ai/SearchFullPage.tsx` — `/busca` página completa
- [ ] Debounce 150ms, loading skeleton, empty state, error boundary

### T105: Wiki Knowledge Sub-agent
- [ ] Implementar `apps/api/src/agents/subagents/WikiAgent.ts`
- [ ] Tools: `searchWiki`, `getWikiPage`, `listRelatedPages`
- [ ] System prompt: tom educativo, citações obrigatórias `[doc:section]`, recusa fora de escopo
- [ ] Integração com AI Search index `wiki`

### T106: Platform Help Sub-agent
- [ ] Implementar `apps/api/src/agents/subagents/HelpAgent.ts`
- [ ] Tools: `searchHelp`, `getManualSection`, `listFeatures`
- [ ] System prompt: conhece plataforma, guias passo-a-passo, troubleshooting
- [ ] Fonte: index `platform-help` + `platform-manual`

### T107: Refatorar WikiAskAI/PageAskAI
- [ ] `src/features/wiki/components/WikiAskAI.tsx` → usa `UnifiedChatWidget` + intent `wiki`
- [ ] `src/features/wiki/components/PageAskAI.tsx` → passa `pageId` no contexto
- [ ] Remover lógica de chat duplicada

### T108: Testes Release B
- [ ] `apps/api/src/lib/__tests__/aiSearch.test.ts` — indexação, busca híbrida, filtros, citações
- [ ] `apps/api/src/queues/__tests__/aiSearchIndexer.test.ts` — consumer, batch, retry, DLQ
- [ ] `apps/api/src/agents/__tests__/WikiAgent.test.ts` — citações, recusa, related
- [ ] `src/components/ai/__tests__/GlobalSearchBar.test.tsx` — debounce, results, keyboard nav

---

## Release C — Clínica Read-Only + Ações Aprovadas

### T201: Clinical Read-Only Tools
- [ ] `apps/api/src/agents/tools/clinicalRead.ts`
- [ ] `searchPatient(query: string, filters: PatientFilters)`
- [ ] `getPatientRecord(patientId: string)` — prontuário completo
- [ ] `getEvolutions(patientId: string, options: Pagination)`
- [ ] `getExams(patientId: string)`
- [ ] `getProtocols(specialty?: string, condition?: string)`
- [ ] `getSchedule(professionalId: string, dateRange: Range)`
- [ ] Todas com RLS automático via `organization_id` do contexto

### T202: Clinical Write Tools (Com Aprovação)
- [ ] `apps/api/src/agents/tools/clinicalWrite.ts`
- [ ] `createEvolution(args: EvolutionInput)` — retorna diff vs template
- [ ] `scheduleAppointment(args: AppointmentInput)` — retorna conflitos + preview
- [ ] `prescribeExercises(args: PrescriptionInput)` — retorna plano + vídeos
- [ ] `generateReport(args: ReportInput)` — retorna PDF preview (Browser Run)
- [ ] Schema Zod rigoroso para cada input
- [ ] Validação clínica: CREFITO, CID, contraindicações

### T203: Clinical Sub-agent
- [ ] Implementar `apps/api/src/agents/subagents/ClinicalAgent.ts`
- [ ] Tools read-only + write (com aprovação)
- [ ] System prompt: raciocínio clínico estruturado, baseada em evidência, sugerir PROMs
- [ ] Contexto: paciente ativo, profissional logado, especialidade

### T204: ActionDiffModal Component
- [ ] `src/components/ai/ActionDiffModal.tsx`
- [ ] Mostra: ação proposta, diff visual (antes/depois), riscos, alternativas
- [ ] Botões: Aprovar, Aprovar com Modificações, Rejeitar, Pedir Mais Info
- [ ] Acessível: focus trap, ARIA, teclado

### T205: Audit Log Tool Calls
- [ ] Expandir `agent_tool_calls` schema: `approved_by`, `approved_at`, `approval_reason`, `diff_snapshot`
- [ ] `apps/api/src/routes/agentChat.ts` — endpoint `POST /approve` persiste log
- [ ] UI: histórico de aprovações na sessão do chat

### T206: Integração runCopilot.ts
- [ ] Refatorar `apps/api/src/lib/copilot/runCopilot.ts` para usar `ClinicalAgent`
- [ ] Manter compatibilidade com endpoints existentes (`/api/copilot/*`)
- [ ] Migrar ferramentas legadas para novo registry

### T207: Testes Release C
- [ ] `apps/api/src/agents/__tests__/clinicalRead.test.ts` — RLS, paginação, filtros
- [ ] `apps/api/src/agents/__tests__/clinicalWrite.test.ts` — validação, diff generation
- [ ] `apps/api/src/agents/__tests__/ClinicalAgent.test.ts` — reasoning, tool selection
- [ ] `src/components/ai/__tests__/ActionDiffModal.test.tsx` — diff rendering, keyboard, a11y

---

## Release D — Ações + Browser Run

### T301: External Portal Sub-agent
- [ ] `apps/api/src/agents/subagents/ExternalPortalAgent.ts`
- [ ] Tools: `browsePortal`, `fillForm`, `captureEvidence`, `handoffLiveView`
- [ ] System prompt: segurança first, zero dados sensíveis, evidência obrigatória

### T302: ExternalPortalWorkflow
- [ ] `apps/api/src/workflows/externalPortal.ts`
- [ ] Steps: `navigate` → `fillNonSensitive` → `pauseForHandoff` (Live View) → `resume` → `captureEvidence` → `storeEvidence`
- [ ] State machine: `navigating` | `filling` | `awaiting_handoff` | `resuming` | `capturing` | `completed` | `failed`
- [ ] Timeout handoff: 10 min (configurável)
- [ ] Evidência: screenshots, HTML final, console logs, network HAR, accessibility tree

### T303: Portal Config Registry
- [ ] `apps/api/src/config/portals.ts`
- [ ] Portal: `id`, `name`, `url`, `loginSelectors`, `formSelectors`, `sensitiveFields`, `blockedSelectors`
- [ ] Portais iniciais: convênios (Unimed, Bradesco, Amil), NFSe (prefeituras), laboratórios (Fleury, Delboni), e-SUS

### T304: UI External Portals
- [ ] `src/features/browser-automation/pages/ExternalPortalsPage.tsx`
- [ ] Lista portais configurados, status, última execução
- [ ] Botão "Iniciar Automação" → abre Live View iframe
- [ ] Histórico de execuções com evidências (link R2 signed URL)

### T305: Visual QA Workflow
- [ ] `apps/api/src/workflows/visualQA.ts`
- [ ] Trigger: Queue message from GitHub Action (deploy webhook)
- [ ] Rotas críticas (configurável via env/DB): `/agenda`, `/pacientes/novo`, `/evolucao`, `/prontuario`, `/financeiro`, `/wiki`, `/automacoes/agentes`, `/paciente/portal`
- [ ] Para cada rota: `quickAction('pdf')` + `quickAction('accessibility')` + `session.crawl()`
- [ ] Coleta: screenshot desktop (1920x1080), mobile (375x667), a11y tree, console, network, links, buttons
- [ ] Comparação visual: pixel diff vs baseline (armazenada no R2)
- [ ] Classificação: `critical` (broken layout, error 500, a11y blocker) | `major` (console error, broken link, contrast) | `minor` (warning, deprecated)

### T306: QA Schema
- [ ] `apps/api/migrations/0209_qa_audit.sql`
- [ ] `qa_audit_runs`: `id`, `trigger`, `commit_sha`, `deploy_url`, `started_at`, `completed_at`, `status`, `summary_json`
- [ ] `qa_audit_findings`: `id`, `run_id`, `route`, `type`, `severity`, `evidence_r2_key`, `description`, `diff_percentage`
- [ ] RLS por organização

### T307: QA Browser Run Helpers
- [ ] `apps/api/src/lib/browser-run/qa.ts`
- [ ] `auditRoute(route: string, options: QAOptions)` — orquestra coleta
- [ ] `compareVisual(baselineKey: string, currentKey: string)` — pixel diff via Workers AI ou sharp
- [ ] `classifyFindings(evidence: QAEvidence)` — agente classifica gravidade

### T308: Scientific Radar Workflow
- [ ] `apps/api/src/workflows/scientificRadar.ts`
- [ ] Schedule: diário 06:00 (Cron Trigger)
- [ ] Steps: `fetchSources` (PubMed, Crossref, Semantic Scholar) → `deduplicate` → `extractMetadata` → `classifyRelevance` → `generateSummary` → `linkProtocols` → `notifyIfNovelty`
- [ ] State: `discovered` → `triaging` → `approved` → `published`

### T309: Scientific Sub-agent
- [ ] `apps/api/src/agents/subagents/ScientificAgent.ts`
- [ ] Tools: `searchLiterature`, `extractMetadata`, `assessQuality`, `summarize`, `findRelatedProtocols`
- [ ] Critérios qualidade: design estudo, amostra, viés, relevância clínica, data publicação

### T310: Radar UI
- [ ] `src/features/wiki/pages/RadarPage.tsx` — `/wiki/radar-cientifico`
- [ ] `src/features/wiki/pages/TriagePage.tsx` — `/wiki/artigos-em-triagem`
- [ ] `src/features/wiki/pages/MonitoredTopicsPage.tsx` — `/wiki/temas-monitorados`
- [ ] CRUD temas: especialidade, palavras-chave, frequência, notificar se

### T311: Evidence-to-Protocol Workflow
- [ ] `apps/api/src/workflows/evidenceToProtocol.ts`
- [ ] Multi-agente sequencial: `LiteratureAgent` → `MethodologyAgent` → `ClinicalApplicationAgent` → `CriticalReviewAgent` → `HumanApproval` → `VersionAndPublish`
- [ ] Cada agente: input estruturado, output validado, handoff explícito
- [ ] Output final: protocolo estruturado JSON + markdown

### T312: Protocol Builder UI
- [ ] `src/features/wiki/pages/ProtocolBuilderPage.tsx`
- [ ] Wizard: artigo → extração → validação → estruturação → revisão → publicação
- [ ] Versionamento: diff vs versão anterior, changelog
- [ ] Publicação: move para index `protocols`, notifica interessados

### T313: Testes Release D
- [ ] `apps/api/src/workflows/__tests__/externalPortal.test.ts` — handoff, evidence, state machine
- [ ] `apps/api/src/workflows/__tests__/visualQA.test.ts` — route audit, comparison, classification
- [ ] `apps/api/src/workflows/__tests__/scientificRadar.test.ts` — pipeline, dedup, classification
- [ ] `apps/api/src/workflows/__tests__/evidenceToProtocol.test.ts` — multi-agent handoff, versioning
- [ ] `src/features/browser-automation/__tests__/ExternalPortalsPage.test.tsx`
- [ ] `src/features/wiki/__tests__/RadarPage.test.tsx`

---

## Release E — Escala

### T401: Patient Sub-agent via Data API
- [ ] `apps/api/src/agents/subagents/PatientAgent.ts`
- [ ] Usa Neon Data API (não driver SQL direto)
- [ ] Tools: `getMyExercises`, `getMyVideos`, `getMySchedule`, `getFAQ`, `requestHandoff`
- [ ] Contexto: `patient_id` do JWT, organização

### T402: Neon Data API Setup
- [ ] Habilitar Data API no branch `main` (Neon Console ou MCP)
- [ ] Configurar auth: custom provider (Neon Auth JWT)
- [ ] RLS tabelas portal: `patient_exercises`, `patient_videos`, `patient_appointments`, `patient_faq`
- [ ] Grants mínimos: `authenticated` role somente SELECT nas tabelas portal
- [ ] Testar: JWT audience, RLS isolation, rate limit

### T403: Patient Portal Migration
- [ ] `apps/api/migrations/0210_patient_portal.sql`
- [ ] Tabelas com RLS: `patient_portal_knowledge`, `patient_exercise_assignments`, `patient_video_access`
- [ ] Policies: `patient_id = auth.user_id()` (via Neon Auth mapping)

### T404: Patient Portal Chat UI
- [ ] `apps/web/src/pages/PatientPortalChat.tsx`
- [ ] Integrado no portal paciente existente (`apps/web/`)
- [ ] Widget flutuante, histórico local, handoff para WhatsApp/email

### T405: Supervisor Agent
- [ ] `apps/api/src/agents/SupervisorAgent.ts`
- [ ] Orquestra 8 sub-agentes: `AgendaAgent`, `AdherenceAgent`, `FinancialAgent`, `ClinicalAgent`, `QualityAgent`, `ScientificAgent`, `CommunicationAgent`, `ComplianceAgent`
- [ ] Cada sub-agente: tools específicas, schedule próprio (cron), output padronizado
- [ ] Agregador: consolida insights, prioriza por impacto/urgência, gera recomendações
- [ ] Regras: sem edição silenciosa, explica evidência, pede aprovação, loga, permite undo

### T406: Supervisor UI
- [ ] `src/features/dashboard/pages/SupervisorDashboard.tsx` — `/smart-dashboard`
- [ ] `src/features/browser-automation/pages/SupervisorPage.tsx` — `/central-agentes/supervisor`
- [ ] `src/features/browser-automation/pages/RecommendationsPage.tsx` — `/central-agentes/recomendacoes`
- [ ] Cards: insight, evidência, ação recomendada, botão aprovar/rejeitar/ver detalhes
- [ ] Filtros: área, severidade, período, status

### T407: Document Factory Workflow
- [ ] `apps/api/src/workflows/documentFactory.ts`
- [ ] Templates versionados no Neon (`document_templates`)
- [ ] Geração: HTML template + dados → Browser Run `quickAction('pdf')` → R2 signed URL
- [ ] Validação visual: `quickAction('accessibility')` + screenshot comparison
- [ ] Auto-check: páginas em branco, texto cortado, tabelas quebradas, fontes faltando
- [ ] QR code validação + hash documento no rodapé

### T408: Document Factory Browser Run Helpers
- [ ] `apps/api/src/lib/browser-run/documentFactory.ts`
- [ ] `generatePDF(template: string, data: Json, options: PDFOptions)`
- [ ] `validatePDF(r2Key: string)` — retorna checklist validação
- [ ] Fontes custom: upload R2, referência no HTML via `@font-face`

### T409: Documents UI
- [ ] `src/features/documents/pages/TemplatesPage.tsx` — `/documentos/modelos`
- [ ] `src/features/documents/pages/GeneratedPage.tsx` — `/documentos/gerados`
- [ ] `src/features/documents/pages/ValidatePage.tsx` — `/documentos/validar/:token`
- [ ] Editor template: TipTap + variáveis `{{patient.name}}`, preview live

### T410: Accessibility Auditor Workflow
- [ ] `apps/api/src/workflows/accessibilityAudit.ts`
- [ ] Schedule: semanal (segunda 03:00)
- [ ] Rotas: todas públicas + autenticadas (com auth headless)
- [ ] Checks: axe-core via Browser Run `quickAction('accessibility')`
- [ ] Relatório: violações WCAG 2.2 AA, priorização, effort estimate
- [ ] Turnstile em formulários públicos validado

### T411: Integration Validator Workflow
- [ ] `apps/api/src/workflows/integrationValidator.ts`
- [ ] Schedule: diário 04:00
- [ ] Targets configuráveis: prefeitura, NFSe, convênios, PubMed, exercícios, vídeos, agendamento público, pré-cadastro, WhatsApp
- [ ] Alerta: mudança seletor, erro HTTP, redirect inesperado, CAPTCHA novo

### T412: Neon Branch Automation (GitHub Action)
- [ ] `.github/workflows/neon-branch.yml`
- [ ] Trigger: `pull_request` (opened, synchronize, reopened)
- [ ] Steps: `neonctl branch create` → `neonctl migration run` → `pnpm test` → `neonctl branch diff` → comment PR com diff → `neonctl branch delete` on close
- [ ] Schema-only mode para PRs com dados sensíveis (label `schema-only`)
- [ ] Variáveis: `NEON_API_TOKEN`, `NEON_PROJECT_ID`

### T413: Safe Mode CLI
- [ ] `scripts/safe-mode.ts`
- [ ] Uso: `pnpm safe-mode --operation=migrate-patients --file=script.sql`
- [ ] Fluxo: cria branch temp → executa script → gera diff (schema + data sample) → pausa para aprovação (stdin) → executa em production se aprovado
- [ ] Log completo em `./safe-mode-logs/`

### T414: Read Replica Provisioning
- [ ] Neon Console: criar read replica no branch `main`
- [ ] `apps/api/src/db/analytics.ts` — Drizzle client apontando para replica (readonly)
- [ ] Rotas analytics usam `analyticsDb` em vez de `db`
- [ ] Monitor lag: métrica `replication_lag_seconds` < 5s alerta

### T415: Stream Exercise Videos
- [ ] `apps/api/src/routes/exerciseVideos.ts`
- [ ] Upload direto professional → Stream (TUS resumable)
- [ ] Signed URLs para playback (expiração 24h)
- [ ] Analytics: views, completion rate, bandwidth
- [ ] `wrangler.toml`: binding `STREAM` + config domain

### T416: RealtimeKit Teleconsulta
- [ ] `apps/api/src/routes/telehealth.ts`
- [ ] `POST /api/telehealth/rooms` — cria sala, retorna token
- [ ] `GET /api/telehealth/rooms/:id` — detalhes, participantes
- [ ] `POST /api/telehealth/rooms/:id/record` — inicia gravação
- [ ] `POST /api/telehealth/rooms/:id/consent` — registra consentimento
- [ ] Frontend: `src/features/telehealth/components/TelehealthRoom.tsx`

### T417: Observability Central Page
- [ ] `src/features/admin/pages/ObservabilityPage.tsx` — `/administracao/observabilidade`
- [ ] Painéis: erros por rota (Workers Obs), latência p50/p95/p99, jobs falhos (Workflows), mensagens DLQ (Queues), consumo AI (AI Gateway), sessões Browser Run, transferências R2, queries lentas Neon (pg_stat_statements), taxa falha integrações
- [ ] OTLP export configurado para Grafana/Datadog (opcional)

### T418: Testes Release E
- [ ] `apps/api/src/agents/__tests__/PatientAgent.test.ts` — Data API, RLS, handoff
- [ ] `apps/api/src/agents/__tests__/SupervisorAgent.test.ts` — orquestração, priorização, regras
- [ ] `apps/api/src/workflows/__tests__/documentFactory.test.ts` — geração, validação, versionamento
- [ ] `apps/api/src/workflows/__tests__/accessibilityAudit.test.ts`
- [ ] `apps/api/src/workflows/__tests__/integrationValidator.test.ts`
- [ ] `tests/e2e/agent-chat.spec.ts` — fluxo completo chat → tool → aprovação → evidência
- [ ] `tests/e2e/patient-portal.spec.ts`
- [ ] `tests/e2e/supervisor.spec.ts`

---

## Dependências Entre Tasks

```
T001 → T002 → T004, T006
T003 → T004
T004 → T005, T007
T005 → T009
T006 → T007
T007 → T008
T009 → T105, T106, T203, T301, T309, T401, T405

T101 → T102 → T103
T101 → T104, T105, T106
T105 → T107
T106 → T107

T201 → T203
T202 → T203, T204
T203 → T206
T204 → T007 (integration)
T205 → T006

T301 → T302 → T304
T303 → T302
T305 → T306, T307
T308 → T309 → T310
T311 → T312
T309 → T311

T402 → T401, T403
T403 → T404
T401 → T404
T405 → T406
T407 → T408 → T409
T410, T411 independent
T412 independent (CI)
T413 independent (CLI)
T414 independent (infra)
T415, T416 independent (bindings)
T417 independent (frontend)
```

---

## Estimativa de Esforço (Story Points)

| Release | Tasks | SP Total | Semanas |
|---|---|---|---|
| A | 10 | 34 | 2 |
| B | 8 | 28 | 2 |
| C | 7 | 25 | 2 |
| D | 13 | 52 | 3 |
| E | 18 | 68 | 4 |
| **Total** | **56** | **207** | **13** |

---

## Critérios de Aceitação Globais

- [ ] Todos os 56 tasks concluídos com DoD
- [ ] 100% cobertura de testes novos (unit + integration)
- [ ] Zero vulnerabilidades críticas (npm audit, SAST)
- [ ] Lint + TypeScript strict clean
- [ ] Deploy produção validado em staging
- [ ] Documentação: ADRs para decisões arquiteturais, README atualizado
- [ ] Grounded citations válidas em todos os docs