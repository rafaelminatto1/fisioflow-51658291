# Plataforma de Agentes, Chat, AI Search, Browser Run e Neon — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Unificar os chats e recursos de IA já existentes do MoocaFisio em uma plataforma segura de assistentes especializados, com conhecimento via Cloudflare AI Search, ações aprovadas via Agents SDK/Workflows, automação visual via Browser Run e dados oficiais isolados no Neon.

**Architecture:** Um `FisioFlowAssistantAgent` persistente será a entrada conversacional comum, roteando perguntas para subagentes e ferramentas com escopo por papel e contexto. Neon continuará como sistema de registro; AI Search guardará somente conhecimento documental devidamente classificado; Workflows/Queues executarão tarefas duráveis; Browser Run ficará isolado como ferramenta de navegação e evidência visual; AI Gateway centralizará modelos, custos, DLP e observabilidade.

**Tech Stack:** Cloudflare Agents SDK/AIChatAgent, Workers AI, AI Search, AI Gateway, Browser Run, Workflows, Queues, Durable Objects SQLite, R2, React 19, Hono, Neon Postgres 17, Hyperdrive, Drizzle, pgvector, Vitest, Testing Library e Playwright.

---

## 1. Contexto atual confirmado

O projeto já possui:

- `agents@^0.15.0`, `routeAgentRequest()` e vários Durable Objects.
- `ClinicAgent`, `PatientAgent`, `VoiceScribeAgent` e colaboração em tempo real.
- Três instâncias AI Search: `AI_SEARCH`, `AI_SEARCH_PATIENT` e `AI_SEARCH_EXERCISES`.
- AI Gateway configurado em `FISIOFLOW_AI_GATEWAY_URL`.
- Ferramentas clínicas, agenda, busca de pacientes, PubMed e agendamento em `apps/api/src/agents/tools.ts`.
- Chat global em `src/components/ai/GlobalAIChatWidget.tsx` com histórico em `localStorage`.
- Command bar em `src/components/layout/AICommandBarPanel.tsx` usando outro endpoint e outro estado.
- Chat contextual da Wiki em `WikiAskAI.tsx` e `PageAskAI.tsx`.
- `ClinicAgent.chat()` como terceira implementação independente de conversa.
- Busca AI Search com filtro defensivo de organização no Worker, porque o índice builtin compartilhado não oferece isolamento confiável somente por metadata.

### Problemas a resolver antes de expandir

1. Há vários chats, históricos, prompts e registries divergentes.
2. O chat global grava conversas potencialmente clínicas no `localStorage`.
3. `schedule_session` é uma ferramenta mutável que pode ser executada pelo loop atual sem aprovação humana explícita.
4. O registry de modelos está parcialmente duplicado em `apps/api/src/routes/copilot.ts`, contrariando o registry central `workersAi.ts`.
5. Documentos clínicos não devem permanecer em um índice AI Search compartilhado entre organizações.
6. `AGENT_MEMORY` está comentado por indisponibilidade da conta; a primeira versão deve usar Durable Object SQLite, não depender desse beta.
7. O hub Browser Run planejado anteriormente não deve ser presumido como existente: o inventário atual não encontrou o workflow/página `browserAutomation`.

---

## 2. Princípios e limites

- **Read-only por padrão:** consultar pode ser automático; escrever, enviar, publicar, agendar, cancelar, excluir ou atuar em portal externo exige aprovação.
- **Neon é a verdade:** agenda, paciente, prontuário, financeiro e auditoria vêm do banco, não da memória do modelo.
- **RAG não é prontuário:** AI Search indexa Wiki, artigos, protocolos, exercícios, ajuda e educação aprovada. Prontuário é recuperado sob demanda no Neon com RLS.
- **Nenhuma PHI em endpoint público:** snippets públicos de AI Search serão usados apenas para conteúdo realmente público; áreas internas passam pelo Worker autenticado.
- **Menor privilégio:** ferramentas são liberadas por role, organização, tela e recurso.
- **Humano no circuito:** o frontend sempre mostra dados, consequências e botão Aprovar/Rejeitar.
- **Evidência visível:** respostas clínicas exibem fontes; ações exibem tool calls e resultados.
- **Execução durável:** tarefas longas deixam o chat livre e retornam por notificação.
- **Modelos substituíveis:** toda inferência passa pelo registry e pelo AI Gateway.

---

## 3. Arquitetura-alvo

```text
React AssistantShell / Ctrl+K / painéis contextuais
              │ WebSocket + JWT
              ▼
FisioFlowAssistantAgent (AIChatAgent, um por usuário/org)
              │
              ├── KnowledgeAgent ── AI Search (Wiki/artigos/protocolos)
              ├── ClinicalContextAgent ── Neon RLS (somente paciente autorizado)
              ├── OperationsAgent ── agenda/tarefas/financeiro
              ├── ExerciseAgent ── AI_SEARCH_EXERCISES
              ├── PatientEducationAgent ── AI_SEARCH_PATIENT
              ├── ResearchAgent ── PubMed/radar científico
              └── BrowserAgent ── Browser Run + Live View
                     │
                     ├── Workflows: processos duráveis/aprovações
                     ├── Queues: ingestão, fan-out e retries
                     ├── R2: artefatos privados e evidências
                     └── Neon: jobs, auditoria, fontes e resultados

Todas as inferências → Workers AI/terceiros → AI Gateway
```

Cloudflare oferece chat persistente, streaming retomável, ferramentas server/client-side e aprovação no `AIChatAgent/useAgentChat`.[2] AI Search suporta R2, website, arquivos, busca híbrida, reranking, filtros, query rewrite, namespaces, bindings e MCP.[5] Workflows suporta pausas, retries e eventos externos; Browser Run suporta Quick Actions, CDP, Live View, handoff e gravação.[1][3]

---

# Ondas de implementação

## Onda 0 — Especificação, segurança e compatibilidade

### Task 1: Criar especificação e matriz de risco

**Objective:** Definir histórias, critérios de aceite, classes de dados, papéis e operações que exigem aprovação.

**Files:**
- Create: `specs/ai-agent-platform/spec.md`
- Create: `specs/ai-agent-platform/plan.md`
- Create: `specs/ai-agent-platform/tasks.md`
- Create: `docs/ai/assistant-security-model.md`

**Steps:**
1. Inventariar todos os endpoints/chats/ferramentas existentes.
2. Classificar ferramentas como `read`, `draft`, `write`, `external`, `destructive`.
3. Definir matriz role × ferramenta × contexto.
4. Proibir PHI em AI Search público, logs, AI Gateway sem DLP e armazenamento local do navegador.
5. Definir cenários de ataque: prompt injection, cross-tenant, tool escalation, replay de aprovação, SSRF e vazamento de contexto.
6. Revisar a Constituição e registrar os gates.

**Acceptance:** Nenhuma ferramenta mutável fica sem política explícita; cada fonte de dados tem proprietário e regra de retenção.

### Task 2: Fazer spike de upgrade do Agents SDK

**Objective:** Confirmar APIs atuais antes de alterar produção.

**Files:**
- Create: `apps/api/src/agents/__tests__/aiChatAgent.spike.test.ts`
- Modify later, only after spike: `apps/api/package.json`
- Modify later: `apps/api/wrangler.toml`

**Steps:**
1. Criar branch Neon temporária e branch Git de implementação.
2. Verificar a versão compatível de `agents`, `@cloudflare/ai-chat`, `ai` e `workers-ai-provider`.
3. Provar em teste mínimo: persistência, streaming, reconexão, approval request e tool output.
4. Confirmar necessidade de `new_sqlite_classes` e eventual `LOADER` para browser tools.
5. Não atualizar dependências se o spike não passar no dry-run Wrangler.

**Acceptance:** Chat mínimo conectado por WebSocket, retomável e com uma ferramenta aprovada, sem regressão nos Durable Objects existentes.

---

## Onda 1 — Runtime conversacional unificado

### Task 3: Criar o agente principal e políticas de ferramentas

**Objective:** Substituir loops paralelos por um runtime único e auditável.

**Files:**
- Create: `apps/api/src/agents/FisioFlowAssistantAgent.ts`
- Create: `apps/api/src/agents/policies/toolPolicy.ts`
- Create: `apps/api/src/agents/policies/contextPolicy.ts`
- Create: `apps/api/src/agents/tools/readTools.ts`
- Create: `apps/api/src/agents/tools/writeTools.ts`
- Modify: `apps/api/src/agents/tools.ts`
- Modify: `apps/api/src/index.ts`
- Modify: `apps/api/src/types/env.ts`
- Modify: `apps/api/wrangler.toml`
- Test: `apps/api/src/agents/__tests__/FisioFlowAssistantAgent.test.ts`
- Test: `apps/api/src/agents/__tests__/toolPolicy.test.ts`

**TDD cycle:**
1. Testar que paciente não recebe ferramenta profissional.
2. Testar que leitura autorizada executa sem aprovação.
3. Testar que agendar/cancelar/enviar/publicar retorna `approval-requested`.
4. Testar que aprovação expirada, de outro usuário ou de outra organização falha fechada.
5. Implementar o agente e as políticas mínimas.
6. Executar testes e Wrangler dry-run.

**Acceptance:** `schedule_session` e qualquer ação mutável nunca executam sem aprovação válida e auditada.

### Task 4: Centralizar modelos e AI Gateway

**Objective:** Remover IDs de modelos duplicados e obter custo, fallback e segurança centralizados.

**Files:**
- Modify: `apps/api/src/routes/copilot.ts`
- Modify: `apps/api/src/lib/ai/aiGateway.ts`
- Modify: `apps/api/src/lib/ai/callAI.ts`
- Modify: `apps/api/src/lib/workersAi.ts`
- Create: `apps/api/src/lib/ai/assistantRouting.ts`
- Test: `apps/api/src/lib/ai/__tests__/assistantRouting.test.ts`

**Steps:**
1. Mapear tarefas para aliases do registry, nunca strings `@cf/...` fora dele.
2. Enviar metadata não sensível: org hash, role, feature, agent e task.
3. Ativar rate limit, retries e fallback por categoria.
4. Desabilitar cache para contexto clínico; permitir cache apenas para conhecimento público estável.
5. Configurar DLP/guardrails e política de logs para PHI.
6. Criar painel de custo por feature/role/model.

**Acceptance:** Toda inferência do novo runtime aparece no AI Gateway e respeita política de cache e DLP.[16]

---

## Onda 2 — Uma única experiência de chat

### Task 5: Criar `AssistantShell` reutilizável

**Objective:** Unificar bolha global, página completa, command bar e painéis contextuais.

**Files:**
- Create: `src/features/assistant/components/AssistantShell.tsx`
- Create: `src/features/assistant/components/AssistantMessage.tsx`
- Create: `src/features/assistant/components/ToolApprovalCard.tsx`
- Create: `src/features/assistant/components/SourceList.tsx`
- Create: `src/features/assistant/hooks/useFisioFlowAssistant.ts`
- Create: `src/features/assistant/types.ts`
- Test: `src/features/assistant/components/__tests__/AssistantShell.test.tsx`

**Steps:**
1. Testar streaming, recuperação, fontes e estado de ferramenta.
2. Testar teclado, foco, leitor de tela e mobile.
3. Renderizar Aprovar/Rejeitar com descrição da consequência.
4. Mostrar jobs em segundo plano e artefatos.
5. Persistir conversa no Agent, não no `localStorage`.

**Acceptance:** Uma conversa continua entre páginas/dispositivos e não deixa conteúdo clínico no armazenamento local.

### Task 6: Migrar as superfícies existentes sem duplicação

**Objective:** Reusar o mesmo Agent e componentes em todas as entradas.

**Files:**
- Modify: `src/components/ai/GlobalAIChatWidget.tsx`
- Modify: `src/components/layout/AICommandBarPanel.tsx`
- Modify: `src/features/wiki/components/WikiAskAI.tsx`
- Modify: `src/features/wiki/components/PageAskAI.tsx`
- Modify: `src/components/layout/RouterLayouts.tsx`
- Create: `src/pages/AssistantPage.tsx`
- Modify: `src/routes/router.tsx`
- Test: `src/features/assistant/__tests__/assistantSurfaces.test.tsx`

**Steps:**
1. Migrar histórico local para o servidor somente com consentimento e, depois, apagar a chave antiga.
2. Fazer `Ctrl+K` separar navegação, busca e conversa.
3. Permitir contexto explícito: `wikiPage`, `article`, `patient`, `exercise`, `finance`.
4. Manter respostas da Wiki com fontes clicáveis.
5. Deprecar gradualmente `/api/ai-insights/chat`, `/api/copilot/chat` e chamadas one-shot após telemetria confirmar paridade.

**Acceptance:** Não existem dois históricos ou dois loops de ferramenta para a mesma conversa.

---

## Onda 3 — Conhecimento e busca confiável

### Task 7: Definir domínios AI Search e saneamento de ingestão

**Objective:** Impedir mistura de conteúdo público, interno, paciente e tenant-specific.

**Files:**
- Modify: `apps/api/src/lib/cloudflareAiSearch.ts`
- Modify: `apps/api/src/workflows/wikiSync.ts`
- Modify: `apps/api/src/workflows/knowledgeSync.ts`
- Review/modify: `apps/api/src/lib/clinicalDocsIndexing.ts`
- Create: `apps/api/src/lib/aiSearch/dataClassification.ts`
- Create: `apps/api/src/lib/aiSearch/sourceRegistry.ts`
- Test: `apps/api/src/lib/aiSearch/__tests__/tenantIsolation.test.ts`

**Decision:**
- `AI_SEARCH`: Wiki, artigos, protocolos e conteúdo global/curado.
- `AI_SEARCH_PATIENT`: educação aprovada para pacientes, sem prontuários.
- `AI_SEARCH_EXERCISES`: exercícios e vídeos autorizados.
- Nova `AI_SEARCH_HELP` somente quando o manual estiver curado.
- Prontuário, agenda, financeiro, mensagens e tarefas permanecem no Neon.

**Steps:**
1. Bloquear indexação de PHI e documentos tenant-specific no índice compartilhado.
2. Exigir metadata: `source`, `visibility`, `language`, `editorial_status`, `patient_visible`, `updated_at`.
3. Criar allowlist de caminhos e MIME.
4. Testar contaminação cruzada entre duas organizações.
5. Só usar endpoint público para ajuda/conteúdo verdadeiramente público; internos passam pelo Worker autenticado.

**Acceptance:** Um teste adversarial não consegue recuperar conteúdo de outra organização nem PHI.

### Task 8: Implementar busca global e chats de conhecimento

**Objective:** Entregar valor de baixo risco antes de habilitar ações.

**Files:**
- Create: `apps/api/src/agents/subagents/KnowledgeAgent.ts`
- Create: `apps/api/src/agents/subagents/ExerciseAgent.ts`
- Create: `src/features/search/GlobalSearchModal.tsx`
- Modify: `src/components/layout/AICommandBarPanel.tsx`
- Modify: `src/features/wiki/pages/ArticleDetailPage.tsx`
- Modify: `src/pages/exercises/ExercisesLibraryPage.tsx`
- Create: `src/pages/HelpAssistantPage.tsx`

**Features:**
1. `Ctrl+K`: pacientes via Neon; Wiki/protocolos/exercícios/ajuda via AI Search.
2. “Pergunte à Wiki” com citações.
3. Chat restrito ao artigo aberto.
4. Busca semântica de exercícios com filtros.
5. Ajuda contextual baseada na rota.

**Acceptance:** Toda resposta de conhecimento apresenta fontes ou declara explicitamente que não encontrou evidência.

---

## Onda 4 — Contexto clínico seguro

### Task 9: Criar assistente contextual do paciente somente leitura

**Objective:** Resumir o prontuário sem indexá-lo em AI Search.

**Files:**
- Create: `apps/api/src/agents/subagents/ClinicalContextAgent.ts`
- Create: `apps/api/src/agents/tools/patientReadTools.ts`
- Modify: `src/pages/patients/PatientProfilePage.tsx`
- Create: `src/components/patient/PatientAssistantTab.tsx`
- Test: `apps/api/src/agents/__tests__/ClinicalContextAgent.auth.test.ts`
- Test: `src/components/patient/__tests__/PatientAssistantTab.test.tsx`

**Steps:**
1. Consultar Neon sob transação/escopo de organização.
2. Reduzir campos ao mínimo necessário.
3. Acrescentar conhecimento curado do AI Search separadamente.
4. Citar sessões, avaliações e datas utilizadas.
5. Bloquear diagnósticos, fatos inventados e alterações silenciosas.

**Acceptance:** O agente não acessa paciente de outra organização e a resposta indica claramente origem clínica versus evidência documental.

### Task 10: Copiloto de evolução com diff e aprovação

**Objective:** Sugerir melhorias sem sobrescrever texto profissional.

**Files:**
- Create: `apps/api/src/agents/tools/evolutionDraftTools.ts`
- Create: `src/features/evolution/components/EvolutionCopilotPanel.tsx`
- Test: `src/features/evolution/components/__tests__/EvolutionCopilotPanel.test.tsx`

**Flow:** original → sugestão → diff → aplicar/editar/descartar → auditoria.

**Acceptance:** Nenhuma evolução é salva automaticamente; o texto original permanece recuperável.

---

## Onda 5 — Ações, Workflows e Browser Run

### Task 11: Transformar ações em Workflows aprováveis

**Objective:** Tirar operações demoradas do request/chat e garantir idempotência.

**Files:**
- Create: `apps/api/src/workflows/assistantActionWorkflow.ts`
- Create: `apps/api/src/routes/assistantApprovals.ts`
- Create migration: próximo número sequencial após o maior existente
- Modify: `packages/db/src/schema/*` no schema correspondente
- Test: `apps/api/src/workflows/assistantActionWorkflow.test.ts`

**Ações iniciais:** agendar sessão, criar tarefa, gerar documento e iniciar importação de artigo.

**Acceptance:** retry não duplica registros; aprovação registra ator, payload hash, horário e resultado.

### Task 12: Construir Browser Automation Hub

**Objective:** Implementar, sem presumir arquivos anteriores, a camada comum de Browser Run.

**Files:**
- Create: `apps/api/src/lib/browserRun/client.ts`
- Create: `apps/api/src/workflows/browserAutomationWorkflow.ts`
- Create: `apps/api/src/routes/browserJobs.ts`
- Create: `src/features/browser-automation/pages/BrowserAutomationHub.tsx`
- Create: `src/features/browser-automation/services/browserJobsApi.ts`
- Modify: `apps/api/wrangler.toml`
- Modify: `apps/api/src/types/env.ts`
- Modify: `src/components/layout/Sidebar.tsx`

**Capabilities por ordem:**
1. Quick Actions para PDF/snapshot/JSON.
2. QA visual pós-deploy.
3. Radar científico público.
4. Portal externo com Live View/handoff.
5. Evidência visual e gravação.

**Security tests:** SSRF, redirects, DNS/private IP, secrets em input, cancelamento real, isolamento R2/Neon e expiração de Live View.

**Acceptance:** login/MFA/CAPTCHA nunca são armazenados; o usuário controla o handoff; jobs são canceláveis e idempotentes.[1]

### Task 13: Radar científico e evidência → protocolo

**Objective:** Automatizar descoberta sem publicar conteúdo não revisado.

**Files:**
- Create: `apps/api/src/agents/subagents/ResearchAgent.ts`
- Create: `apps/api/src/workflows/scientificRadarWorkflow.ts`
- Create: `src/features/wiki/pages/ScientificRadarPage.tsx`
- Modify: `src/features/wiki/components/dialogs/EvidenceToProtocolDialog.tsx`

**State machine:** `discovered → triage → reviewed → approved → published`.

**Acceptance:** DOI/PMID deduplicados; publicação sempre humana; sínteses guardam fontes e versão do modelo.

---

## Onda 6 — Paciente, operações e expansão Cloudflare

### Task 14: Assistente educativo do paciente

**Objective:** Responder somente a conteúdo aprovado e escalar risco.

**Files:**
- Create: `apps/api/src/agents/subagents/PatientEducationAgent.ts`
- Create: `src/features/patient-portal/PatientAssistant.tsx`
- Modify: `apps/api/src/lib/cloudflareAiSearch.ts`

**Acceptance:** sem diagnóstico/prescrição; sinais de alerta interrompem o chat e orientam contato/emergência conforme política clínica.

### Task 15: Supervisor da clínica e analytics em read replica

**Objective:** Gerar briefings e recomendações sem competir com escrita operacional.

**Files:**
- Refactor: `apps/api/src/agents/ClinicAgent.ts`
- Create: `apps/api/src/agents/subagents/OperationsAgent.ts`
- Create: `apps/api/src/lib/db/readReplica.ts`
- Create: `src/pages/agents/ClinicSupervisorPage.tsx`

**Neon:** criar read replica para relatórios, IA e análises pesadas; manter primary para agenda/prontuário/escrita.[12]

**Acceptance:** indisponibilidade da replica degrada para “dados indisponíveis”, não para escrita no primary nem resposta inventada.

### Task 16: Epics posteriores, atrás de feature flags

Implementar somente depois das ondas anteriores estarem estáveis:

- Cloudflare Stream: vídeos de exercícios, signed URLs e analytics.[6]
- Cloudflare Images: thumbnails, variantes e remoção de EXIF.[9]
- RealtimeKit: teleconsulta, sala de espera, gravação/transcrição.[7]
- Email Workers: triagem de laudos, encaminhamentos, NFSe e artigos.
- Turnstile: pré-cadastro, NPS, agendamento e uploads públicos.
- R2 events + Queues: ingestão assíncrona, MIME, thumbnails, OCR e indexação.[4][8]

---

## Onda 7 — Neon, observabilidade e rollout

### Task 17: Branch Neon por PR e modo seguro

**Objective:** Testar migrations, agentes e operações em cópia isolada antes da produção.

**Files:**
- Create: `.github/workflows/neon-branch-preview.yml`
- Create: `scripts/neon/branch-preview.mjs`
- Create: `scripts/neon/branch-cleanup.mjs`
- Modify: `docs/deployment-checklist.md`

**Flow:** abrir PR → branch Neon com TTL → migrations/tests → schema diff → fechar PR → apagar branch. Neon branches são copy-on-write e podem ser temporárias.[11]

**Acceptance:** nenhuma migration clínica chega à produção sem branch, down/recovery plan e diff aprovado.

### Task 18: Observabilidade e avaliações

**Objective:** Medir segurança, qualidade, custo e confiabilidade antes de ampliar acesso.

**Files:**
- Create: `apps/api/src/lib/ai/evaluation/assistantEvalSuite.ts`
- Create: `apps/api/src/lib/observability/assistantTelemetry.ts`
- Create: `src/pages/admin/AssistantObservabilityPage.tsx`
- Modify: `apps/api/src/lib/ai/aiGateway.ts`

**Métricas:** groundedness, fonte válida, cross-tenant leakage, tool success, approval rejection, latency, fallback, tokens, custo, cache, DLP, Browser Run failures e Workflow recovery.

**Acceptance:** painel por feature/role/model; alertas para vazamento, custo anômalo, ferramentas falhas e respostas sem fonte. Workers Observability oferece logs, traces, métricas e exportação OTLP.[10]

### Task 19: Rollout progressivo

1. Staff interno: chat de ajuda e Wiki, read-only.
2. Profissionais selecionados: prontuário read-only e exercícios.
3. Todos os profissionais: ações aprováveis.
4. Pacientes: educação aprovada e agenda assistida.
5. Portais externos/Browser Run somente após auditoria e runbooks.

Feature flags por organização, role e módulo; kill switch global de ferramentas mutáveis.

---

## 4. Ordem recomendada de entrega

### Release A — Fundação segura

- Tasks 1–6
- Resultado: um chat persistente, único, observável e sem ações silenciosas.

### Release B — Conhecimento

- Tasks 7–8
- Resultado: busca global, Wiki, artigo, exercícios e ajuda com fontes.

### Release C — Clínica read-only

- Tasks 9–10
- Resultado: assistente do prontuário e copiloto com diff/aprovação.

### Release D — Ações e Browser Run

- Tasks 11–13
- Resultado: workflows aprováveis, QA, radar e portais com handoff.

### Release E — Escala e novos canais

- Tasks 14–19
- Resultado: paciente, supervisor, Neon seguro, mídia, teleconsulta e observabilidade.

---

## 5. Testes e validação obrigatórios

### Unitários

- Tool policy por role/contexto.
- Tenant isolation em Neon e AI Search.
- Aprovação, expiração e replay.
- Routing de modelo e política de cache.
- Sanitização de tool output e citações.

### Integração

- Agent WebSocket + reconexão.
- Agent → AI Search → resposta com fontes.
- Agent → Neon RLS → paciente autorizado.
- Agent → Workflow → aprovação → resultado.
- R2 → Queue → indexação.
- AI Gateway logs sem PHI.

### E2E

- `Ctrl+K` busca e conversa.
- Chat da Wiki/artigo.
- Assistente do paciente read-only.
- Agendamento bloqueado até aprovação.
- Job longo continua após fechar a tela.
- Browser Run Live View e handoff.
- Paciente/recepcionista não veem ferramentas profissionais.

### Gates finais

```bash
pnpm run test
pnpm run lint
pnpm run build
pnpm run fmt
```

Além disso:

- Branch Neon com migrations aplicadas e rollback ensaiado.
- Wrangler dry-run de staging e production.
- Teste visual Browser Run das rotas críticas.
- Revisão independente de segurança.
- Canary em uma organização antes do rollout geral.

---

## 6. Riscos e decisões abertas

1. **Versão do Agents SDK:** docs atuais apresentam APIs que podem exigir upgrade além de `agents@0.15.0`; resolver no spike.
2. **Isolamento AI Search:** não confiar em metadata filters como barreira de segurança; PHI fica fora do índice compartilhado.
3. **Histórico antigo em localStorage:** migrar com consentimento ou apagar; não enviar silenciosamente conteúdo clínico ao servidor.
4. **AGENT_MEMORY indisponível:** usar Durable Object SQLite; reavaliar somente quando a conta liberar o beta.
5. **Modelos antigos:** validar todos contra `DEPRECATED_MODELS_2026_05_30` e registry central.
6. **Browser Run detectável:** manter Hermes/local browser para SSO institucional e sites que bloqueiam bots.
7. **Read replica é eventual:** não usar para confirmar escrita recém-realizada.
8. **Data API:** usar apenas em superfícies com JWT/RLS testados; ela não substitui o Worker em lógica sensível.[13]
9. **Escopo:** Stream, Realtime, Images e Email Workers ficam fora do MVP para evitar dispersão.

---

## 7. Pesquisa realizada

- Documentação oficial atualizada via `llms.txt` de Agents, AI Search, AI Gateway, Browser Run e Neon.
- Context7 direto: `/websites/developers_cloudflare_agents` e `/llmstxt/neon_llms_txt`.
- MCP `rafalegollas`: consultou o servidor `upstash-context7-mcp` e confirmou padrões atuais de approval workflow, `useAgentChat`, Browser tools e Durable Objects.
- Inventário do repositório confirmou componentes, agents, bindings e duplicações descritas neste plano.

## Sources

[1] https://developers.cloudflare.com/browser-run
[2] https://developers.cloudflare.com/agents
[3] https://developers.cloudflare.com/workflows
[4] https://developers.cloudflare.com/queues
[5] https://developers.cloudflare.com/ai-search
[6] https://developers.cloudflare.com/stream
[7] https://developers.cloudflare.com/realtime
[8] https://developers.cloudflare.com/r2
[9] https://developers.cloudflare.com/images
[10] https://developers.cloudflare.com/workers/observability
[11] https://neon.com/docs/introduction/branching
[12] https://neon.com/docs/introduction/read-replicas
[13] https://neon.com/docs/data-api/get-started
[16] https://developers.cloudflare.com/vectorize — Vectorize
