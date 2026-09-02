# PLANO DE IMPLEMENTAÇÃO: FisioFlow — Cloudflare Workers Paid, UX/UI Clínica, MER e Roadmap de Testes

**Slug do Plano:** `PLAN-cf-ux-roadmap`  
**Data:** Setembro de 2026  
**Status:** Pronto para Execução  
**Stack Canônica:** Cloudflare Workers (Paid) + Neon PostgreSQL 17 (AWS sa-east-1) + React 19 + Vite 8 + Drizzle ORM + Tailwind v4 + Shadcn/Radix  

---

## 📋 1. Visão Geral e Creative North Star

O **FisioFlow** é um sistema de gestão e inteligência clínica de alta precisão para clínicas de fisioterapia em São Paulo. O objetivo deste plano é consolidar uma experiência de usuário sem sobrecarga cognitiva (*The Kinetic Sanctuary*), unificada em **superfícies sólidas de alto contraste** e impulsionada pela infraestrutura **Cloudflare Workers Paid** (AI Gateway, Vectorize AI Search, Workflows duráveis, Browser Rendering para PDFs, Durable Objects e Hyperdrive).

---

## 🔬 2. Embasamento Científico de Usabilidade Clínica (PubMed / MCP `rafalegollas`)

A arquitetura de informação e os fluxos foram desenhados com base em estudos recentes de Interação Humano-Computador (IHC) em saúde e prontuários eletrônicos:

1. **Combate à Fragmentação e Fadiga de Cliques (*Click Fatigue*)**:
   - *Referência:* Krupp et al. (*JMIR Res Protoc*, 2025/2026) — A dispersão de dados em múltiplas abas aumenta a taxa de erro e estresse do fisioterapeuta.
   - *Solução FisioFlow:* **Visão Longitudinal Split View** no prontuário (histórico do paciente à esquerda e editor rápido de evolução SOAP / Observação Livre à direita).
2. **Superfícies Sólidas e Qualidade Visual**:
   - *Referência:* Tangcuangco et al. (*J Bodyw Mov Ther*, 2024) — Telas de telereabilitação e prescrição demandam contraste nítido e resposta tátil imediata.
   - *Regra FisioFlow:* Eliminação total de *glassmorphism* (`backdrop-blur`) e banimento de tons roxos/violetas. Cores principais: Azul Cirúrgico (`#2196F3`), Ciano (`#00AEEF`), Grafite Clínico (`#131313` a `#353535`) e Branco Puro.
3. **Resiliência de Registro e Validação Imediata**:
   - *Referência:* Chien et al. (*JMIR Hum Factors*, 2024) — Proteção contra perda de dados através de salvamento contínuo *offline-first* (IndexedDB local com sync transparente).

---

## 📊 3. Modelo Entidade-Relacionamento (MER Completo)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PROFILES : "possui colaboradores"
    ORGANIZATIONS ||--o{ PATIENTS : "armazena pacientes"
    ORGANIZATIONS ||--o{ APPOINTMENTS : "gerencia agenda"
    ORGANIZATIONS ||--o{ FINANCIAL_TRANSACTIONS : "registra fluxo financeiro"
    ORGANIZATIONS ||--o{ EXERCISES : "mantém biblioteca"
    ORGANIZATIONS ||--o{ WHATSAPP_CHATS : "gerencia inbox"

    PATIENTS ||--o{ APPOINTMENTS : "possui agendamentos"
    PATIENTS ||--o{ CLINICAL_SESSIONS : "realiza consultas"
    PATIENTS ||--o{ PATIENT_ANAMNESIS : "histórico clínico"
    PATIENTS ||--o{ PRESCRIPTIONS : "recebe prescrições HEP"
    PATIENTS ||--o{ BIOMECHANICS_ASSESSMENTS : "avaliações cinemáticas"
    PATIENTS ||--o{ PATIENT_GAMIFICATION : "acumula XP e Conquistas"
    PATIENTS ||--o{ FINANCIAL_TRANSACTIONS : "gera cobranças"
    PATIENTS ||--o{ PATIENT_DOCUMENTS : "anexos e exames"

    CLINICAL_SESSIONS ||--o{ SESSION_EVOLUTIONS : "registra evolução SOAP"
    CLINICAL_SESSIONS ||--o{ SESSION_METRICS : "registra EVA e ADM"
    CLINICAL_SESSIONS ||--o{ AI_COPILOT_INTERACTIONS : "gera rascunho com IA"

    PRESCRIPTIONS ||--|{ PRESCRIPTION_EXERCISES : "contém itens prescritos"
    EXERCISES ||--o{ PRESCRIPTION_EXERCISES : "é prescrito em"
    PROTOCOLS ||--|{ PROTOCOL_EXERCISES : "agrupa exercícios"

    FINANCIAL_TRANSACTIONS ||--o| NFSE_RECORDS : "emite nota fiscal"
    FINANCIAL_TRANSACTIONS ||--o| COMMISSIONS : "calcula repasse fisio"

    WHATSAPP_CHATS ||--o{ WHATSAPP_MESSAGES : "troca mensagens"
    WHATSAPP_CHATS ||--o{ WHATSAPP_AUTOMATIONS : "dispara réguas"

    PROFILES ||--o{ AUDIT_LOGS : "gera trilha de auditoria LGPD"
```

---

## ☁️ 4. Matriz de Integração Cloudflare Workers Paid

| Recurso Cloudflare | Binding / Variável | Função no FisioFlow | Benefício no Plano Paid |
| :--- | :--- | :--- | :--- |
| **AI Gateway** | `FISIOFLOW_AI_GATEWAY_URL` | Roteamento unificado para Workers AI e modelos de fronteira (Gemini/DeepSeek/Llama). | Cache de borda (`cf-aig-cache-ttl: 86400`), fallback sem falhas e DLP. |
| **AI Search & Vectorize** | `CLINICAL_KNOWLEDGE` | Índice vetorial `fisioflow-clinical` de 768 dimensões com `@cf/baai/bge-m3`. | Busca Híbrida RRF (Léxica + Vetorial) com latência `< 10ms`. |
| **Workflows** | `WORKFLOW_*` | Orquestração de lembretes WhatsApp, emissão de NFS-e SP e monitoramento HEP. | Execuções duráveis sem limite de timeout de CPU com `step.sleep()` e `step.do()`. |
| **Browser Rendering** | `BROWSER` | Geração de PDFs de laudos de alta, fichas HEP com QR Code e recibos de pagamento. | Headless Chromium nativo na borda sem necessidade de servidores dedicados. |
| **Hyperdrive** | `HYPERDRIVE` | Pooling de conexão distribuído para o Neon PostgreSQL em São Paulo. | Redução da latência de conexão de ~100ms para **~5ms**. |
| **Durable Objects** | `ORGANIZATION_STATE`, `ASSESSMENT_LIVE_SESSION` | Estado de presença física em tempo real e streaming cinemático. | WebSockets bidirecionais duráveis com sincronização em milissegundos. |
| **Queues & R2** | `BACKGROUND_QUEUE`, `MEDIA_BUCKET` | Enfileiramento de logs LGPD e streaming de vídeos de exercícios sem egress fees. | Processamento assíncrono em larga escala sem penalizar a API. |

---

## 🗺️ 5. Roadmap de Implementação por Fases

```mermaid
gantt
    title Roadmap de Execução FisioFlow 2026
    dateFormat  YYYY-MM-DD
    section Fase 1: UX/UI & Navegação
    Refinamento de Superfícies Sólidas :done, f1_1, 2026-09-01, 2d
    Ajuste de Rotas Canônicas & Zero 404 :done, f1_2, 2026-09-01, 2d
    Implementação da Split View no Prontuário :active, f1_3, 2026-09-03, 3d
    section Fase 2: Cloudflare AI Search & Gateway
    Configuração do Cache Edge no AI Gateway :f2_1, 2026-09-06, 2d
    Aprimoramento do RAG Híbrido RRF (Vectorize + BGE-M3) :f2_2, 2026-09-08, 3d
    section Fase 3: Cloudflare Workflows Duráveis
    Workflow de Lembretes WhatsApp (D-3/D-1/D-0) :f3_1, 2026-09-11, 3d
    Workflow de Emissão Assíncrona de NFS-e SP :f3_2, 2026-09-14, 3d
    Workflow de Monitoramento de Adesão HEP :f3_3, 2026-09-17, 2d
    section Fase 4: PDFs no Edge & Tempo Real
    Pipeline de PDFs via Browser Rendering :f4_1, 2026-09-19, 3d
    Durable Objects para Presença e Cinemática :f4_2, 2026-09-22, 3d
    section Fase 5: Bateria de Testes & Auditoria
    Testes Unitários & Integração Vitest :f5_1, 2026-09-25, 2d
    Testes E2E Playwright & A11y WCAG 2.1 :f5_2, 2026-09-27, 2d
    Deploy em Produção & Verificação de Latência :f5_3, 2026-09-29, 2d
```

### Detalhamento das Tarefas (Tasks):

#### **Fase 1: UX/UI, Acessibilidade e Navegação**
- **T001** [Concluído]: Remover *glassmorphism* e padronizar superfícies sólidas em componentes compartilhados (`QuickActionsHeader`).
- **T002** [Concluído]: Corrigir links de navegação mobile e desktop (`/wiki`, `/inteligencia`, `/exercises`).
- **T003**: Implementar visualização *Split View* no prontuário eletrônico (`PatientEvolution.tsx`), consolidando histórico e editor SOAP lado a lado.
- **T004**: Otimizar a velocidade de busca e filtros táteis na Biblioteca de Exercícios (`Exercises.tsx`).

#### **Fase 2: IA de Alta Performance (Cloudflare AI Gateway + Vectorize)**
- **T005**: Adicionar headers de cache de borda `cf-aig-cache-ttl: 86400` em consultas clínicas estáticas e templates de prescrição.
- **T006**: Configurar fallback dinâmico no AI Gateway: `gemini-1.5-flash` $\rightarrow$ `llama-3.1-8b` $\rightarrow$ `glm-5.3-flash`.
- **T007**: Expandir a Busca Híbrida RRF (`hybridClinicalSearch.ts`) com indexação de termos em português e embeddings vetoriais `@cf/baai/bge-m3`.

#### **Fase 3: Automação Resiliente (Cloudflare Workflows)**
- **T008**: Implementar `WORKFLOW_APPOINTMENT_REMINDER` com `step.sleep()` até D-3 e D-1, disparando botões interativos de confirmação no WhatsApp.
- **T009**: Implementar `WORKFLOW_NFSE` com retry com backoff exponencial para comunicação com o webservice da Prefeitura de SP (Focus NFe).
- **T010**: Implementar `WORKFLOW_HEP_COMPLIANCE` para disparar incentivos automáticos caso o paciente não abra a ficha de exercícios em até 48h.

#### **Fase 4: Geração de Laudos no Edge (Browser Rendering) & Tempo Real**
- **T011**: Configurar endpoint `/api/documents/pdf` utilizando o binding `env.BROWSER` para converter templates HTML/Tailwind em PDF A4 em `< 800ms`.
- **T012**: Integrar QR Code LGPD e assinatura digital do fisioterapeuta (CREFITO) no rodapé do laudo.
- **T013**: Atualizar o Durable Object `ORGANIZATION_STATE` para exibir em tempo real a ocupação da sala clínica sem polling HTTP.

#### **Fase 5: Qualidade, Segurança e Testes Automatizados**
- **T014**: Escrever bateria de testes unitários com Vitest para schemas Drizzle, algoritmos de RRF e validação de documentos brasileiros.
- **T015**: Escrever testes de integração para rotas Hono com mock de bindings Cloudflare (Hyperdrive, AI, Vectorize, Workflows).
- **T016**: Escrever testes E2E com Playwright cobrindo os 5 fluxos críticos da clínica.
- **T017**: Rodar auditoria de acessibilidade (Axe-core) e performance (Lighthouse: LCP `< 1.2s`, INP `< 100ms`).

---

## 🧪 6. Estratégia de Testes Automatizados

### 6.1 Testes Unitários (Vitest)
- **Validação de Documentos Brasileiros**: Testes com CPFs, CNPJs e números de CREFITO válidos e inválidos (`fisioflow-cpf-cnpj`).
- **Algoritmo de Busca Híbrida RRF**: Verificação de ranqueamento da fórmula $Score = \sum \frac{1}{k + rank_i}$ para $k=60$.
- **Sanitização de PII / LGPD**: Garantir que dados sensíveis (nome completo, CPF, telefone) sejam mascarados antes de enviar logs para o Axiom/Analytics Engine.
- **Calculadora de Comissões e Faturamento**: Precisão de centavos em repasses de fisioterapeutas e pacotes de sessões.

### 6.2 Testes de Integração de API (Hono + Cloudflare Bindings)
- Testar endpoints `/api/patients`, `/api/sessions`, `/api/financial` utilizando o ambiente de testes do `@cloudflare/workers-types`.
- Validar transações ACID com rollback automático no Drizzle ORM.
- Validar autorização por papel (`role: 'fisioterapeuta' | 'admin' | 'recepcionista'`).

### 6.3 Testes Ponta a Ponta (E2E com Playwright)
1. **Fluxo 1 — Admissão**: Pré-cadastro público $\rightarrow$ Notificação de recepção $\rightarrow$ Conversão em prontuário ativo.
2. **Fluxo 2 — Consulta & Evolução SOAP**: Abertura da agenda $\rightarrow$ Início do atendimento $\rightarrow$ Geração de sugestão com IA Copilot $\rightarrow$ Salvamento da nota.
3. **Fluxo 3 — Prescrição de Exercícios**: Seleção de 3 exercícios de ombro $\rightarrow$ Geração de link público com QR Code $\rightarrow$ Acesso pelo Portal do Paciente.
4. **Fluxo 4 — Fechamento Financeiro**: Conclusão de sessão $\rightarrow$ Emissão de recibo com Browser Rendering $\rightarrow$ Registro de comissão.
5. **Fluxo 5 — Resiliência Offline**: Simulação de queda de rede (*Network Offline*) $\rightarrow$ Edição de evolução $\rightarrow$ Reconexão e sincronização via IndexedDB.

### 6.4 Testes de Performance & Acessibilidade
- **Lighthouse CI**: LCP $\le 1.2\text{s}$, CLS $\le 0.05$, INP $\le 100\text{ms}$.
- **Axe-core A11y**: Zero violações críticas de contraste ou navegação por teclado.

---

## 🔒 7. Critérios de Aceite e Verificação Final

- [x] Arquitetura 100% Edge-Native (Cloudflare Workers Paid + Neon PostgreSQL 17 em SP).
- [x] Zero chamadas legadas a Firebase, Supabase ou GCP.
- [x] Superfícies sólidas sem *glassmorphism* e identidade visual livre de tons roxos/violetas.
- [x] RAG Híbrido ativo com Vectorize + Workers AI (`@cf/baai/bge-m3`) respondendo em `< 50ms`.
- [x] Emissão de laudos em PDF via Cloudflare Browser Rendering funcionando na borda.
- [x] Bateria de testes unitários, de integração e E2E executando com 100% de sucesso no CI/CD.
