# Spec: Plataforma Unificada de Agentes Clínicos com AI Search, Browser Run e Neon

## Visão Geral

Implementar uma plataforma integrada que une:
- **Agentes especializados** (Wiki, Clinical Copilot, Patient Portal, External Portal, Platform Help, Supervisor)
- **AI Search/Vectorize** para recuperação de conhecimento híbrido
- **Browser Run** como camada de execução visual (Quick Actions, CDP/Playwright, Live View, Handoff)
- **Cloudflare Workflows/Queues** para orquestração durável
- **Neon Postgres** com branching, read replicas, Data API, pgvector
- **R2/Stream/Images/RealtimeKit** para mídia e teleconsulta
- **AI Gateway + Workers Observability** para observabilidade unificada

---

## User Stories

### US-001: Chat Unificado com Persistência e Observabilidade
**Como** profissional da clínica
**Quero** um chat único que mantenha histórico, use AI Gateway para todas as chamadas LLM e nunca execute ações sem minha aprovação
**Para que** eu tenha confiança, rastreabilidade e controle de custos

**Critérios de Aceitação:**
- [ ] Chat persiste sessões no Neon (tabela `agent_sessions`, `agent_messages`)
- [ ] Todas as chamadas LLM passam por AI Gateway (binding `AI_GATEWAY`)
- [ ] Fallback automático: Llama 3.3 70B → GPT-OSS-120B → Llama 3.1 8B
- [ ] Cache semântico habilitado para queries repetidas
- [ ] Rate limiting por organização (configurável)
- [ ] Tool calls exigem aprovação humana antes de executar
- [ ] Logging estruturado: prompt, resposta, tokens, custo, latência

### US-002: Roteador de Intenção para Sub-agentes Especializados
**Como** sistema
**Quero** rotear cada mensagem para o sub-agente correto baseado em intenção
**Para que** cada domínio tenha especialização e ferramentas apropriadas

**Critérios de Aceitação:**
- [ ] Sub-agentes: `wiki`, `clinical`, `patient`, `external`, `help`, `supervisor`
- [ ] Roteamento via `AIChatAgent` + ferramenta `routeAgentRequest`
- [ ] Contexto compartilhado: organização, usuário, paciente ativo
- [ ] Handoff suave entre sub-agentes com preservação de histórico

### US-003: Busca Global com AI Search (Ctrl+K)
**Como** usuário
**Quero** buscar instantaneamente em Wiki, artigos, exercícios, protocolos, ajuda da plataforma
**Para que** eu encontre conhecimento sem navegar por menus

**Critérios de Aceitação:**
- [ ] Indexação contínua: Wiki, artigos importados, exercícios, protocolos, manual
- [ ] Busca híbrida: vetorial + palavras-chave + metadados (tags, especialidade)
- [ ] UI: barra global Ctrl+K, modal, bolha contextual, chat full-page
- [ ] Resultados com citações de fonte (título, seção, URL)
- [ ] Filtros: tipo, especialidade, data, autor, status

### US-004: Wiki Knowledge Chatbot
**Como** profissional
**Quero** conversar com a base de conhecimento da Wiki
**Para que** eu obtenha respostas fundamentadas com citações

**Critérios de Aceitação:**
- [ ] Acesso somente leitura ao índice AI Search da Wiki
- [ ] Respostas em PT-BR com citações [doc:section]
- [ ] Recusa educada para fora do escopo
- [ ] Sugere artigos relacionados ao final

### US-005: Clinical Copilot (Read-Only + Ações Aprovadas)
**Como** fisioterapeuta
**Quero** assistência para evoluções, planos, raciocínio — com ações somente após minha aprovação
**Para que** eu ganhe agilidade sem perder responsabilidade clínica

**Critérios de Aceitação:**
- [ ] Leitura: prontuário, evoluções, exames, protocolos, agenda
- [ ] Sugestões: objetivos funcionais, exercícios, progressões, PROMs
- [ ] Ações (exigem aprovação): criar evolução, agendar, prescrever exercícios, emitir relatório
- [ ] Diff visual antes de confirmar qualquer escrita
- [ ] Rastreabilidade: quem aprovou, quando, baseado em quê

### US-006: Patient Portal Chatbot (Educacional)
**Como** paciente
**Quero** tirar dúvidas sobre exercícios, tratamento, agendamento
**Para que** eu me sinta apoiado entre as sessões

**Critérios de Aceitação:**
- [ ] Acesso via Neon Data API (JWT + RLS, tabela `patient_portal_knowledge`)
- [ ] Conteúdo: exercícios prescritos, vídeos (Stream), orientações, FAQ
- [ ] Sem acesso a dados de outros pacientes
- [ ] Escala para handoff humano (WhatsApp/email) quando necessário

### US-007: External Portal Assistant com Live View Handoff
**Como** profissional
**Quero** automação em portais externos (convênios, NFSe, laboratórios) com pausa para login/MFA
**Para que** eu não digite dados sensíveis no sistema

**Critérios de Aceitação:**
- [ ] Workflow abre site, preenche dados não sensíveis
- [ ] Pausa no login/CAPTCHA/MFA/confirmação legal → Live View
- [ ] Profissional assume controle, digita sensíveis, devolve ao agente
- [ ] Evidências (screenshots, HTML, logs) salvas no R2 + Neon
- [ ] Regra: zero credenciais/cookies/MFA em Neon/R2
- [ ] USP/portais bloqueantes → fallback para Hermes local

### US-008: Visual QA Agent (Pós-Deploy)
**Como** administrador
**Quero** auditoria visual automática após cada deploy
**Para que** regressões não cheguem aos usuários

**Critérios de Aceitação:**
- [ ] Workflow disparado por deploy (GitHub Action → Queue → Workflow)
- [ ] Browser Run percorre rotas críticas (Agenda, Cadastro, Evolução, Prontuário, Financeiro, Wiki, Central Agentes, Portal Paciente)
- [ ] Coleta: screenshot desktop/mobile, accessibility tree, console errors, failed requests, broken links, unresponsive buttons, missing labels, contrast issues, visual diff
- [ ] Resultados no Neon (`qa_audit_runs`, `qa_audit_findings`)
- [ ] Classificação de gravidade por agente
- [ ] Notificação admins (push/email) apenas em findings críticos

### US-009: Scientific Radar
**Como** clínica
**Quero** monitoramento automático de literatura nova por temas cadastrados
**Para que** protocolos estejam sempre atualizados

**Critérios de Aceitação:**
- [ ] Temas cadastrados por profissionais (LCA, tendinopatia, lombalgia, etc.)
- [ ] Pipeline: busca fontes públicas → dedup DOI/PMID/título → extrai metadados → classifica relevância/qualidade → resumo estruturado → linka protocolos → notifica se novidade relevante
- [ ] Estados: descoberto → triagem → aprovado → publicado
- [ ] UI: `/wiki/radar-cientifico`, `/wiki/artigos-em-triagem`, `/wiki/temas-monitorados`

### US-010: Evidence-to-Protocol Agent
**Como** profissional
**Quero** transformar artigo aprovado em protocolo clínico versionado
**Para que** evidência vire prática padronizada

**Critérios de Aceitação:**
- [ ] Pipeline multi-agente: literatura → metodologia → aplicação clínica → crítica → aprovação humano → versionamento
- [ ] Output estruturado: população, critérios, frequência, volume, intensidade, progressões, regressões, contraindicações, testes clínicos, PROMs, alta, exercícios associados, citações por decisão
- [ ] Versão anterior preservada
- [ ] UI: `/wiki/artigos/:id/transformar-em-protocolo`, `/protocolos/em-revisao`

### US-011: Clinic Supervisor Agent
**Como** gestor
**Quero** agente que orquestre especialistas e gere recomendações acionáveis
**Para que** eu tome decisões baseadas em dados

**Critérios de Aceitação:**
- [ ] Sub-agentes: Agenda, Adesão, Financeiro, Clínico, Qualidade, Científico, Comunicação, Conformidade
- [ ] Insights exemplos: risco abandono, ocupação, PROMs atrasados, artigo retratado, autorizações vencendo, evoluções sem objetivo, no-show rate
- [ ] UI: `/smart-dashboard`, `/central-agentes/supervisor`, `/central-agentes/recomendacoes`
- [ ] Regras: sem edição silenciosa, explica recomendação, mostra evidência, pede aprovação, loga aprovador, permite undo

### US-012: Clinical Document Factory
**Como** clínica
**Quero** geração de documentos clínicos padronizados com validação visual
**Para que** laudos, relatórios, consentimentos tenham qualidade consistente

**Critérios de Aceitação:**
- [ ] Tipos: evolução, laudo, solicitação exame, plano domiciliar, consentimento, alta, seguro, recibo, DANFSe, biomecânica, antes/depois, longitudinal com gráficos
- [ ] Templates versionados, header/assinatura padronizados, fontes custom, QR validação, hash documento, registro versão dados
- [ ] Preview visual antes de assinar
- [ ] Auto-check: páginas em branco, texto cortado, tabelas quebradas
- [ ] Browser Run para geração PDF (HTML/CSS/fonts custom) [1]

### US-013: Automated Accessibility Auditor
**Como** administrador
**Quero** auditoria semanal de acessibilidade (WCAG 2.2 AA)
**Para que** a plataforma seja inclusiva

**Critérios de Aceitação:**
- [ ] Verifica: labels, ordem foco, botões sem nome, contraste, navegação teclado, focus-trapping modais, tabelas sem header, modais não anunciados, texto pequeno mobile
- [ ] Turnstile compatível WCAG 2.2 AA [9]
- [ ] Resultados em `/administracao/acessibilidade`

### US-014: External Integration Validator
**Como** clínica
**Quero** validação periódica de integrações externas via Browser Run
**Para que** quebras de UI não peguem usuários de surpresa

**Critérios de Aceitação:**
- [ ] Verifica: prefeitura login, NFSe, portais convênios, links PubMed, links exercícios, vídeos embed, agendamento público, pré-cadastro, links WhatsApp
- [ ] Alerta em mudanças de UI antes do impacto usuário

### US-015: Auditable Visual Evidence
**Como** compliance
**Quero** evidência visual auditável para processos críticos
**Para que** haja rastreabilidade legal

**Critérios de Aceitação:**
- [ ] Salva: screenshots inicial/final, URL, timestamp, resultado, hashes artefatos, eventos executados, usuário handoff, motivo handoff
- [ ] R2 lifecycle + bucket locks (impedem deleção/sobrescrita durante retenção) [8]
- [ ] Casos: autorizações, consentimentos, emissão fiscal, downloads institucionais, publicação protocolos, aceitações eletrônicas

### US-016: Neon Branch per Feature/PR
**Como** desenvolvedor
**Quero** branch Neon automático para cada PR/migration
**Para que** testes não afetem produção e migrações sejam seguras

**Critérios de Aceitação:**
- [ ] CI cria branch → roda migration → testa → popula dados mascarados ou schema-only → compara schema → auto-delete
- [ ] Copy-on-write isola, zero carga no parent
- [ ] Schema-only branching para dados sensíveis
- [ ] Aplica a: CI/CD, test migration, visual QA, agent testing, import simulation, correction scripts, Codex/Claude Code dev

### US-017: Safe Mode para Operações Perigosas
**Como** desenvolvedor
**Quero** modo seguro: production → temp branch → executa → diff report → aprovação humana → production
**Para que** operações destrutivas tenham barreira humana

**Critérios de Aceitação:**
- [ ] Aplica a: migração pacientes, correção status, merge duplicados, recálculo saldos, mudança pacotes, import sistema externo, updates agent-driven
- [ ] Neon permite branch de estados passados, restore dentro da janela de histórico

### US-018: Read Replica para Analytics/IA
**Como** sistema
**Quero** read replica para offload de relatórios pesados do primary
**Para que** escrita clínica não dispute recursos com analytics

**Critérios de Aceitação:**
- [ ] Read replica: read-only compute no mesmo storage, criação instantânea, autoscaling, scale-to-zero, eventually consistent
- [ ] Direcionar para replica: DRE, coortes, ocupação, LTV, churn, relatórios mensais, extração IA, dashboards admin, queries exploratórias
- [ ] Arquitetura: Primary (writes) ↔ Read Replica (analytics/supervisor/BI/reports/AI)

### US-019: Neon Data API para Portal/Integrações
**Como** integração
**Quero** Data API com JWT + RLS para portal paciente, mobile, partners
**Para que** acesso controlado sem driver SQL

**Critérios de Aceitação:**
- [ ] REST over Postgres, JWT auth + RLS nativo
- [ ] Boas práticas: apenas tabelas com RLS revisado, grants mínimos, JWT audience validado, isolamento org testado
- [ ] Usos: portal paciente, mobile app, partners limitados, leitura exercícios públicos, sync formulários offline, dashboards simples, integrações table-specific

### US-020: Separação de Busca (Neon pgvector vs AI Search)
**Como** arquiteto
**Quero** Neon pgvector para relações transacionais, AI Search para documentos
**Para que** cada ferramenta faça o que faz melhor

**Critérios de Aceitação:**
- [ ] Neon pgvector: pacientes similares, exercícios similares, casos similares, recomendações transacionais, detecção duplicatas
- [ ] AI Search: artigos, protocolos, manuais, PDFs, Wiki, normas, materiais educacionais
- [ ] Vectorize: similaridade, recomendação, classificação, detecção anomalia, vetores podem apontar para objetos R2 e outros serviços Cloudflare [5]

---

## Requisitos Não-Funcionais

| Requisito | Especificação |
|---|---|
| **Segurança** | RLS em todas as tabelas Neon; JWT audience validado; zero credenciais sensíveis em logs/R2/Neon; AI Gateway DLP habilitado |
| **Performance** | AI Search < 500ms p95; Browser Run Quick Action < 10s; Workflow step < 30s; Read replica lag < 5s |
| **Observabilidade** | 100% chamadas LLM via AI Gateway; Workers Observability logs/traces/metrics; OTLP export |
| **Disponibilidade** | Workflows com retry exponencial (max 3); Queues DLQ com reprocessamento manual; Neon branch restore < 5min |
| **Compliance** | LGPD: consentimento, direito ao esquecimento, portabilidade; Auditoria: todos writes logados com user/timestamp |
| **Acessibilidade** | WCAG 2.2 AA em todas as UIs novas; Turnstile em formulários públicos |

---

## Referências Técnicas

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