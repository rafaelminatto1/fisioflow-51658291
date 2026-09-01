# Plataforma Unificada: Agentes Clínicos, AI Search, Browser Run e Neon — Implementation Plan Consolidado

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Unificar todos os recursos de IA, automação visual, busca inteligente e dados oficiais em uma plataforma coesa, segura e escalável para o MoocaFisio, integrando:
- **Agents SDK** como cérebro orquestrador
- **AI Search** como camada de conhecimento documental
- **Browser Run** como camada de execução visual e evidência
- **Workflows/Queues** como orquestração durável
- **Neon** como fonte de verdade dos dados clínicos e operacionais
- **R2/Stream/Images/Realtime** como mídia e tempo real
- **AI Gateway** como observabilidade, custos, fallback e DLP centralizados

---

## Visão Arquitetural Unificada

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React 19)                          │
│  AssistantShell / Ctrl+K / Painéis Contextuais / Portal Paciente    │
└────────────────────────────┬────────────────────────────────────────┘
                             │ WebSocket + JWT
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│              FisioFlowAssistantAgent (AIChatAgent)                  │
│         Um por usuário/org — estado persistente em DO SQLite        │
└────────────────────────────┬────────────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        ▼                    ▼                    ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│ KnowledgeAgent│    │ClinicalAgent  │    │OperationsAgent│
│ AI_SEARCH     │    │ Neon RLS      │    │Agenda/Tasks/  │
│ (Wiki/Proto/  │    │(somente       │    │Financeiro     │
│  Artigos)     │    │ paciente      │    │               │
└───────┬───────┘    │ autorizado)   │    └───────┬───────┘
        │            └───────┬───────┘            │
        │                    │                    │
        ▼                    ▼                    ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│ExerciseAgent  │    │PatientEduAgent│    │ ResearchAgent │
│AI_SEARCH_EXER │    │AI_SEARCH_PAT  │    │ PubMed/Radar  │
└───────┬───────┘    └───────┬───────┘    └───────┬───────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    BrowserAgent (Browser Run)                       │
│  Quick Actions / CDP / Playwright / Live View / Handoff / Gravação  │
└────────────────────────────┬────────────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────┐
        ▼                    ▼                    ▼
┌───────────────┐    ┌───────────────┐    ┌───────────────┐
│  Workflows    │    │    Queues     │    │      R2       │
│ Processos     │    │ Ingestão,     │    │ PDFs, screens,│
│ duráveis,     │    │ fan-out,      │    │ vídeos,       │
│ aprovações    │    │ retries, DLQ  │    │ evidências    │
└───────────────┘    └───────────────┘    └───────────────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        NEON POSTGRES 17                             │
│  Primary: agenda, prontuário, financeiro, auditoria, jobs          │
│  Read Replica: analytics, BI, supervisor, IA pesada                │
│  Branch por PR: testes isolados, migrations seguras                │
│  Data API: portal paciente, mobile, integrações controladas        │
└─────────────────────────────────────────────────────────────────────┘

Todas as inferências → Workers AI / terceiros → AI Gateway (caching, rate limit, fallback, DLP, observabilidade)
```

---

## Mapeamento de Necessidade → Ferramenta (Consolidado)

| Necessidade | Ferramenta Correta | Justificativa |
|---|---|---|
| Capturar PDF, screenshot, Markdown, JSON | Browser Run Quick Actions | Stateless, single HTTP request |
| Navegar várias páginas mantendo sessão | Browser Run + Playwright/CDP | Full browser control |
| Esperar usuário fazer login/MFA/CAPTCHA | Live View + Human-in-the-Loop | Handoff seguro, credenciais não saem do usuário |
| Processo que dura minutos/horas/dias | Cloudflare Workflows | Persistência, retries, pausas, eventos externos |
| Grande volume de tarefas independentes | Cloudflare Queues | Batching, buffering, delays, dead-letter |
| Decidir, planejar, delegar tarefas | Cloudflare Agents SDK | Estado persistente, ferramentas, sub-agentes, agendamento |
| Consultar dados oficiais do sistema | Neon Postgres (Primary) | ACID, RLS, transacional |
| Consultar documentos e conhecimento | AI Search / Vectorize | RAG, busca híbrida, indexação contínua |
| Analytics pesadas, relatórios, IA | Neon Read Replica | Offload do primary, eventually consistent |
| Testar migrations/agentes isoladamente | Neon Branch (copy-on-write) | Zero impacto no parent, TTL automático |
| Vídeos de exercícios, adaptive bitrate | Cloudflare Stream | Upload direto, signed URLs, analytics |
| Teleconsulta, sala de espera, gravação | Cloudflare RealtimeKit | Componentes prontos, SFU gerenciado |
| Imagens clínicas, thumbnails, EXIF strip | Cloudflare Images | Variantes, transformação no edge |
| Ingestão assíncrona de arquivos | R2 Events → Queues | Pipeline desacoplado, MIME, OCR, indexação |
| Email como entrada documental | Email Workers | Allowlist, triagem, encaminhamento |
| CAPTCHA invisível em formulários públicos | Turnstile | WCAG 2.2 AA, managed/non-interactive/invisible |
| Observabilidade unificada | Workers Observability | Logs, traces, métricas, Query Builder, OTLP |

---

## Princípios e Limites (Não Negociáveis)

1. **Read-only por padrão** — consultar pode ser automático; escrever, enviar, publicar, agendar, cancelar, excluir ou atuar em portal externo exige aprovação humana explícita
2. **Neon é a verdade** — agenda, paciente, prontuário, financeiro e auditoria vêm do banco, não da memória do modelo
3. **RAG não é prontuário** — AI Search indexa Wiki, artigos, protocolos, exercícios, ajuda e educação aprovada. Prontuário é recuperado sob demanda no Neon com RLS
4. **Nenhuma PHI em endpoint público** — snippets públicos de AI Search serão usados apenas para conteúdo realmente público; áreas internas passam pelo Worker autenticado
5. **Menor privilégio** — ferramentas são liberadas por role, organização, tela e recurso
6. **Humano no circuito** — o frontend sempre mostra dados, consequências e botão Aprovar/Rejeitar
7. **Evidência visível** — respostas clínicas exibem fontes; ações exibem tool calls e resultados
8. **Execução durável** — tarefas longas deixam o chat livre e retornam por notificação
9. **Modelos substituíveis** — toda inferência passa pelo registry central (`workersAi.ts`) e pelo AI Gateway
10. **Credenciais institucionais ficam no Hermes local** — nunca no Cloudflare, nunca no Neon, nunca no R2

---

## Ondas de Implementação

### ONDA 0 — Especificação, Segurança e Compatibilidade (Fundação)

#### Task 0.1: Criar especificação completa e matriz de risco
- **Arquivos:** `specs/ai-agent-platform/spec.md`, `specs/ai-agent-platform/plan.md`, `specs/ai-agent-platform/tasks.md`, `docs/ai/assistant-security-model.md`
- **Entregáveis:** Histórias P1/P2/P3, acceptance scenarios, classes de dados, papéis, operações que exigem aprovação, cenários de ataque (prompt injection, cross-tenant, tool escalation, replay de aprovação, SSRF, vazamento de contexto)
- **Gate:** Constituição revisada e gates registrados

#### Task 0.2: Spike de upgrade do Agents SDK
- **Arquivos:** `apps/api/src/agents/__tests__/aiChatAgent.spike.test.ts`, branch Neon temporária, branch Git
- **Validar:** APIs atuais de `agents`, `@cloudflare/ai-chat`, `ai`, `workers-ai-provider`; persistência, streaming, reconexão, approval request, tool output
- **Gate:** Chat mínimo conectado por WebSocket, retomável, com uma ferramenta aprovada, sem regressão nos DOs existentes

---

### ONDA 1 — Runtime Conversacional Unificado

#### Task 1.1: Criar agente principal e políticas de ferramentas
- **Arquivos:** `apps/api/src/agents/FisioFlowAssistantAgent.ts`, `apps/api/src/agents/policies/toolPolicy.ts`, `apps/api/src/agents/policies/contextPolicy.ts`, `apps/api/src/agents/tools/readTools.ts`, `apps/api/src/agents/tools/writeTools.ts`, modificações em `tools.ts`, `index.ts`, `env.ts`, `wrangler.toml`
- **TDD:** Paciente não recebe ferramenta profissional; leitura autorizada executa sem aprovação; agendar/cancelar/enviar/publicar retorna `approval-requested`; aprovação expirada/de outro usuário/outra org falha fechada
- **Gate:** Nenhuma ação mutável executa sem aprovação válida e auditada

#### Task 1.2: Centralizar modelos e AI Gateway
- **Arquivos:** `apps/api/src/routes/copilot.ts`, `apps/api/src/lib/ai/aiGateway.ts`, `apps/api/src/lib/ai/callAI.ts`, `apps/api/src/lib/workersAi.ts`, novo `assistantRouting.ts`
- **Ações:** Mapear tarefas → aliases do registry; metadata não sensível (org hash, role, feature, agent, task); rate limit, retries, fallback por categoria; desabilitar cache para contexto clínico; DLP/guardrails para PHI; painel de custo por feature/role/model
- **Gate:** Toda inferência aparece no AI Gateway e respeita política de cache e DLP

---

### ONDA 2 — Uma Única Experiência de Chat

#### Task 2.1: Criar `AssistantShell` reutilizável
- **Arquivos:** `src/features/assistant/components/AssistantShell.tsx`, `AssistantMessage.tsx`, `ToolApprovalCard.tsx`, `SourceList.tsx`, `hooks/useFisioFlowAssistant.ts`, `types.ts`
- **Features:** Streaming, recuperação, fontes, estado de ferramenta; teclado, foco, leitor de tela, mobile; Aprovar/Rejeitar com descrição da consequência; jobs em segundo plano e artefatos; persistir conversa no Agent (não localStorage)

#### Task 2.2: Migrar superfícies existentes sem duplicação
- **Arquivos:** `GlobalAIChatWidget.tsx`, `AICommandBarPanel.tsx`, `WikiAskAI.tsx`, `PageAskAI.tsx`, `RouterLayouts.tsx`, novo `AssistantPage.tsx`, `router.tsx`
- **Ações:** Migrar histórico local → servidor (com consentimento) → apagar chave antiga; `Ctrl+K` separa navegação, busca e conversa; contexto explícito: `wikiPage`, `article`, `patient`, `exercise`, `finance`; respostas Wiki com fontes clicáveis; deprecate `/api/ai-insights/chat`, `/api/copilot/chat` após telemetria confirmar paridade

---

### ONDA 3 — Conhecimento e Busca Confiável

#### Task 3.1: Definir domínios AI Search e saneamento de ingestão
- **Arquivos:** `cloudflareAiSearch.ts`, `wikiSync.ts`, `knowledgeSync.ts`, `clinicalDocsIndexing.ts`, novo `dataClassification.ts`, `sourceRegistry.ts`
- **Domínios:**
  - `AI_SEARCH`: Wiki, artigos, protocolos, conteúdo global/curado
  - `AI_SEARCH_PATIENT`: educação aprovada para pacientes, **sem prontuários**
  - `AI_SEARCH_EXERCISES`: exercícios e vídeos autorizados
  - `AI_SEARCH_HELP`: manual curado (futuro)
  - **Prontuário, agenda, financeiro, mensagens, tarefas → Neon apenas**
- **Gate:** Teste adversarial não recupera conteúdo de outra org nem PHI

#### Task 3.2: Implementar busca global e chats de conhecimento
- **Arquivos:** `KnowledgeAgent.ts`, `ExerciseAgent.ts`, `GlobalSearchModal.tsx`, modificações em `AICommandBarPanel.tsx`, `ArticleDetailPage.tsx`, `ExercisesLibraryPage.tsx`, novo `HelpAssistantPage.tsx`
- **Features:** `Ctrl+K` híbrido (pacientes via Neon; Wiki/protocolos/exercícios/ajuda via AI Search); "Pergunte à Wiki" com citações; chat restrito ao artigo; busca semântica exercícios com filtros; ajuda contextual por rota

---

### ONDA 4 — Contexto Clínico Seguro

#### Task 4.1: Assistente contextual do paciente (somente leitura)
- **Arquivos:** `ClinicalContextAgent.ts`, `patientReadTools.ts`, `PatientProfilePage.tsx`, novo `PatientAssistantTab.tsx`
- **Regras:** Consultar Neon sob transação/escopo de org; reduzir campos ao mínimo; acrescentar conhecimento curado do AI Search separadamente; citar sessões, avaliações, datas; bloquear diagnósticos, fatos inventados, alterações silenciosas

#### Task 4.2: Copiloto de evolução com diff e aprovação
- **Arquivos:** `evolutionDraftTools.ts`, `EvolutionCopilotPanel.tsx`
- **Flow:** original → sugestão → diff → aplicar/editar/descartar → auditoria
- **Gate:** Nenhuma evolução salva automaticamente; texto original recuperável

---

### ONDA 5 — Ações, Workflows e Browser Run (Camada Visual)

#### Task 5.1: Transformar ações em Workflows aprováveis
- **Arquivos:** `assistantActionWorkflow.ts`, `assistantApprovals.ts`, migration SQL sequencial, schemas Drizzle correspondentes
- **Ações iniciais:** agendar sessão, criar tarefa, gerar documento, iniciar importação de artigo
- **Gate:** Retry não duplica registros; aprovação registra ator, payload hash, horário, resultado

#### Task 5.2: Construir Browser Automation Hub (sem presumir arquivos anteriores)
- **Arquivos:** `browserRun/client.ts`, `browserAutomationWorkflow.ts`, `browserJobs.ts`, `BrowserAutomationHub.tsx`, `browserJobsApi.ts`, modificações em `wrangler.toml`, `env.ts`, `Sidebar.tsx`
- **Capabilities por ordem:**
  1. Quick Actions para PDF/snapshot/JSON
  2. QA visual pós-deploy (screenshots desktop/mobile, accessibility tree, console errors, failed requests, broken links, unresponsive buttons, missing labels, contraste, diff visual)
  3. Radar científico público (busca PubMed, deduplicação DOI/PMID, extração metadados, classificação relevância)
  4. Portal externo com Live View/handoff (convênios, autorizações, laboratórios, NFSe, prefeituras, parceiros)
  5. Evidência visual e gravação (screenshot inicial/final, URL, horário, resultado, hash, eventos, usuário handoff, motivo)
- **Security tests:** SSRF, redirects, DNS/private IP, secrets em input, cancelamento real, isolamento R2/Neon, expiração Live View
- **Gate:** Login/MFA/CAPTCHA nunca armazenados; usuário controla handoff; jobs canceláveis e idempotentes

#### Task 5.3: Radar científico e evidência → protocolo
- **Arquivos:** `ResearchAgent.ts`, `scientificRadarWorkflow.ts`, `ScientificRadarPage.tsx`, `EvidenceToProtocolDialog.tsx`
- **State machine:** `discovered → triage → reviewed → approved → published`
- **Gate:** DOI/PMID deduplicados; publicação sempre humana; sínteses guardam fontes e versão do modelo

---

### ONDA 6 — Paciente, Operações e Expansão Cloudflare

#### Task 6.1: Assistente educativo do paciente
- **Arquivos:** `PatientEducationAgent.ts`, `PatientAssistant.tsx`, `cloudflareAiSearch.ts` (config paciente)
- **Gate:** Sem diagnóstico/prescrição; sinais de alerta interrompem chat e orientam contato/emergência

#### Task 6.2: Supervisor da clínica e analytics em read replica
- **Arquivos:** Refactor `ClinicAgent.ts`, `OperationsAgent.ts`, `readReplica.ts`, `ClinicSupervisorPage.tsx`
- **Neon:** Criar read replica para relatórios, IA, análises pesadas; manter primary para agenda/prontuário/escrita
- **Gate:** Indisponibilidade da replica degrada para "dados indisponíveis", não para escrita no primary nem resposta inventada

#### Task 6.3: Epics posteriores (atrás de feature flags)
- Cloudflare Stream: vídeos exercícios, signed URLs, analytics
- Cloudflare Images: thumbnails, variantes, remoção EXIF
- RealtimeKit: teleconsulta, sala espera, gravação/transcrição
- Email Workers: triagem laudos, encaminhamentos, NFSe, artigos
- Turnstile: pré-cadastro, NPS, agendamento, uploads públicos
- R2 Events + Queues: ingestão assíncrona, MIME, thumbnails, OCR, indexação

---

### ONDA 7 — Neon, Observabilidade e Rollout

#### Task 7.1: Branch Neon por PR e modo seguro
- **Arquivos:** `.github/workflows/neon-branch-preview.yml`, `scripts/neon/branch-preview.mjs`, `scripts/neon/branch-cleanup.mjs`, `docs/deployment-checklist.md`
- **Flow:** PR aberto → branch Neon com TTL → migrations/tests → schema diff → PR fechado → apagar branch
- **Gate:** Nenhuma migration clínica chega à produção sem branch, down/recovery plan e diff aprovado

#### Task 7.2: Observabilidade e avaliações
- **Arquivos:** `assistantEvalSuite.ts`, `assistantTelemetry.ts`, `AssistantObservabilityPage.tsx`, `aiGateway.ts`
- **Métricas:** groundedness, fonte válida, cross-tenant leakage, tool success, approval rejection, latency, fallback, tokens, custo, cache, DLP, Browser Run failures, Workflow recovery
- **Gate:** Painel por feature/role/model; alertas para vazamento, custo anômalo, ferramentas falhas, respostas sem fonte

#### Task 7.3: Rollout progressivo
1. Staff interno: chat ajuda e Wiki, read-only
2. Profissionais selecionados: prontuário read-only e exercícios
3. Todos profissionais: ações aprováveis
4. Pacientes: educação aprovada e agenda assistida
5. Portais externos/Browser Run somente após auditoria e runbooks
- Feature flags por org, role, módulo; kill switch global de ferramentas mutáveis

---

## Ordem Recomendada de Entrega (Releases)

| Release | Tasks | Resultado |
|---|---|---|
| **A — Fundação Segura** | 0.1–0.2, 1.1–1.2, 2.1–2.2 | Chat persistente, único, observável, sem ações silenciosas |
| **B — Conhecimento** | 3.1–3.2 | Busca global, Wiki, artigo, exercícios, ajuda com fontes |
| **C — Clínica Read-Only** | 4.1–4.2 | Assistente prontuário + copiloto diff/aprovação |
| **D — Ações e Browser Run** | 5.1–5.3 | Workflows aprováveis, QA visual, radar científico, portais com handoff |
| **E — Escala e Novos Canais** | 6.1–7.3 | Paciente, supervisor, Neon seguro, mídia, teleconsulta, observabilidade |

---

## Cinco Projetos Prioritários (Quick Wins)

| Ordem | Projeto | Motivo |
|---:|---|---|
| 1 | **QA visual pós-deploy** | Evita publicar regressões para usuários; melhor ROI do Browser Run |
| 2 | **Neon branch para migrations** | Protege dados clínicos e acelera testes; upgrade de engenharia alto impacto |
| 3 | **R2 + Queue para ingestão** | Organiza todos os pipelines de arquivos (PDFs, imagens, vídeos, evidências) |
| 4 | **Radar científico** | Aproveita diretamente Wiki, IA, Browser Run; diferencial clínico |
| 5 | **Supervisor da clínica** | Converte dados existentes em decisões úteis; read replica isola carga |

---

## Testes e Validação Obrigatórios

### Unitários
- Tool policy por role/contexto
- Tenant isolation em Neon e AI Search
- Aprovação, expiração e replay
- Routing de modelo e política de cache
- Sanitização de tool output e citações

### Integração
- Agent WebSocket + reconexão
- Agent → AI Search → resposta com fontes
- Agent → Neon RLS → paciente autorizado
- Agent → Workflow → aprovação → resultado
- R2 → Queue → indexação
- AI Gateway logs sem PHI

### E2E
- `Ctrl+K` busca e conversa
- Chat da Wiki/artigo
- Assistente do paciente read-only
- Agendamento bloqueado até aprovação
- Job longo continua após fechar tela
- Browser Run Live View e handoff
- Paciente/recepcionista não veem ferramentas profissionais

### Gates Finais
```bash
pnpm run test
pnpm run lint
pnpm run build
pnpm run fmt
```
Além disso:
- Branch Neon com migrations aplicadas e rollback ensaiado
- Wrangler dry-run de staging e production
- Teste visual Browser Run das rotas críticas
- Revisão independente de segurança
- Canary em uma organização antes do rollout geral

---

## Riscos e Decisões Abertas

1. **Versão do Agents SDK:** docs atuais podem exigir upgrade além de `agents@0.15.0`; resolver no spike
2. **Isolamento AI Search:** não confiar em metadata filters como barreira de segurança; PHI fica fora do índice compartilhado
3. **Histórico antigo em localStorage:** migrar com consentimento ou apagar; não enviar silenciosamente conteúdo clínico ao servidor
4. **AGENT_MEMORY indisponível:** usar Durable Object SQLite; reavaliar somente quando a conta liberar o beta
5. **Modelos antigos:** validar todos contra `DEPRECATED_MODELS_2026_05_30` e registry central
6. **Browser Run detectável:** manter Hermes/local browser para SSO institucional e sites que bloqueiam bots
7. **Read replica é eventual:** não usar para confirmar escrita recém-realizada
8. **Data API:** usar apenas em superfícies com JWT/RLS testados; ela não substitui o Worker em lógica sensível
9. **Escopo:** Stream, Realtime, Images e Email Workers ficam fora do MVP para evitar dispersão

---

## Fontes e Referências (Consolidadas)

### Cloudflare (via llms.txt e Context7)
- [1] Browser Run: https://developers.cloudflare.com/browser-run
- [2] Agents SDK: https://developers.cloudflare.com/agents
- [3] Workflows: https://developers.cloudflare.com/workflows
- [4] Queues: https://developers.cloudflare.com/queues
- [5] AI Search: https://developers.cloudflare.com/ai-search
- [6] Stream: https://developers.cloudflare.com/stream
- [7] Realtime: https://developers.cloudflare.com/realtime
- [8] R2: https://developers.cloudflare.com/r2
- [9] Images: https://developers.cloudflare.com/images
- [10] Observability: https://developers.cloudflare.com/workers/observability
- [16] AI Gateway: https://developers.cloudflare.com/ai-gateway

### Neon (via llms.txt e Context7)
- [11] Branching: https://neon.com/docs/introduction/branching
- [12] Read Replicas: https://neon.com/docs/introduction/read-replicas
- [13] Data API: https://neon.com/docs/data-api/get-started
- [14] AI Gateway: https://developers.cloudflare.com/ai-gateway
- [15] Workers AI: https://developers.cloudflare.com/workers-ai
- [16] Vectorize: https://developers.cloudflare.com/vectorize

### Pesquisa Realizada
- Documentação oficial atualizada via `llms.txt` de Agents, AI Search, AI Gateway, Browser Run e Neon
- Context7 direto: `/websites/developers_cloudflare_agents` e `/llmstxt/neon_llms_txt`
- MCP `rafalegollas` → servidor `upstash-context7-mcp`: confirmou padrões atuais de approval workflow, `useAgentChat`, Browser tools, Durable Objects
- Inventário do repositório confirmou componentes, agents, bindings e duplicações descritas neste plano

## Sources

[1] https://developers.cloudflare.com/browser-run — Browser Run
[2] https://developers.cloudflare.com/agents — Agents SDK
[3] https://developers.cloudflare.com/workflows — Workflows
[4] https://developers.cloudflare.com/queues — Queues
[5] https://developers.cloudflare.com/ai-search — AI Search
[6] https://developers.cloudflare.com/stream — Stream
[7] https://developers.cloudflare.com/realtime — Realtime
[8] https://developers.cloudflare.com/r2 — R2
[9] https://developers.cloudflare.com/images — Images
[10] https://developers.cloudflare.com/workers/observability — Observability
[11] https://neon.com/docs/introduction/branching — Neon Branching
[12] https://neon.com/docs/introduction/read-replicas — Neon Read Replicas
[13] https://neon.com/docs/data-api/get-started — Neon Data API
[14] https://developers.cloudflare.com/ai-gateway — AI Gateway
[15] https://developers.cloudflare.com/workers-ai — Workers AI
[16] https://developers.cloudflare.com/vectorize — Vectorize