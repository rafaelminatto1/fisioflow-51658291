# Prompt — Redesign da página de artigo científico (Wiki FisioFlow)

> Cole este prompt inteiro no Antigravity IDE. Ele é auto-suficiente: carrega os caminhos, contratos e regras reais do código. Não remova as seções "Escopo proibido" nem "Fluxo de dados".

---

Você é um designer/frontend sênior trabalhando no monorepo **FisioFlow** (React 19.2 + Vite + Tailwind v4 + shadcn/Radix no front, Cloudflare Workers/Hono + Neon Postgres no back). Vou pedir uma refatoração de UI com regras estritas de escopo e de reuso — não invente novas APIs nem backend.

## Objetivo

Redesenhar a página de leitura de **artigo científico** da Wiki (`/wiki/<slug>`) no layout "Player de mídias":

- **Coluna central**: o resumo do artigo (referência, abstract original, tradução PT-BR, aplicação clínica), em largura de leitura confortável (a página já usa `max-w-[58ch]`, mantenha).
- **Sidebar à direita** ("Exercícios citados"): lista os exercícios mencionados no artigo, cada um como um card **visualmente idêntico ao card da página de exercícios** (`ExerciseCard` em `src/components/exercises/ExerciseLibrary.tsx`), apenas em **proporção menor/compacta** (sidebar estreita). Em telas estreitas a sidebar cai para baixo da leitura.

**Importante — reuso do card, não redesign:** os cards da sidebar devem ser a MESMA identidade visual que já aparece na página "Exercícios" (thumbnail 16:9 com overlay "Visualizar", badge de vídeo "Vídeo/Sem vídeo", nome, categoria, dificuldade, sets/reps/duração). O que muda é só a proporção/densidade para caber numa sidebar. Quando o vídeo existir, o card tem badge "Vídeo"; quando não, "Sem vídeo". **Nunca** fabricar vídeo, exercício ou número.

**Atualize os DOIS pontos** para manter coerência:
1. O card compacto novo da sidebar (proporção vertical, ≈2 colunas de mini-card ou lista densa conforme cabe).
2. Se necessário para reuso limpo, extraia um componente compartilhado do `ExerciseCard` para que a página de exercícios e a sidebar usem a mesma base — sem quebrar a página de exercícios existente.

## Arquivos — leia antes de editar

1. `src/components/wiki/WikiPageViewerContent.tsx` — **alvo principal**. É o componente que monta a leitura do artigo (header, meta, `PageAskAI`, blocos de conteúdo, histórico). É aqui que a sidebar entra.
2. `src/components/exercises/ExerciseLibrary.tsx` — componente `ExerciseCard` (linha ~107), a **referência visual exata** dos cards a reutilizar na sidebar (thumbnail, overlay "Visualizar", badges "Vídeo/Sem vídeo", categoria, dificuldade, sets/reps/duração). É dele que se extrai/adapta o card compacto.
3. `src/components/wiki/WikiEditor.tsx` — função `WikiPageViewer` (linha ~1270) e `buildBlocksFromPage` (origem dos `blocks`). Entenda como `WikiPageViewerContent` recebe props.
4. `src/components/wiki/WikiPageViewerBlock.tsx` / `WikiBlockRenderer` — como cada bloco renderiza (para não quebrar comentário inline por bloco).
5. `src/hooks/useWorkersExercises.ts` — hooks de exercícios, incluindo `useWorkerSemanticSearch(q, limit)` (linha ~70).
6. `src/api/v2/exercises.ts` — `exercisesApi.searchSemantic(q, limit)` (linha ~36).
7. `src/hooks/useExercises.ts` — tipo `Exercise` (campos `video_url`, `image_url`, `thumbnail_url`, `description`, `instructions`, `name`).
8. `src/lib/imageUtils.ts` — resolução de thumbnail (`getBestImageUrl`, `getImageUrlCandidates`, `getYouTubeThumbnailUrl`).
9. `src/components/ui/OptimizedImage.tsx` — componente de imagem usado pelo card (para manter o mesmo fallback).

## Escopo proibido (não editar, não "consertar", não refatorar)

- `src/features/wiki/pages/ArticleDetailPage.tsx` — é a tela `/wiki/articles/:id`, **outra feature** (tabela `articles`, não `wiki_pages`). Não toque.
- Qualquer mudança de schema/backend ou nova rota de API.
- A tabela `articles`, `papers`, ou a lista `/wiki/articles`.

O alvo é **somente** a leitura de página científica `/wiki/<slug>` (tabela `wiki_pages`).

## Fluxo de dados (reuse o que existe — NÃO crie backend)

O backend JÁ tem busca semântica de exercícios em produção. Use-a:

- Endpoint: `GET /api/exercises/search/semantic?q=<texto>&limit=<n>`
  - Implementado em `apps/api/src/routes/exercises.ts` (`app.get("/search/semantic", ...)`).
  - Backend por trás: binding `AI_SEARCH_EXERCISES` (instância Cloudflare AI Search `fisioflow-rag-exercises`), com fallback pgvector. **Nada disso precisa ser criado**.
- Frontend hook pronto: `useWorkerSemanticSearch(q, limit)` (em `src/hooks/useWorkersExercises.ts`).
- Shape: `exercisesApi.searchSemantic` retorna `{ data: Exercise[] }` com `video_url`, `thumbnail_url`, etc.

### Como extrair as "citações de exercício" do artigo (duas etapas)

1. **Gerar as consultas** — derive do artigo (título + abstract + conteúdo) uma lista curta de termos de busca de exercício/região. Use Workers AI (modelos já centralizados em `apps/api/src/lib/workersAi.ts`) OU heurística de palavras-chave. Exemplo: do artigo de fratura de tornozelo → `"sustentação de peso após fratura de tornozelo"`, `"mobilização de tornozelo"`, `"exercício resistido de tornozelo"`. Limite a ~5 consultas. **Nunca invente resultado** — se não conseguir derivar, devolva lista vazia.
2. **Resolver na biblioteca** — para cada consulta, chame `useWorkerSemanticSearch(q)`, pegue o top match, e mostre exercício + `video_url`/thumbnail quando houver.

### Sinal honesto

- Sem match (lista vazia ou score abaixo de um limiar que você defina, ex. < 0.2) → "sem exercício correspondente na biblioteca" OU omita a linha. Nunca afirme que um exercício "é o do artigo" a menos que a correspondência seja confiável.
- Exercício com `video_url` vazio → o card mostra badge "Sem vídeo" (exatamente como a página de exercícios faz). Nada de inventar vídeo.
- O card da sidebar reutiliza a identidade do `ExerciseCard`; se você extrair um componente compartilhado, a página de exercícios continua renderizando idêntico ao atual (sem regressão de layout).

## Regras visuais (seguir à risca)

- UI em **Português do Brasil**.
- Superfícies **sólidas** — sem glassmorphism, sem `backdrop-blur`, sem gradientes gratuitos.
- Use **tokens do tema** (variáveis CSS / classes do Tailwind do projeto), não cores hex fixas.
- A página é superfície de **leitura/evidência** (Decide/Learn): o resumo domina; a sidebar é suporte. Não transforme em dashboard nem em landing.
- Hit targets ≥ 44px; foco e hover reais.
- Responsivo: em `lg` sidebar à direita; abaixo disso, empilha.
- Respeite `prefers-reduced-motion` se adicionar animação.

## Definição de pronto (ao final você deve ter)

1. A página `/wiki/<slug>` renderiza o resumo na coluna central (inalterado quanto ao conteúdo) **e** a sidebar "Exercícios citados".
2. A sidebar lista exercícios reais da biblioteca, cada um com um card **visualmente idêntico ao card da página de exercícios**, só que em proporção compacta.
3. Card com `video_url` mostra "Vídeo"; sem, "Sem vídeo". Nenhum vídeo, exercício ou número é fabricado. Sem match → estado vazio honesto.
4. A página de exercícios (`ExerciseLibrary`) continua funcionando **sem regressão** — idêntica ao atual se você extraiu um componente compartilhado.
5. Nenhum erro no console; nenhum aviso de tipo novo.
6. `ArticleDetailPage.tsx` e o backend **não foram tocados**.

## Formato da sua resposta

- Lista de arquivos criados/editados (caminhos exatos).
- Diffs/trechos-chave de código.
- Um parágrafo curto do que mudou e como testar (rota de exemplo).
- Não explique o passo a passo do seu processo.