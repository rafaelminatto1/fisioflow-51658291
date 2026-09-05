# Plano — Prompt para o Antigravity redesenhar a página de detalhe do artigo científico (Wiki FisioFlow)

## Goal

Produzir um único **prompt pronto-para-colar no Antigravity IDE** que instrui o agente a refatorar a página de leitura de artigo científico da Wiki (`/wiki/:slug`) para o layout "Player de mídias": resumo do artigo no centro + sidebar com os exercícios citados no artigo, cada um ligado ao vídeo correspondente da biblioteca de exercícios da clínica.

## Contexto atual / premissas

Após auditoria em produção (50 artigos científicos, todos acessíveis em `https://www.moocafisio.com.br/wiki/<slug>`), confirmou-se:

- A página é renderizada por **`src/components/wiki/WikiPageViewerContent.tsx`** (via `WikiPageViewer` em `src/components/wiki/WikiEditor.tsx:1270`), não por `ArticleDetailPage.tsx`.
- **`ArticleDetailPage.tsx`** (`/wiki/articles/:id`) é uma tela DIFERENTE — renderiza a tabela `articles`/`papers` (protocolos, notas, PDFs). Não é o alvo desta mudança. O prompt deve deixar isso explícito para o Antigravity não editar o arquivo errado.
- O conteúdo do artigo científico chega como blocos (`buildBlocksFromPage` → `WikiBlock`), com seções fixas: "Referência", "Versão original — abstract em inglês", "Tradução PT-BR — abstract", "Aplicação clínica", "Arquivo e acesso". Metadados: PMID, PMCID, DOI, autores, periódico, ano, licença.
- A biblioteca de exercícios já existe e tem vídeos: `useExercises` (`src/hooks/useExercises.ts`) expõe `Exercise` com `id`, `name`, `video_url`, `image_url`, `thumbnail_url`, `description`, `instructions`, `targetMuscles`, `equipment`, `body_parts`. O serviço de vídeos está em `src/services/exerciseVideos.ts` e `src/api/v2/rehab.ts` (`/api/exercise-videos`).
- **Não há hoje** nenhum cruzamento entre "exercícios citados no artigo" e a biblioteca de exercícios. O artigo cita exercícios no corpo do texto (ex.: "sustentação de peso", "mobilização", "agachamento"), mas não há metadado estruturado ligando cada citação a um `exercise.id`.

## Decisão de design (o que o prompt deve ordenar)

O prompt entregará ao Antigravity estas 4 decisões, para evitar ambiguidade:

1. **Superfície**: a página é uma superfície **Learn/Decide** (leitura de evidência clínica) — o resumo lido no centro domina; a sidebar é suporte. Não é dashboard nem formulário.
2. **Arquivo alvo**: só `WikiPageViewerContent.tsx` + um novo componente de sidebar (ele cria). Proibido editar `ArticleDetailPage.tsx`.
3. **Sidebar de exercícios**: para cada exercício *mencionado no conteúdo do artigo*, exibir um card com thumbnail/`video_url` da biblioteca. O cruzamento é por **correspondência de texto** (nome/fuzzy) entre o texto do artigo e `Exercise.name` / `aliases_pt` / `aliases_en` — já existe utilitário de fuzzy matching em `src/lib/ai/exercises.ts` (`findBestMatchingExercise`). Se não houver correspondência na biblioteca, o card aparece sem vídeo (estado vazio honesto), e não inventa vídeo.
4. **Fidelidade visual**: seguir o estilo do app (Tailwind v4 + shadcn, superfícies sólidas, sem glassmorphism), não o design genérico "centered hero + 3 cards".

## O que NÃO precisa ser decidido agora

O prompt é um artefato de texto. A implementação real (código, commits, testes) será feita pelo Antigravity, fora deste plano. Este plano só define o que o prompt contém e como validá-lo.

## Etapas

### E1. Reunir fatos que o prompt deve carregar embutidos

O prompt deve ser auto-suficiente (o Antigravity não conversa comigo). Carregar nele, de forma literal e verificável:

**Alvo (arquivos a editar):**
- `src/components/wiki/WikiPageViewerContent.tsx` — layout principal da leitura do artigo (é aqui que entra a sidebar).
- Novo componente de sidebar (o Antigravity cria, ex.: `src/components/wiki/ArticleExerciseSidebar.tsx`).

**Contratos/plumbing já existentes (REUSAR, NÃO recriar):**
- Backend: `GET /api/exercises/search/semantic?q=<texto>&limit=<n>` — busca semântica de exercícios com `AI_SEARCH_EXERCISES` (`fisioflow-rag-exercises`) e fallback pgvector. Implementado em `apps/api/src/routes/exercises.ts:1052` (`app.get("/search/semantic", ...)`).
- Frontend hook pronto: `useWorkerSemanticSearch(q, limit)` em `src/hooks/useWorkersExercises.ts:70`, que encapsula `exercisesApi.searchSemantic`.
- Client: `exercisesApi.searchSemantic(q, limit)` em `src/api/v2/exercises.ts:36`.
- Shape do exercício: `Exercise` em `src/hooks/useExercises.ts` (campos `video_url`, `image_url`, `thumbnail_url`, `description`, `instructions`). Imagem/thumbnail de YouTube já resolvida por `src/lib/imageUtils.ts`.
- Tipos da wiki: `WikiPage` em `src/types/wiki.ts`. Blocos vêm de `buildBlocksFromPage` em `src/components/wiki/WikiEditor.tsx` (`WikiPageViewer`, linha ~1270), que instancia `WikiPageViewerContent`.

**Stack e convenções (do `AGENTS.md`):**
- React 19.2 + Vite + Tailwind v4 + shadcn/Radix; Workers/Hono no backend.
- UI em PT-BR; superfícies sólidas (sem glassmorphism); tokens do tema (não cores fixas); hit targets ≥ 44px.
- Biblioteca de modelos centralizada em `apps/api/src/lib/workersAi.ts` (não hardcodar strings de modelo).

**Regra crítica de escopo:**
- É PROIBIDO tocar em `ArticleDetailPage.tsx` (é a tela `/wiki/articles/:id`, outra feature) e na tabela `articles`. O alvo é a página de artigo científico `/wiki/:slug`.

### E2. Escrever o prompt (o artefato final)

O prompt seguirá esta estrutura (ordem importa):

1. **Papel**: "Você é um designer frontend sênior num monorepo FisioFlow (React 19 + Vite + Tailwind v4 + shadcn)."
2. **Objetivo**: redesenhar a leitura de artigo científico numa página "Player de mídias" — resumo central + sidebar de exercícios-vídeo.
3. **Arquivos** (ler primeiro): lista dos 5 caminhos acima com uma linha sobre cada um.
4. **Escopo proibido** (ler/editar): `ArticleDetailPage.tsx`, a tabela `articles`, qualquer rota — só o viewer da wiki.
5. **Layout alvo** (a ordem visual, item por item): header do artigo; resumo em coluna de leitura central (largura máx. ~58ch já existente, manter); sidebar à direita com seção "Exercícios citados" listando cards com nome + vídeo da biblioteca.
6. **Regras de dados**: de onde vêm os exercícios (`useExercises`), como cruzar (fuzzy match nome/aliases contra o corpo do artigo), o que fazer quando não achar (estado vazio honesto, sem vídeo inventado), e que `video_url` pode ser YouTube (`imageUtils.ts` já gera thumbnail).
7. **Regras visuais**: sem glassmorphism; usar tokens do tema; PT-BR; acessível; responsivo (sidebar colapsa abaixo da leitura em telas estreitas).
8. **Definição de pronto**: a página renderiza o resumo, a sidebar lista os exercícios citados, cada card com vídeo quando existir, nenhum erro no console, nenhum vídeo/número inventado.
9. **Formato de saída**: diffs de código + resumo do que mudou, sem explicar o passo a passo.

### E3. Validar o prompt (antes de entregar ao usuário)

Checagens que eu faço ao final:

- O prompt nomeia `WikiPageViewerContent.tsx` como alvo e proíbe `ArticleDetailPage.tsx`.
- O prompt embute os caminhos/contratos reais (não inventados).
- O prompt contém a regra de "estado vazio honesto" (não fabricar vídeos).
- O prompt especifica PT-BR, tokens do tema, sem glassmorphism, responsivo.

### E4. Entregar

- Salvar o prompt num arquivo `.md` no diretório do projeto (ex.: `artifacts/prompt-antigravity-redesign-artigo.md`) para o usuário copiar.
- Colar o prompt completo no chat para o usuário copiar direto.

## Riscos / tradeoffs / questões em aberto

- **Risco principal**: o Antigravity editar `ArticleDetailPage.tsx` por não distinguir as duas telas. Mitigação: a seção "escopo proibido" explícita no prompt.
- **Backend**: NENHUM backend novo é necessário — `GET /api/exercises/search/semantic` + `AI_SEARCH_EXERCISES` já existem e estão em produção. O prompt deve ordenar reuso, não criação.
- **Como extrair as citações de exercício do artigo**: duas etapas conceitualmente distintas, mas o prompt pode resolver ambas no mesmo fluxo, sem inventar nada:
  1. *Gerar as consultas*: derivar do texto/abstract do artigo uma lista curta de termos de exercício/região (ex.: a partir do abstract do artigo de fratura de tornozelo → "sustentação de peso", "mobilização tornozelo", "exercício resistido"). Isso usa Workers AI (os modelos já estão em `workersAi.ts`) ou heurística de palavras-chave — o prompt deixa como escolha do agente, desde que não fabricar resultados.
  2. *Resolver na biblioteca*: para cada consulta, chamar `useWorkerSemanticSearch(q)` e apresentar o top match com `video_url`. Sem match (score baixo / lista vazia) → card sem vídeo (estado vazio honesto).
- **Cruzamento é semântico, não exato**: o resultado da busca semântica pode não corresponder exatamente à menção do artigo. O prompt deve aceitar top-k e exibir score; nunca afirmar que o vídeo "é o do artigo" se não for.
- **Exercícios sem vídeo**: se `video_url` estiver vazio, o card aparece sem player. O prompt instrui isso.
- **Questão em aberto**: gravar citações resolvidas como metadado por artigo (campo novo na `wiki_pages`) versus resolver on-the-fly a cada leitura. Para este prompt assumimos *on-the-fly* (mais simples, zero schema novo); a persistência ficaria para uma iteração posterior.

## Validação final (o que entrego nesta sessão)

Nesta etapa (plan mode), entrego:
1. O prompt completo, salvo em `artifacts/prompt-antigravity-redesign-artigo.md` (quando o usuário aprovar a execução).
2. O texto do prompt colado no chat.

Não executo código de implementação — quem implementa é o Antigravity, com o prompt pronto.