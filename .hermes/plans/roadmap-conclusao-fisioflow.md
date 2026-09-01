# Roadmap para Conclusão da Plataforma FisioFlow

Baseado no estado atual do repositório e no plano unificado existente, este roadmap define as etapas concretas para completar a implementação da plataforma FisioFlow com todos os recursos planejados.

## Estado Atual (Setembro 2026)

### ✅ Já Implementado/Fundação Sólida:
- **Backend Core**: Workers AI, AI Gateway, Auth, RLS, Migrations (até 0208)
- **AI Search**: Configurado com múltiplas instâncias (wiki, exercícios, paciente)
- **Workflows & Queues**: Base estabelecida (appointmentReminder, knowledgeSync, etc.)
- **R2 Storage**: Buckets configurados (MEDIA_BUCKET, EXAMS_BUCKET, CLINICAL_DOCS_BUCKET)
- **Neon Postgres**: Conectado com RLS ativo, schemas definidos
- **Agentes Base**: ClinicAgent, PatientAgent, VoiceScribeAgent, AssessmentLiveSession
- **Copilot Clínico**: Implementado com roteamento inteligente de modelos
- **Frontend Evoluído**: Componentes existentes (agenda, prontuário, evoluções, etc.)
- **Testes**: 3.244 testes aprovados (web + API)
- **Produção**: Cloudflare Worker e Frontend deployados, Neon verificado

### ⚠️ Parcialmente Implementado (Precisa de Completamento):
- **Browser Run Hub**: Cliente e workflows ausentes
- **Chat Unificado**: FisioFlowAssistantAgent não implementado
- **Agentes Especializados**: KnowledgeAgent, ClinicalContextAgent, ResearchAgent ausentes
- **Workflows de Aprovação**: Para ações mutáveis (agendar, criar tarefas, etc.)
- **Integração Browser Run**: Hub UI e APIs ausentes
- **Patient Portal Education**: Assistente educativo do paciente ausente
- **Observabilidade Avançada**: Métricas de groundedness, custos, DLP ausentes
- **Neon Branching**: Para isolamento de PRs e testes

### ❌ Não Implementado (Ondas Finais):
- **Supervisor da Clínica**: Analytics em read replica
- **Teleconsulta/Realtime**: Cloudflare RealtimeKit
- **Stream/Images/Email Workers**: Ingestão assíncrona de mídia
- **Turnstile**: Proteção de formulários públicos
- **Rollout Progressivo**: Feature flags e canary releases

## Roadmap de Execução (4 Sprints)

### Sprint 1: Fundação do Chat Unificado e Browser Run (2 semanas)
**Objetivo**: Implementar o núcleo conversacional e a capa de execução visual

**Tarefas**:
1. [ ] Implementar `FisioFlowAssistantAgent.ts` (extends AIChatAgent com policies)
2. [ ] Criar `toolPolicy.ts` e `contextPolicy.ts` para controle de ferramentas por role/contexto
3. [ ] Implementar ferramentas de leitura (`readTools.ts`) - consultas seguras ao Neon e AI Search
4. [ ] Implementar ferramentas de escrita (`writeTools.ts`) - retornam `approval-requested`
5. [ ] Criar rota `/api/assistant-chat` com WebSocket support e persistência em DO
6. [ ] Implementar Browser Run Hub:
   - `apps/api/src/lib/browser-run/client.ts` (com SSRF hardening já existente)
   - `apps/api/src/workflows/browserAutomationWorkflow.ts`
   - `apps/api/src/routes/browserJobs.ts`
   - `src/features/browser-automation/pages/BrowserAgentsPage.tsx`
7. [ ] Atualizar `wrangler.toml` com bindings necessários (BROWSER, WORKFLOW_, QUEUE_)
8. [ ] Testes unitários para policies e ferramentas

**Critério de Aceitação**: 
- Chat responde a perguntas de conhecimento (Wiki/exercícios) com fontes
- Browser Run consegue capturar PDF de URL pública e retornar metadata
- Nenhuma ação mutável executa sem aprovação explícita

### Sprint 2: Experiência Unificada e Contexto Clínico (2 semanas)
**Objetivo**: Migrar todas as interfaces de chat para o assistente unificado e adicionar contexto clínico seguro

**Tarefas**:
1. [ ] Criar `AssistantShell.tsx` reutilizável com:
   - Streaming de respostas
   - Card de aprovação de ferramentas
   - Lista de fontes clicáveis
   - Estado de ferramentas em execução
2. [ ] Migrar interfaces existentes:
   - `GlobalAIChatWidget.tsx` → usa AssistantShell
   - `AICommandBarPanel.tsx` → usa AssistantShell
   - `WikiAskAI.tsx` → usa AssistantShell com contexto wikiPage
   - `PageAskAI.tsx` → usa AssistantShell com contexto article
3. [ ] Implementar `ClinicalContextAgent.ts` (read-only, só Neon + AI Search curado)
4. [ ] Criar `PatientAssistantTab.tsx` para página de perfil do paciente
5. [ ] Implementar `evolutionDraftTools.ts` e `EvolutionCopilotPanel.tsx` (diff + aprovação)
6. [ ] Migrar histórico localStorage para servidor (com consentimento via modal)
7. [ ] Testes de integração para fluxo de aprovação e contexto clínico

**Critério de Aceitação**:
- `Ctrl+K` abre AssistantShell com opções de conhecimento/conversa
- Assistente do paciente mostra apenas dados permitidos (nome, próxima consulta, exercícios)
- Copiloto de evolução mostra diff e requer aprovação humana para aplicar mudanças
- Nenhum dado de outra organização vaza através do AI Search ou contexto clínico

### Sprint 3: Workflows Aprováveis e Radar Científico (2 semanas)
**Objetivo**: Transformar ações em processos aprováveis e implementar descoberta de evidência

**Tarefas**:
1. [ ] Criar schema de migração para tabelas de workflows de aprovação (`assistant_action_workflows`, `assistant_approvals`)
2. [ ] Implementar `assistantActionWorkflow.ts` (WorkflowDurável para ações mutáveis)
3. [ ] Criar `assistantApprovals.ts` (ferramentas para solicitar/consultar aprovações)
4. [ ] Implementar ações iniciais como workflows:
   - Agendar sessão (verifica conflitos, envia notificação pós-aprovação)
   - Criar tarefa (atribui responsável, define prazo)
   - Gerar documento clínico (usa template, assina digitalmente)
   - Iniciar importação de artigo (Browser Run → AI Search indexing)
5. [ ] Implementar `ResearchAgent.ts` e `scientificRadarWorkflow.ts`:
   - Busca automatizada no PubMed por palavras-chave clínicas
   - Extração de metadados (DOI, PMID, autores, abstract)
   - Classificação de relevância usando AI
   - Workflow de triage → reviewed → approved → published
6. [ ] Criar páginas UI:
   - `ScientificRadarPage.tsx` (lista de descobertas com filtros)
   - `EvidenceToProtocolDialog.tsx` (vincular evidência a protocolos)
7. [ ] Testes de carga para workflows e queues

**Critério de Aceitação**:
- Qualquer ação mutável cria um workflow de aprovação rastreável
- Aprovações registram ator, timestamp, hash do payload e resultado
- Radar científico descobre novos artigos e sugere atualizações de protocolos
- Workflows são idempotentes e recuperáveis após falhas

### Sprint 4: Escala, Observabilidade e Rollout (2 semanas)
**Objetivo**: Implementar recursos de escala, monitoramento e preparar lançamento progressivo

**Tarefas**:
1. [ ] Implementar Neon branching workflow:
   - GitHub Action que cria branch Neon por PR
   - Scripts de apply/cleanup migrations em branches temporárias
   - Validação automática de schema diff
2. [ ] Criar sistema de observabilidade avançada:
   - Métricas de groundedness (fontes verificadas vs afirmações)
   - Rastreamento de custos por feature/role/model
   - Alertas para vazamento de contexto entre organizações
   - Painel de métricas em `/app/observability`
3. [ ] Implementar read replica para analytics:
   - Configurar NEON_REPLICA_URL no wrangler
   - Criar `readReplica.ts` para consultas analíticas
   - Migrar relatórios pesados para read replica
4. [ ] Criar `PatientEducationAgent.ts`:
   - Conteúdo curado apenas (sem diagnóstico/prescrição)
   - Integração com AI_SEARCH_PATIENT
   - Detecção de sinais de alerta que interrompem chat
5. [ ] Implementar feature flags para rollout progressivo:
   - Flags por org, role, módulo (chat, contexto clínico, ações, patient portal)
   - Kill switch global para ferramentas mutáveis
   - Tela de configuração de flags no admin
6. [ ] Testes finais de segurança e performance:
   - Revisão independente de segurança (prompt injection, SSRF, vazamento de dados)
   - Teste de carga em workflows e queues
   - Verificação de conformidade LGPD (registro de consentimentos, direito ao esquecimento)

**Critério de Aceitação**:
- Sistema de branching cria ambientes isolados para cada PR em <2 minutos
- Painel de observabilidade mostra métricas em tempo real com alertas configuráveis
- Read replica carrega consultas analíticas 5x mais rápido que primary
- Patient Education Agent recusa pedidos de diagnóstico e orienta para emergência quando necessário
- Rollout progressivo permite habilitar recursos por organização sem afetar outras

## Integração com Plano Existente

Este roadmap mantém a estrutura das 7 ondas do plano unificado, mas ajusta o foco com base no que já existe:

- **Onda 0 (Fundação)**: 90% completa - focar em gaps de segurança e policies
- **Onda 1 (Runtime Unificado)**: 40% completa - implementar agente principal e policies
- **Onda 2 (Experiência de Chat)**: 10% completa - migrar interfaces existentes
- **Onda 3 (Conhecimento)**: 70% completa - adicionar domínios específicos e saneamento
- **Onda 4 (Contexto Clínico)**: 20% completa - implementar agentes read-only e copiloto
- **Onda 5 (Ações e Browser Run)**: 5% completa - construir hub e workflows aprováveis
- **Onda 6 (Paciente/Operações)**: 15% completa - patient education e supervisor
- **Onda 7 (Observabilidade/Rollout)**: 5% completa - implementar métricas avançadas e branching

## Próximos Passos Imediatos

1. **Revisar e aprovar este roadmap** com o stakeholders
2. **Iniciar Sprint 1** com a implementação do FisioFlowAssistantAgent e policies
3. **Estabelecer checkpoints semanais** para revisão de progresso e ajustes
4. **Manter a branch principal sempre deployável** - usar feature flags para trabalho em progresso
5. **Documentar decisões de arquitetura** em `.hermes/plans/` conforme avançamos

## Métricas de Sucesso

Ao final das 4 sprints, a plataforma deve atingir:
- ✅ 100% dos testes passando (unitários, integração, e2e)
- ✅ Zero vulnerabilidades de segurança críticas em auditoria independente
- ✅ Latência média de resposta <2s para consultas de conhecimento
- ✅ Taxa de aprovação de ações mutáveis >95% (indicando confiança do usuário)
- ✅ Uso diário do Assistente por >80% dos profissionais da clínica
- ✅ Zero incidentes de vazamento de dados ou cruzamento de tenant
- ✅ Documentação completa em `/docs` para manutenção e extensão

Este roadmap é executável com a equipe atual e foca em entregar valor incremental a cada sprint, mantendo o sistema sempre em estado funcional.