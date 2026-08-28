# Plano de Implementação — Wiki Unificada (Article-First)

**Baseado em:** `docs/superpowers/specs/2026-08-28-wiki-unified-articles-design.md`
**Data:** 2026-08-28
**Estimativa:** ~4-6 semanas (2 devs)

---

## Fases

### Fase 0: Preparação & Infra (Semana 1)

#### 0.1 Provisionamento Cloudflare
- [ ] **AI Search Collections**: Provisionar collections por org (script `scripts/provision-ai-search.ts`)
  - `npx wrangler ai-search collections create --name org-{orgId}`
  - `npx wrangler ai-search collections create --name patient-{orgId}`
  - Bindings no `wrangler.jsonc`: `AI_SEARCH`, `AI_SEARCH_PATIENT`
- [ ] **R2 Bucket**: `fisioflow-articles-{env}` com CORS configurado
- [ ] **Workers AI Models**: Verificar registry em `apps/api/src/lib/workersAi.ts`
  - Embeddings: `@cf/baai/bge-base-en-v1.5` (768 dims)
  - Reranker: `@cf/bge-reranker-base`
- [ ] **Queue/Workflow**: Criar `article-indexing` queue + `ArticleIndexingWorkflow`

#### 0.2 Neon Branch & Migração
- [ ] `neon branches create --name migration-articles-unified`
- [ ] Script de migração: `scripts/migrate-to-articles.ts`
  - Dry-run mode, idempotência por `legacy_source_id`
  - Mapeia: `wiki_pages` + `knowledge_items` + `knowledge_articles` + `exercise_protocols` → `articles` + `articles_versions`
- [ ] Validação automatizada (contagens, FKs, JSONB schema, slugs únicos)
- [ ] Teste de indexação na branch + smoke test RAG
- [ ] Rollback test: point-in-time restore

#### 0.3 Schema Drizzle
- [ ] `packages/db/src/schema/articles.ts` — tabela `articles` + `articles_versions`
- [ ] Índices: GIN metadata, tsvector PT-BR, parciais por `deleted_at IS NULL`
- [ ] FKs: `approved_version_id`, `published_version_id` → `articles_versions(id) ON DELETE SET NULL`
- [ ] `organization_id` FK em `articles_versions`
- [ ] Migration: `apps/api/migrations/01XX_articles_unified.sql` + `.down.sql`

---

### Fase 1: Backend API (Semanas 1-2)

#### 1.1 Rotas Core `/api/articles`
| Arquivo | Rotas | Prioridade |
|---------|-------|------------|
| `apps/api/src/routes/articles.ts` | `GET /articles`, `GET /articles/:id`, `POST /articles`, `PUT /articles/:id`, `DELETE /articles/:id` | P0 |
| `apps/api/src/routes/articlesSearch.ts` | `GET /articles/search`, `POST /articles/:id/ask` | P0 |
| `apps/api/src/routes/articlesTransitions.ts` | `POST /articles/:id/transitions`, `POST /articles/:id/assignments` | P1 |
| `apps/api/src/routes/articlesUpload.ts` | `POST /articles/upload` (multipart → R2) | P0 |
| `apps/api/src/routes/articlesStats.ts` | `GET /articles/stats` | P1 |

#### 1.2 Serviços & Utilitários
- [ ] `apps/api/src/lib/articlesService.ts` — CRUD + optimistic lock (`row_version`)
- [ ] `apps/api/src/lib/articlesIndexing.ts` — serialize + chunk + upload AI Search
- [ ] `apps/api/src/lib/r2Upload.ts` — streaming upload to R2 (≤4MB, tipos permitidos)
- [ ] `apps/api/src/lib/aiSearchClient.ts` — wrapper tipado para AI Search (query, upsert, delete)
- [ ] `apps/api/src/lib/rag.ts` — pipeline RAG: query → rerank → answer + citations

#### 1.3 Workflows & Queues
- [ ] `apps/api/src/workflows/articleIndexing.ts` — `ArticleIndexingWorkflow`
  - Steps: fetch → render markdown → chunkClinicalDoc → upload chunks → update status
  - Retry policy: 3x com backoff exponencial
  - Dead letter queue para falhas persistentes
- [ ] Queue consumer: `apps/api/src/queues/articleIndexing.ts`

#### 1.4 Integração Legacy (Deprecation)
- [ ] Rotas legadas (`/api/wiki/*`, `/api/knowledge/*`) retornam `410 Gone`
- [ ] Headers: `Sunset: <ISO-date>`, `Link: /api/articles; rel="successor-version"`
- [ ] Feature flag `NEW_ARTICLES_MODEL` (Neon branch setting / KV)

---

### Fase 2: Frontend — Dashboard & Lista (Semanas 2-3)

#### 2.1 Dashboard Dual View (`src/features/wiki/pages/WikiDashboard.tsx`)
- [ ] Toggle `[👤 Pessoal] [⚙️ Gestão]` — estado em `localStorage` + URL `?view=personal|management`
- [ ] **Pessoal**: Stats cards, Favoritos (⭐), Recentes (últimos 10), Busca rápida
- [ ] **Gestão**: Fila de curadoria (tabs: inbox, review, pending-pub, failed-index), Alertas (vencendo, duplicatas)
- [ ] Hooks: `useArticlesStats`, `useFavorites`, `useRecentArticles`, `useCurationQueue`

#### 2.2 Lista de Artigos (`src/features/wiki/pages/ArticlesList.tsx`)
- [ ] Tabs por Kind: `Todos | PDFs | Protocolos | Apresentações | Links | Notas`
- [ ] Filtros laterais (collapsible mobile): Status editorial, Visibilidade, Tags, Autor, Data
- [ ] Cards com: Kind badge, Status chip, Snippet (400 chars), Ações (Ver, Editar, Perguntar IA, ⭐)
- [ ] Busca RAG no topo: debounce 300ms, loading skeleton, empty state
- [ ] Paginação cursor-based (infinite scroll desktop, paginação mobile)

#### 2.3 Componentes Compartilhados
- [ ] `ArticleCard.tsx` — card base por kind (props: `article`, `variant: 'default'|'compact'`)
- [ ] `ArticleKindBadge.tsx` — badge colorido por kind
- [ ] `EditorialStatusChip.tsx` — chip com cor semântica
- [ ] `VisibilityIndicator.tsx` — ícone + tooltip (Público/Org/Paciente)
- [ ] `RAGSearchBar.tsx` — busca unificada com toggle `scope`

---

### Fase 3: Frontend — Detalhe & Editores (Semanas 3-4)

#### 3.1 Detalhe do Artigo (`src/features/wiki/pages/ArticleDetail.tsx`)
- [ ] Layout 2-col: Sidebar metadados (kind-specific) + Main content renderizado
- [ ] **Metadados por Kind**:
  - PDF: autores, journal, ano, DOI, PMID, evidence_level, file_size
  - Link: domínio, favicon, og:description, URL original
  - Protocolo: condição, fases (semanas, objetivos, exercícios), contraindicações, evidence_level
  - Apresentação: slides_count, formato, speaker_notes, evento, data, video_url
  - Nota: tags, related_articles, is_clinical_pearl
- [ ] `content_html` sanitizado (DOMPurify config: allow `h1-h3, p, ul, ol, li, strong, em, table, thead, tbody, tr, th, td`)
- [ ] Ações header: `Perguntar IA` (modal), `Copiar Markdown`, `Favoritar`, `Compartilhar`
- [ ] Seção Fontes & Proveniência: links clicáveis, DOI/PMID resolvidos

#### 3.2 Editor de Protocolos (`src/features/wiki/pages/ProtocolEditor.tsx`)
- [ ] Formulário estruturado (React Hook Form + Zod):
  - Condição (autocomplete via `wiki_dictionary`)
  - Fases: array dinâmico (semana início/fim, objetivos[], exercícios[])
  - Contraindicações (textarea)
  - Evidence level (select: 1A, 1B, 2A, 2B, 3, 4, 5, Consensus)
  - Protocol type (select: rehab, prehab, return-to-sport, conservative)
- [ ] Preview pane (Markdown renderizado) lado a lado
- [ ] Validação: ≥1 fase, objetivos não vazios, semanas não sobrepostas
- [ ] Save draft → `editorial_status='draft'`; Submit → `triage`

#### 3.3 Editor de Apresentações (`src/features/wiki/pages/PresentationEditor.tsx`)
- [ ] Tabs: `[Upload] [Editor Slides] [Link Externo]`
- [ ] **Upload**: Drag-drop PPTX/PDF → R2 → extrai texto (pdf-parse) → cria artigo `kind=presentation`
- [ ] **Editor Slides**: MDX editor (Monaco/CodeMirror) com frontmatter YAML
  - Live preview Reveal.js (iframe sandboxed)
  - Speaker notes por slide
  - Export: PDF (print CSS), PPTX (marp-cli)
- [ ] **Link Externo**: URL + metadados manuais (título, evento, data, speaker)
- [ ] Validação: slides ≥ 1, título obrigatório

#### 3.4 Editor Genérico (`src/features/wiki/pages/ArticleEditor.tsx`)
- [ ] Switch por `kind` → renderiza editor específico
- [ ] Campos comuns: Título, Descrição, Visibilidade, Tags
- [ ] Auto-save draft (debounce 2s, IndexedDB backup)
- [ ] Version history sidebar (carrega `articles_versions`)

---

### Fase 4: RAG & Busca (Semana 4)

#### 4.1 Busca Unificada
- [ ] `GET /api/articles/search` — integração completa AI Search
- [ ] Filtros: `kind`, `visibility`, `editorial_status`, `scope`, `tags`
- [ ] Rerank via Workers AI (`@cf/bge-reranker-base`)
- [ ] Response: `answer` (markdown) + `sources[]` com `heading`, `snippet`, `score`

#### 4.2 Pergunta sobre Artigo (`POST /api/articles/:id/ask`)
- [ ] Modal no detalhe: input pergunta + streaming response
- [ ] Contexto: apenas chunks do artigo (`article_id` filter)
- [ ] Citações inline: `[¹]` linkando para heading no conteúdo

#### 4.3 Otimizações
- [ ] Cache KV: queries frequentes (TTL 1h)
- [ ] Prefetch: pré-carrega chunks dos top-5 resultados
- [ ] Analytics Engine: log `searchTimeMs`, `resultCount`, `clickedResultId`

---

### Fase 5: Migração & Cutover (Semana 5)

#### 5.1 Execução Migração
- [ ] Roda `scripts/migrate-to-articles.ts` na branch de migração
- [ ] Validação: contagens, integridade, JSONB schema, slugs
- [ ] Reindex completo via Workflow (batch 100 artigos)
- [ ] Smoke tests RAG: 20 queries representativas

#### 5.2 Cutover Produção
- [ ] Feature flag `NEW_ARTICLES_MODEL=true` (gradual: 10% → 50% → 100%)
- [ ] Monitoramento: error rate, latency, index status
- [ ] Deprecation headers ativos nas rotas legadas
- [ ] Comunicação: changelog, docs atualizadas, treino equipe

#### 5.3 Limpeza Pós-Cutover (14 dias)
- [ ] Remove rotas legadas do roteador Hono
- [ ] Drop tabelas legadas (opcional, após backup): `wiki_pages`, `knowledge_items`, `knowledge_articles`, `exercise_protocols`
- [ ] Remove imports legados do código

---

### Fase 6: Qualidade & Entrega (Semana 6)

#### 6.1 Testes
| Tipo | Cobertura Mínima | Arquivos |
|------|------------------|----------|
| Unit (Vitest) | 80% | services, utils, validators |
| Integration | 70% | API routes, workflows |
| E2E (Playwright) | 10 fluxos críticos | Dashboard, List, Detail, Editors, Search |
| Load (k6) | RAG p95 < 2s | 100 VUs, 5min |

#### 6.2 Observabilidade
- [ ] Logs estruturados (pino) com `requestId`, `organizationId`, `articleId`
- [ ] Metrics: `articles.created`, `articles.indexed`, `search.latency`, `rag.answer_quality`
- [ ] Alertas: index failure rate > 5%, search p95 > 3s, queue lag > 5min

#### 6.3 Documentação
- [ ] `docs/api/articles.md` — OpenAPI spec
- [ ] `docs/guides/wiki-migration.md` — guia para usuários
- [ ] `CHANGELOG.md` — breaking changes, migration guide

---

## Dependências Críticas

| Task | Bloqueia | Risco |
|------|----------|-------|
| AI Search collections provisioning | Indexação, Busca RAG | Alto — provisionamento manual via dashboard |
| Migration script validação | Cutover | Crítico — falha = rollback total |
| R2 CORS + streaming upload | Upload PDF/PPTX | Médio — testar com arquivos 4MB |
| Workers AI model availability | Embeddings, Reranker | Baixo — modelos estáveis no registry |

---

## Definição de Pronto (DoD) por Fase

- **Fase 0**: Branch de migração validada; AI Search collections ativas; R2 bucket pronto
- **Fase 1**: Todas rotas `/api/articles/*` 200/201; testes unit + integration passam; OpenAPI gerado
- **Fase 2**: Dashboard dual view funcional; lista com tabs/filters; busca RAG retorna resultados
- **Fase 3**: Detalhe renderiza por kind; 3 editores criam artigos indexáveis; auto-save funciona
- **Fase 4**: RAG answer + citations; pergunta artigo específico; p95 < 2s
- **Fase 5**: Migração executada em prod; feature flag 100%; rotas legadas 410
- **Fase 6**: Testes passam; observabilidade ativa; docs publicadas; stakeholder sign-off

---

## Riscos & Contingências

| Risco | Probabilidade | Impacto | Contingência |
|-------|---------------|---------|--------------|
| AI Search collection provisioning falha | Média | Alto | Fallback: busca textual Postgres (tsvector) até resolver |
| Migração big bang perde dados | Baixa | Crítico | Point-in-time restore Neon; script idempotente re-executável |
| RAG latência > 2s p95 | Média | Médio | Cache KV agressivo; reduzir top-K; async streaming response |
| Upload 4MB falha no Workers | Baixa | Médio | Chunked upload via R2 presigned URL (multipart) |
| Breaking changes clientes externos | Baixa | Alto | 14 dias deprecation headers; API versioning `/v2/articles` |

---

## Próximos Passos Imediatos

1. **Hoje**: Provisionar AI Search collections (dev + staging)
2. **Amanhã**: Criar branch Neon migração + iniciar script `migrate-to-articles.ts`
3. **Dia 3**: Schema Drizzle + migration SQL + validação branch
4. **Dia 4**: Iniciar API routes `/api/articles` (CRUD + upload)
5. **Semana 2**: Workflows indexação + busca RAG + frontend dashboard