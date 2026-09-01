# Plan: Plataforma Unificada de Agentes Clínicos

## Contexto Técnico

**Stack Atual (Confirmado via inspeção):**
- Cloudflare Workers (Hono) — `apps/api/`, `compatibility_date = 2026-06-06`
- React 19.2 + Vite 8 + Tailwind v4 + Shadcn/Radix — `src/`, `apps/web/`
- Neon Postgres 17 + Drizzle ORM + Hyperdrive
- Auth: Neon Auth (JWT, JWKS)
- Bindings `wrangler.toml` confirmados: AI, AI_SEARCH, AI_GATEWAY, AGENT_MEMORY, Browser (`MYBROWSER`), R2 (`MEDIA_BUCKET`, `EXAMS_BUCKET`, `CLINICAL_DOCS_BUCKET`), 12+ Workflows, Queues
- `workersAi.ts`: modelo `translate → @cf/meta/m2m100-1.2b`
- Agents SDK instalado (`@cloudflare/agents`), Puppeteer (`@cloudflare/puppeteer`)
- Agente supervisor existente: `ClinicAgent.ts` com ferramentas aprovadas
- AI Search indexes: Wiki, artigos, exercícios (`cloudflareAiSearch.ts`)
- AI Gateway config: fallback, caching, observability (`aiGateway.ts`)
- Frontend: `WikiAskAI.tsx`, `PageAskAI.tsx`, `AICommandBarPanel.tsx`, `GlobalAIChatWidget.tsx`
- Browser Run SDK implementado: `apps/api/src/lib/browser-run/client.ts` + testes
- Workflow `BrowserAutomationWorkflow` implementado
- Frontend Browser Agents: `BrowserAgentsPage.tsx`, rota `/automacoes/agentes`
- Sidebar com "Central de Agentes" (professionalOnly)
- Deploy produção ativo: `0f749f9a` em `moocafisio.com.br`

**Gaps Identificados:**
- Chat unificado persistente com AI Gateway não existe
- Roteador de sub-agentes não implementado
- AI Search indexes incompletos (falta protocolos, manual, ajuda)
- Clinical Copilot read-only + ações aprovadas não existe
- Patient Portal chatbot via Data API não existe
- External Portal Assistant com Live View não existe
- Visual QA Agent (pós-deploy) não existe
- Scientific Radar não existe
- Evidence-to-Protocol Agent não existe
- Clinic Supervisor Agent (orquestrador) não existe
- Clinical Document Factory não existe
- Accessibility Auditor não existe
- External Integration Validator não existe
- Neon branch automation (CI/CD) não configurado
- Safe mode para operações perigosas não implementado
- Read replica não provisionada
- Data API não habilitada/Configurada
- Separação pgvector vs AI Search não codificada

---

## Constitution Check

| Princípio | Status | Ação |
|---|---|---|
| Spec-Driven (>3 tasks) | ✅ | Esta spec tem 20 US |
| Neon como fonte oficial | ✅ | RLS pattern mantido |
| Workers para APIs rápidas | ✅ | Hono routes |
| Queues para volume assíncrono | ✅ | Bindings confirmados |
| Workflows para processos longos | ✅ | 12+ Workflows configurados |
| Agents SDK para decisão/delegação | ✅ | `ClinicAgent` base existe |
| Browser Run para execução visual | ✅ | SDK + Workflow implementados |
| R2 para artefatos | ✅ | 3 buckets configurados |
| AI Search/Vectorize para conhecimento | ✅ | Indexes parciais existem |
| Observabilidade unificada | ✅ | AI Gateway + Workers Obs |
| PT-BR em UI | ✅ | Convenção mantida |
| TypeScript strict | ✅ | Config herdado |
| Sem glassmorphism | ✅ | Superfícies sólidas |
| Testes Vitest + Playwright | ✅ | 1413+ passando |

---

## Estratégia de Implementação: 5 Ondas (Releases)

### Release A — Fundação Segura (Semanas 1-2)
**Objetivo:** Chat único, persistente, observável, sem ações silenciosas

| Task | Descrição | Arquivos/Áreas |
|---|---|---|
| A.1 | Schema Neon: `agent_sessions`, `agent_messages`, `agent_tool_calls` com RLS | `apps/api/migrations/0208_agent_chat.sql`, `packages/db/src/schema/agent-chat.ts` |
| A.2 | API Chat: `POST /api/agent/chat`, `GET /api/agent/sessions`, `GET /api/agent/sessions/:id/messages` | `apps/api/src/routes/agentChat.ts` |
| A.3 | AI Gateway binding + config: fallback chain, cache semântico, rate limit org, DLP | `apps/api/src/lib/ai/aiGateway.ts` (expandir), `wrangler.toml` |
| A.4 | `AIChatAgent` base com persistência Neon + tool approval flow | `apps/api/src/agents/UnifiedChatAgent.ts` |
| A.5 | Frontend: `GlobalAIChatWidget` unificado (substitui widgets dispersos) | `src/components/ai/UnifiedChatWidget.tsx`, `src/hooks/useAgentChat.ts` |
| A.6 | Roteador de intenção: ferramenta `routeAgentRequest` + sub-agentes stub | `apps/api/src/agents/tools/routeAgentRequest.ts` |
| A.7 | Testes: chat persistência, AI Gateway fallback, tool approval | `apps/api/src/routes/__tests__/agentChat.test.ts` |

### Release B — Conhecimento (Semanas 2-3)
**Objetivo:** Busca global + Wiki/artigo/exercícios/ajuda com fontes

| Task | Descrição | Arquivos/Áreas |
|---|---|---|
| B.1 | AI Search indexes completos: Wiki, artigos, exercícios, protocolos, manual plataforma, ajuda | `apps/api/src/lib/cloudflareAiSearch.ts` (expandir), scripts de indexação |
| B.2 | Indexação contínua: Queue consumer para sync automático | `apps/api/src/queues/aiSearchIndexer.ts` |
| B.3 | Busca global UI: barra Ctrl+K, modal, bolha contextual, chat full-page | `src/components/ai/GlobalSearchBar.tsx`, `src/components/ai/SearchModal.tsx` |
| B.4 | Wiki Knowledge Chatbot: sub-agente `wiki` com citações | `apps/api/src/agents/subagents/WikiAgent.ts` |
| B.5 | Platform Help Chatbot: sub-agente `help` com docs plataforma | `apps/api/src/agents/subagents/HelpAgent.ts` |
| B.6 | Integração WikiAskAI/PageAskAI → novo sistema unificado | `src/features/wiki/components/WikiAskAI.tsx` (refatorar) |
| B.7 | Testes: busca híbrida, citações, filtros | `apps/api/src/lib/__tests__/aiSearch.test.ts` |

### Release C — Clínica Read-Only + Ações Aprovadas (Semanas 3-4)
**Objetivo:** Assistente prontuário + copiloto diff/aprovação

| Task | Descrição | Arquivos/Áreas |
|---|---|---|
| C.1 | Sub-agente `clinical` read-only: prontuário, evoluções, exames, protocolos, agenda | `apps/api/src/agents/subagents/ClinicalAgent.ts` |
| C.2 | Ferramentas clínicas read-only: `searchPatient`, `getEvolutions`, `getExams`, `getProtocols`, `getSchedule` | `apps/api/src/agents/tools/clinicalRead.ts` |
| C.3 | Ações com aprovação: `createEvolution`, `scheduleAppointment`, `prescribeExercises`, `generateReport` | `apps/api/src/agents/tools/clinicalWrite.ts` |
| C.4 | Diff visual component para aprovação | `src/components/ai/ActionDiffModal.tsx` |
| C.5 | Rastreabilidade: log de aprovação (quem, quando, baseado em quê) | `apps/api/src/routes/agentChat.ts` (expandir), schema `agent_tool_calls` |
| C.6 | Integração com copiloto existente (`runCopilot.ts`) | `apps/api/src/lib/copilot/runCopilot.ts` (refatorar) |
| C.7 | Testes: read-only tools, approval flow, diff rendering | `apps/api/src/agents/__tests__/clinicalAgent.test.ts` |

### Release D — Ações + Browser Run (Semanas 4-6)
**Objetivo:** Workflows aprováveis, QA visual, radar científico, portais com handoff

| Task | Descrição | Arquivos/Áreas |
|---|---|---|
| D.1 | Sub-agente `external` com Browser Run + Live View handoff | `apps/api/src/agents/subagents/ExternalPortalAgent.ts` |
| D.2 | Workflow `ExternalPortalWorkflow`: navega → preenche não-sensível → pausa Live View → retoma → evidência R2/Neon | `apps/api/src/workflows/externalPortal.ts` |
| D.3 | UI Portais Externos: `/automacoes/portais` com lista de portais configurados | `src/features/browser-automation/pages/ExternalPortalsPage.tsx` |
| D.4 | Visual QA Agent: Workflow `VisualQAWorkflow` disparado por deploy | `apps/api/src/workflows/visualQA.ts` |
| D.5 | Rotas críticas configuráveis + coleta evidências (screenshot, a11y tree, console, network) | `apps/api/src/lib/browser-run/qa.ts` |
| D.6 | Schema QA: `qa_audit_runs`, `qa_audit_findings` | `apps/api/migrations/0209_qa_audit.sql` |
| D.7 | Scientific Radar: Workflow `ScientificRadarWorkflow` + sub-agente `scientific` | `apps/api/src/workflows/scientificRadar.ts`, `apps/api/src/agents/subagents/ScientificAgent.ts` |
| D.8 | UI Radar: `/wiki/radar-cientifico`, `/wiki/artigos-em-triagem`, `/wiki/temas-monitorados` | `src/features/wiki/pages/RadarPage.tsx`, `src/features/wiki/pages/TriagePage.tsx` |
| D.9 | Evidence-to-Protocol: Workflow `ProtocolFromEvidenceWorkflow` multi-agente | `apps/api/src/workflows/evidenceToProtocol.ts` |
| D.10 | UI Protocolo: `/wiki/artigos/:id/transformar-em-protocolo`, `/protocolos/em-revisao` | `src/features/wiki/pages/ProtocolBuilderPage.tsx` |
| D.11 | Testes: Live View handoff, QA collection, radar pipeline | `apps/api/src/workflows/__tests__/*.test.ts` |

### Release E — Escala (Semanas 6-8)
**Objetivo:** Paciente, supervisor, Neon seguro, mídia, teleconsulta, observabilidade

| Task | Descrição | Arquivos/Áreas |
|---|---|---|
| E.1 | Sub-agente `patient` via Neon Data API (JWT + RLS) | `apps/api/src/agents/subagents/PatientAgent.ts` |
| E.2 | Neon Data API habilitada + config auth custom + RLS tabelas portal | `apps/api/migrations/0210_patient_portal.sql`, Neon Console |
| E.3 | Patient Portal Chatbot UI integrada no portal paciente | `apps/web/src/pages/PatientPortalChat.tsx` |
| E.4 | Clinic Supervisor Agent: orquestra 8 sub-agentes especialistas | `apps/api/src/agents/SupervisorAgent.ts` |
| E.5 | UI Supervisor: `/smart-dashboard`, `/central-agentes/supervisor`, `/central-agentes/recomendacoes` | `src/features/dashboard/pages/SupervisorDashboard.tsx` |
| E.6 | Clinical Document Factory: templates, geração PDF via Browser Run, validação visual | `apps/api/src/workflows/documentFactory.ts`, `apps/api/src/lib/browser-run/documentFactory.ts` |
| E.7 | UI Documentos: `/documentos/modelos`, `/documentos/gerados`, `/documentos/validar/:token` | `src/features/documents/` |
| E.8 | Accessibility Auditor: Workflow semanal + Turnstile | `apps/api/src/workflows/accessibilityAudit.ts` |
| E.9 | External Integration Validator: Workflow periódico | `apps/api/src/workflows/integrationValidator.ts` |
| E.10 | Neon Branch Automation: GitHub Action cria branch, roda migration, testa, compara, deleta | `.github/workflows/neon-branch.yml` |
| E.11 | Safe Mode: script CLI para operações perigosas com diff + aprovação | `scripts/safe-mode.ts` |
| E.12 | Read Replica provisionada + config Drizzle para analytics | Neon Console, `apps/api/src/db/analytics.ts` |
| E.13 | Stream para vídeos exercícios: upload direto, signed URLs, analytics | `apps/api/src/routes/exerciseVideos.ts`, `wrangler.toml` |
| E.14 | RealtimeKit teleconsulta: sala, waiting room, recording, consent | `apps/api/src/routes/telehealth.ts`, `src/features/telehealth/` |
| E.15 | Observabilidade Central: página `/administracao/observabilidade` consolida erros, latência, jobs, AI, Browser Run, R2, Neon | `src/features/admin/pages/ObservabilityPage.tsx` |
| E.16 | Testes E2E: fluxos completos chat → ação → evidência | `tests/e2e/` |

---

## Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| AI Search indexação lenta/grande volume | Média | Alto | Batch via Queue, indexação incremental, monitorar custos |
| Browser Run Live View bloqueado por portais | Alta | Médio | Fallback Hermes local documentado; lista portais conhecidos |
| Neon branch custos extras | Baixa | Baixo | Branch schema-only para dados sensíveis; auto-delete CI |
| Sub-agentes conflitos de ferramentas | Média | Médio | Namespace tools por agente; registry centralizado |
| AI Gateway custos imprevisíveis | Média | Alto | Rate limit org, cache semântico, alertas orçamento |
| LGPD compliance Patient Portal | Alta | Crítico | RLS testado exaustivamente; auditoria externa |
| TypeScript errors legacy (financeiro) | Certa | Baixo | Isolar; não bloquear novas features |

---

## Definição de Pronto (DoD) por Release

- [ ] Todos testes passam (`pnpm run test`)
- [ ] Lint limpo (`pnpm run lint`)
- [ ] Build sucesso (`pnpm run build`)
- [ ] Deploy staging validado
- [ ] Documentação atualizada (README, ADRs se arquitetural)
- [ ] Grounded citations válidas no plano
- [ ] Code review aprovado (se aplicável)

---

## Próximos Passos Imediatos

1. **Criar tasks.md** detalhado com T001, T002... mapeados às tasks acima
2. **Iniciar Release A.1**: migration Neon para schema de chat
3. **Validar bindings** AI Gateway, AI Search no `wrangler.toml` staging
4. **Configurar Neon Data API** para patient portal (pre-req Release E)