A arquitetura do **FisioFlow** foi projetada para ser nativa da borda (Edge-Native), utilizando a infraestrutura global da Cloudflare e o escalonamento serverless do Neon PostgreSQL.

As diretrizes operacionais e restrições do sistema estão documentadas em [Regras de Negócio (BUSINESS_RULES.md)](file:///home/rafael/Documents/fisioflow/fisioflow-51658291/BUSINESS_RULES.md).

## 🚀 Tecnologias Principais (Cloudflare Workers Paid + Neon)

| Camada | Tecnologia | Implementação & Vantagens Cloudflare Paid |
| :--- | :--- | :--- |
| **Runtime & Edge API** | Cloudflare Workers (Paid) | API Hono.js/TypeScript em `apps/api` com limites estendidos de CPU (sem throttling) e escalabilidade global. |
| **Frontend Assets** | Cloudflare Pages / Assets | SPA React 19 + Vite 8 hospedado globalmente com CDN edge e roteamento atômico. |
| **Database** | **Neon DB (PostgreSQL 17)** | Banco relacional serverless com **Drizzle ORM** fixado em São Paulo (`sa-east-1`). |
| **Conexões & Pooling** | **Cloudflare Hyperdrive** | Pooling global de conexões TCP/TLS para o Neon, reduzindo a latência de ~100ms para ~5ms. |
| **Auth & Identidade** | **Neon Auth (JWKS)** | Gestão de identidade com validação descentralizada via chaves públicas (JWKS). |
| **IA & Roteamento Universal** | **Cloudflare AI Gateway** | Gateway universal (`FISIOFLOW_AI_GATEWAY_URL`) com cache na borda (`cf-aig-cache-ttl`), fallbacks automáticos, DLP e observabilidade de tokens. |
| **Busca Semântica & RAG** | **Cloudflare AI Search & Vectorize** | Index vetorial `fisioflow-clinical` + Workers AI (`@cf/baai/bge-m3`) com busca híbrida RRF para exercícios e evidências científicas. |
| **Fluxos Duráveis (Orchestration)** | **Cloudflare Workflows** | Máquinas de estado duráveis e resilientes para lembretes de agenda (D-3/D-1/D-0), emissão de NFS-e e acompanhamento de adesão (HEP). |
| **PDF & Laudos no Edge** | **Cloudflare Browser Rendering** | Motor Puppeteer nativo na borda para geração instantânea de laudos, recibos e relatórios de alta em PDF. |
| **Estado em Tempo Real** | **Cloudflare Durable Objects** | Coordenação via WebSockets de presença na clínica (`ORGANIZATION_STATE`) e análise cinemática ao vivo (`ASSESSMENT_LIVE_SESSION`). |
| **Filas & Pipelines** | **Cloudflare Queues & Pipelines** | Processamento em background de tarefas assíncronas e ingestão analítica para o Lakehouse R2. |
| **Storage de Mídia** | **Cloudflare R2** | Armazenamento de vídeos de exercícios e exames com zero custo de saída (egress-free) e URLs assinadas. |
| **Resiliência & Backup** | **Geographical DR** | Neon Branching instantâneo + R2 Cross-region backup. |

## 📐 Diagrama de Arquitetura Completa

```mermaid
graph TD
    User((Paciente / Fisioterapeuta)) --> CF_Edge[Cloudflare Edge / WAF & Turnstile]
    CF_Edge --> CF_Assets[Cloudflare Assets - Frontend React 19]
    CF_Edge --> CF_Workers[Cloudflare Workers API - Hono.js]

    subgraph "Inteligência Artificial & Busca Semântica"
        CF_Workers --> CF_AIGateway[Cloudflare AI Gateway Universal]
        CF_AIGateway --> Workers_AI[Workers AI - Llama 3.1 / DeepSeek / Whisper / BGE-M3]
        CF_AIGateway --> Frontier_AI[Frontier Models - Gemini 1.5 / GPT-4o Mini]
        CF_Workers --> Vectorize[Cloudflare Vectorize - fisioflow-clinical]
        Vectorize -.-> Hybrid_RAG[Busca Híbrida RRF: Léxica + Vetorial]
    end

    subgraph "Fluxos Duráveis & Background"
        CF_Workers --> CF_Workflows[Cloudflare Workflows]
        CF_Workflows --> W_Reminder[Lembretes Agenda WhatsApp]
        CF_Workflows --> W_NFSE[Emissão NFS-e SP Focus]
        CF_Workflows --> W_HEP[Acompanhamento HEP]
        CF_Workers --> CF_Queues[Cloudflare Queues & Pipelines]
        CF_Workers --> CF_Browser[Cloudflare Browser Rendering - PDFs]
    end

    subgraph "Coordenação & Tempo Real"
        CF_Workers --> DO_Org[Durable Object - Presença & Salas]
        CF_Workers --> DO_Assessment[Durable Object - Sessão Ao Vivo]
    end

    subgraph "Persistência de Dados & Aceleração"
        CF_Workers --> CF_Hyperdrive[Cloudflare Hyperdrive]
        CF_Hyperdrive --> Neon_DB[(Neon PostgreSQL SP sa-east-1)]
        Neon_DB -.-> Neon_Branching[(Neon Instant Branching & DR)]
        CF_Workers --> Neon_Auth[Neon Auth JWKS]
    end

    subgraph "Armazenamento de Mídia (Egress-Free)"
        CF_Workers --> CF_R2[Cloudflare R2 Storage - Vídeos e Exames]
    end
```

## 🔐 Modelo de Segurança e Isolamento

1. **Isolamento de Tenant**: Multi-tenancy nativo com `organizationId` obrigatório e Row Level Security (RLS) verificado no Drizzle ORM.
2. **Autenticação JWT/JWKS**: Validação na borda pelas chaves públicas do Neon Auth, garantindo zero latência de autenticação externa.
3. **Conformidade LGPD & Trilha Imutável**: Logs de auditoria criptografados e mascaramento automático de PII (CPF, dados de contato) em logs de observabilidade.
4. **Presigned URLs**: Todo acesso aos vídeos de exercícios e exames no R2 utiliza URLs assinadas de curta duração.

## 💾 Fluxo de Dados Operacional

- **Leitura**: Client -> Worker -> Hyperdrive (Pooling de Borda) -> Neon DB.
- **Escrita**: Client -> Worker -> Neon DB (Transações ACID via Drizzle ORM).
- **Busca Clínica RAG**: Client -> Worker -> Cloudflare Vectorize + Workers AI (BGE-M3) + PostgreSQL tsvector (RRF).
- **Processamento Assíncrono**: Client -> Worker -> Cloudflare Workflows / Queues -> Execução Durável.

---

**Última Atualização:** Setembro de 2026  
**Status:** Produção Estável (Cloudflare Workers Paid + Neon PostgreSQL 17)

