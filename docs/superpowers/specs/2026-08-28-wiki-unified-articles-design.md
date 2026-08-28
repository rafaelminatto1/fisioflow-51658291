# Wiki Unificada — Modelo Article-First

**Data:** 2026-08-28
**Status:** Aprovado para implementação

---

## Objetivo

Substituir a arquitetura fragmentada atual (`wiki_pages` + `knowledge_items` + `knowledge_articles` + `exercise_protocols`) por um **único modelo canônico `articles`** com tipo discriminado, busca RAG unificada no Cloudflare AI Search, e UI simplificada: **Dashboard dual-view + Artigos**.

---

## Princípios

- **Single Source of Truth**: uma tabela `articles` para todo conteúdo clínico
- **Cloudflare-Native**: R2 (arquivos) + AI Search (vetor) + Workers (compute) + Neon/Hyperdrive (SQL)
- **RAG-First**: busca semântica única para todos os tipos de conteúdo
- **Migração Big Bang**: cutover atômico via branch Neon + feature flag
- **Reuso de Capabilities**: mantém `manage_library`, `clinical_review`, `publish_knowledge`

---

## Arquitetura

```
┌─────────────────────────────────────────────────────────────────┐
│                        Cloudflare Workers                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │  Hono API   │  │  Workflows  │  │   Queues    │              │
│  │ /api/articles   │  Indexing   │  │  Async jobs │              │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘              │
└─────────┼────────────────┼────────────────┼─────────────────────┘
          │                │                │
          ▼                ▼                ▼
┌─────────────────┐ ┌─────────────┐ ┌─────────────────┐
│   Neon Postgres │ │  Cloudflare │ │      R2         │
│   (Hyperdrive)  │ │  AI Search  │ │  (PDFs/PPTX)    │
│  articles table │ │  (vector)   │ │  org/{id}/...   │
└─────────────────┘ └─────────────┘ └─────────────────┘
```

**Fluxo de indexação:** `POST /api/articles` → `Queue: index-article` → `Workflow: chunk + embed + upsert AI Search` → `D1: update technical_status=indexed`

---

## Modelo de Dados

### Tabela `articles`

```sql
CREATE TABLE articles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  slug            TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN (
    'pdf', 'link', 'protocol', 'presentation', 'note'
  )),

  title           TEXT NOT NULL,
  description     TEXT,
  content_md      TEXT,
  content_html    TEXT,

  metadata        JSONB NOT NULL DEFAULT '{}',
  /*
     pdf:           { file_key, page_count, file_size, authors[], journal, year, doi, pmid, evidence_level }
     link:          { url, domain, favicon_url, og_image, og_description }
     protocol:      { condition, phases[], weeks_total, objectives, contraindications, evidence_level, protocol_type }
     presentation:  { slides_count, format, speaker_notes, event, date, video_url }
     note:          { tags[], related_articles[], is_clinical_pearl }
  */

  file_key        TEXT,
  file_name       TEXT,
  file_size       BIGINT,
  mime_type       TEXT,

  visibility      TEXT NOT NULL DEFAULT 'org' CHECK (visibility IN ('public','org','patient')),
  editorial_status TEXT NOT NULL DEFAULT 'draft' CHECK (editorial_status IN (
    'draft','triage','clinical_review','approved','published','review_due','archived'
  )),
  technical_status TEXT NOT NULL DEFAULT 'not_started' CHECK (technical_status IN (
    'not_started','queued','processing','indexed','failed'
  )),
  approved_version_id  UUID REFERENCES articles_versions(id) ON DELETE SET NULL,
  published_version_id UUID REFERENCES articles_versions(id) ON DELETE SET NULL,

  version         INT NOT NULL DEFAULT 1,
  row_version     INT NOT NULL DEFAULT 1,

  created_by      TEXT NOT NULL,
  updated_by      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,

  CONSTRAINT articles_org_unique_slug UNIQUE (organization_id, slug) WHERE deleted_at IS NULL
);

-- Índices
CREATE INDEX idx_articles_org_kind ON articles (organization_id, kind) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_org_visibility ON articles (organization_id, visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_org_editorial ON articles (organization_id, editorial_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_articles_metadata_gin ON articles USING GIN (metadata);
CREATE INDEX idx_articles_search_tsv ON articles USING GIN (
  to_tsvector('portuguese', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(content_md,''))
) WHERE deleted_at IS NULL;

-- Histórico de versões
CREATE TABLE articles_versions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id      UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  version_number  INT NOT NULL,
  title           TEXT NOT NULL,
  content_md      TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}',
  editorial_status TEXT NOT NULL,
  change_summary  TEXT,
  created_by      TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (article_id, version_number)
);
```

---

## API Routes — `/api/articles`

| Método | Rota | Descrição | Capability |
|--------|------|-----------|------------|
| `GET` | `/articles` | Lista paginada + filtros (kind, visibility, status, q) | — |
| `GET` | `/articles/:id` | Detalhe completo + conteúdo renderizado | — |
| `POST` | `/articles` | Cria artigo (multipart para upload) | `manage_library` |
| `PUT` | `/articles/:id` | Atualiza + cria versão | `manage_library` |
| `DELETE` | `/articles/:id` | Soft delete | `manage_library` |
| `POST` | `/articles/:id/transitions` | Transição editorial (submit, approve, publish, etc.) | `clinical_review` \| `publish_knowledge` |
| `POST` | `/articles/:id/assignments` | Atribui owner/reviewer | `manage_library` |
| `POST` | `/articles/upload` | Upload PDF/PPTX → R2 + cria artigo `kind=pdf/presentation` | `manage_library` |
| `GET` | `/articles/search` | **Busca unificada RAG** (query, filters, limit) | — |
| `POST` | `/articles/:id/ask` | **Pergunta RAG** sobre um artigo específico | — |
| `GET` | `/articles/stats` | Contadores para dashboard (por kind, status, etc.) | — |

### Busca Unificada (`GET /articles/search`)

```typescript
interface SearchParams {
  q: string;
  kind?: ArticleKind[];
  visibility?: Visibility[];
  editorial_status?: Status[];
  tags?: string[];
  limit?: number;
  cursor?: string;
}

interface SearchResult {
  data: Array<{
    id: string;
    title: string;
    kind: ArticleKind;
    snippet: string;
    score: number;
    metadata: Record<string, unknown>;
    highlights: string[];
  }>;
  meta: { cursor?: string; total?: number; searchTimeMs: number };
}
```

---

## UI/UX — Telas Principais

### Dashboard (`/wiki`) — Dual View

```
┌────────────────────────────────────────────────────────────┐
│  [👤 Pessoal] [⚙️ Gestão]  ← Toggle                        │
├────────────────────────────────────────────────────────────┤
│  PESSOAL                          GESTÃO                   │
│  ┌─────────────────────────┐    ┌────────────────────────┐ │
│  │ 📊 Minhas Estatísticas  │    │ 📋 Fila de Curadoria   │ │
│  │  • 12 artigos salvos    │    │  Caixa entrada: 5      │ │
│  │  • 3 protocolos ativos  │    │  Em revisão: 2         │ │
│  │  • 7 PDFs indexados     │    │  Aguardando pub: 1     │ │
│  ├─────────────────────────┤    │  Falhas índice: 0      │ │
│  │ ⭐ Favoritos            │    ├────────────────────────┤ │
│  │  • Protocolo LCA...     │    │ ⚠️ Alertas             │ │
│  │  • Aula: Ombro...       │    │  • 3 itens vencendo    │ │
│  ├─────────────────────────┤    │  • 1 duplicata detect. │ │
│  │ 🕐 Recentes             │    └────────────────────────┘ │
│  │  • PDF: RCT Ombro 2024  │                                │
│  └─────────────────────────┘                                │
└────────────────────────────────────────────────────────────┘
```

### Lista de Artigos (`/wiki/articles`)
- Tabs por Kind: Todos | PDFs | Protocolos | Apresentações | Links | Notas
- Filtros laterais: Status editorial, Visibilidade, Tags, Autor
- Cards: Título + Kind badge + Status chip + Snippet + Ações

### Detalhe do Artigo (`/wiki/articles/:id`)
- Metadados estruturados por kind
- Conteúdo Markdown renderizado
- Ações: Perguntar IA, Copiar, Favoritar
- Fontes & Proveniência

### Editor de Protocolos (`/wiki/articles/new?kind=protocol`)
- Formulário estruturado: Condição → Fases → Contraindicações → Nível evidência
- Validação client + server-side
- Preview em tempo real

### Editor de Apresentações (`/wiki/articles/new?kind=presentation`)
- Tabs: [Upload PPTX/PDF] [Editor Slides MDX/Reveal.js] [Link Externo]
- Upload → extrai texto para indexação + salva no R2

---

## RAG / Vector Search — Cloudflare AI Search

### Configuração do Índice

```typescript
// Um índice AI Search por organização (namespace: org:{organizationId})
interface IndexedDoc {
  id: string;                    // article_id
  filename: string;              // articles/{id}--{chunk}.md
  text: string;                  // chunk com breadcrumb
  metadata: {
    source: "article";
    kind: ArticleKind;
    article_id: string;
    title: string;
    organization_id: string;
    visibility: "public" | "org" | "patient";
    editorial_status: string;
    condition?: string;
    evidence_level?: string;
    tags?: string[];
    year?: number;
    heading: string;
    chunk_index: number;
    total_chunks: number;
  };
}
```

### Pipeline de Indexação (Workflow)

1. Queue recebe `{ articleId, action: "index" | "reindex" | "delete" }`
2. Workflow step: fetch article + render markdown por kind
3. Step: `sectionChunker.chunkClinicalDoc(doc, { status, sourceType: kind })`
4. Step: parallel upload chunks to AI Search (metadata enriquecida)
5. Step: update `article.technical_status = "indexed" | "failed"`
6. Step: sync patient index se `visibility === "patient"`

### Busca RAG (`GET /articles/search?q=...`)

1. AI Search query com filtro: `organization_id` + `visibility` (org|public) + `editorial_status=published`
2. Top-K chunks → rerank (Workers AI bge-reranker)
3. Monta resposta: `answer` + `citations` (chunk.metadata.heading + article.title)
4. Retorna: `{ answer, sources: [{ article_id, title, kind, heading, snippet, score }] }`

### Pergunta sobre Artigo Específico (`POST /articles/:id/ask`)

- Mesmo fluxo mas filtro `article_id = :id` → resposta contextualizada

---

## Migração Big Bang

### Estratégia

```bash
# 1. Cria branch Neon de migração
neon branches create --name migration-articles-unified

# 2. Script de transformação (TypeScript)
#    Lê: wiki_pages, knowledge_items, knowledge_articles, exercise_protocols
#    Escreve: articles + articles_versions

# 3. Validação automatizada
#    - Contagem de registros por tipo
#    - Integridade referencial (organization_id, created_by)
#    - JSONB metadata válido por kind
#    - Slugs únicos por org

# 4. Teste de indexação em branch
#    - Roda reindex completo no AI Search (binding de teste)
#    - Valida busca RAG funciona

# 5. Cutover
#    - Feature flag: NEW_ARTICLES_MODEL=true
#    - Deploy Workers com novo código
#    - Apaga rotas legadas (/api/wiki, /api/knowledge) após 7 dias
```

### Mapeamento Legado → `kind`

| Origem | `kind` | Notas |
|--------|--------|-------|
| `wiki_pages` (category=protocolo) | `protocol` | Extrai phases de `content_md` via heurística |
| `wiki_pages` (outros) | `note` | Preserva conteúdo + tags |
| `knowledge_items` (kind=source/pdf) | `pdf` | Usa `knowledge_articles` para metadata |
| `knowledge_items` (kind=protocol/trail/test/exercise) | `protocol` | Mapeia campos |
| `knowledge_items` (kind=guidance/page/term) | `note` | |
| `exercise_protocols` | `protocol` | Migra direto (já estruturado) |
| `knowledge_articles` (type=pdf) | `pdf` | |
| `knowledge_articles` (type=link) | `link` | |

---

## Permissões — Reuso de Capabilities

| Ação | Capability | Validação Adicional |
|------|------------|---------------------|
| Criar artigo | `manage_library` | org_id = user.org |
| Editar artigo | `manage_library` | owner OU assignee |
| Submeter para revisão | (autenticado) | é autor da versão |
| Aprovar versão | `clinical_review` | revisor ≠ submissor; versão vigente |
| Publicar | `publish_knowledge` | `approved_version_id === versionId` |
| Despublicar | `publish_knowledge` | — |
| Atribuir owner/reviewer | `manage_library` | user ativo na org |
| Ver artigo `visibility=org` | (membro da org) | — |
| Ver artigo `visibility=patient` | `patient_visible` flag + config | — |
| Buscar (RAG) | (autenticado) | Filtra por visibility + editorial_status=published |
| Upload PDF/PPTX | `manage_library` | ≤ 4MB, tipo válido |

---

## Fora do Escopo (Primeiro Incremento)

- Edição colaborativa em tempo real
- Aprovação autônoma por IA
- Publicação pública fora da organização
- Substituição integral imediata do dicionário (`wiki_dictionary`)
- Coleções pessoais/compartilhadas/institucionais (vêm no incremento 2)
- Taxonomia avançada (`knowledge_concepts`)

---

## Critérios de Aceite

1. **Migração**: Branch de migração criada, script roda sem erros, validações passam
2. **API**: Todas as rotas `/api/articles/*` respondem 200/201 com contratos corretos
3. **Indexação**: Workflow indexa 100% dos artigos migrados no AI Search; `technical_status=indexed`
4. **Busca RAG**: `GET /articles/search?q=...` retorna resposta com citações em < 2s
5. **Dashboard**: Dual view (Pessoal/Gestão) carrega dados reais; zero mock
6. **UI**: `/wiki/articles` lista com tabs por kind; `/wiki/articles/:id` mostra detalhe por kind
7. **Editores**: Protocolos e Apresentações criam artigos válidos indexáveis
8. **Permissões**: Capabilities bloqueiam ações não autorizadas (testes 403/409)
9. **Cutover**: Feature flag ativa novo modelo; rotas legadas retornam 410 após 7 dias
10. **Qualidade**: TypeScript strict, lint, Prettier, build web, testes Vitest/Playwright passam

---

## Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Migração big bang falha | Branch Neon isolado; rollback = delete branch; feature flag para toggle |
| JSONB metadata queries lentas | Índices GIN + colunas geradas para campos filtrados frequentemente |
| AI Search custos | Batch upload; chunking otimizado; cache de embeddings |
| Perda de dados legado | Backup point-in-time antes do cutover; 7 dias de coexistência |
| Quebra de deep links | Redirects `/wiki/:slug` → `/wiki/articles/:id` via slug mapping |