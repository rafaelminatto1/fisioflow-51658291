# PLAN: Redesign da Leitura de Artigo da Wiki — Layout "Player de Mídias"

> **Task Slug:** `wiki-article-redesign`  
> **Status:** PROPOSED & READY FOR REVIEW  
> **Target System:** FisioFlow Web (`src/components/wiki/` & `src/components/exercises/`)  
> **Design Rules:** Superfícies sólidas (sem glassmorphism), Paleta Clínica (Azul `#2563eb` / Teal `#005f73` / Slate), Sem Violeta/Roxo (Purple Ban), Hit targets ≥ 44px, WCAG AA.  
> **Restrições Estritas:** Zero novas rotas de backend, sem alteração de schema, proibido tocar em `ArticleDetailPage.tsx` ou tabelas fora de `wiki_pages`.

---

## 🎯 Sumário Executivo & Contexto

Ao estudar protocolos clínicos ou artigos científicos na Wiki do FisioFlow (`/wiki/<slug>`), os fisioterapeutas precisam frequentemente alternar entre a fundamentação teórica (evidência, critérios, fases de reabilitação) e os exercícios práticos associados disponíveis na clínica.

O objetivo deste redesign é transformar a experiência de leitura em um **"Player de Mídias Clínico"**:
1. **Coluna Central:** Mantém a largura ótima de leitura editorial (`max-w-[58ch]`, tipografia Inter, corpo de texto escalonado `prose`), com o resumo, introdução clínica, blocos interativos e comentários inline intocados.
2. **Sidebar Lateral Direita ("Exercícios citados"):** Renderiza uma lista de exercícios diretamente correlacionados aos termos clínicos do protocolo, utilizando uma variante compacta e responsiva do card canônico de exercícios (`ExerciseCard`).
3. **Reuso Limpo sem Regressão:** Extração do `ExerciseCard` de `src/components/exercises/ExerciseLibrary.tsx` para um componente compartilhado modular (`src/components/exercises/ExerciseCard.tsx`), garantindo 100% de paridade visual na biblioteca de exercícios.
4. **Sinal Honesto & Busca Semântica:** Uso exclusivo da busca semântica em produção (`/api/exercises/search/semantic`) via Cloudflare AI Search / pgvector, com extração determinística de termos clínicos e estado vazio honesto (sem vídeos ou exercícios alucinados).

---

## 🏗️ Arquitetura de Componentes & Fluxo de Dados

```mermaid
graph TD
    A[WikiPage: /wiki/:slug] --> B[WikiEditor / WikiPageViewer]
    B --> C[WikiPageViewerContent - Container Player de Mídias]
    
    subgraph "Layout de 2 Colunas (lg:grid)"
        C --> D[Coluna Central: max-w-58ch]
        C --> E[Sidebar Direita: w-80 / 340px sticky]
        
        D --> D1[Header & Metadados]
        D --> D2[PageAskAI]
        D --> D3[WikiPageViewerBlock List]
        D --> D4[Histórico de Versões]
        
        E --> E1[WikiArticleCitedExercises]
        E1 --> E2[useArticleCitedExercises Hook]
        E2 --> E3[Clinical Heuristic Term Extractor]
        E3 --> E4[exercisesApi.searchSemantic]
        E1 --> E5[ExerciseCard variant='compact']
    end

    E5 -.->|Clique / Visualizar| F[ExerciseViewModal]
```

---

## 📦 Componentes & Estrutura de Arquivos

### 1. [NOVO] Componente Canônico: `src/components/exercises/ExerciseCard.tsx`
- **Origem:** Extraído de `src/components/exercises/ExerciseLibrary.tsx` (linhas 107–364).
- **Interface e Contrato:**
```typescript
export interface ExerciseCardProps {
  exercise: Exercise;
  variant?: 'default' | 'compact';
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  selectionMode?: boolean;
  isAdded?: boolean;
  onAdd?: () => void;
  imagePriority?: boolean;
  className?: string;
}
```
- **Comportamento `variant="compact"`:**
  - Mantém aspect ratio `16:9` e imagem com `OptimizedImage`.
  - Badges de topo: Badge de "Vídeo" (azul) ou "Sem vídeo" (secundário). Botão de favorito miniaturizado ou opcional.
  - Hover / Touch: Overlay com botão "Visualizar" centralizado.
  - Conteúdo tipográfico enxuto: título em 1 linha com truncate, categoria e dificuldade em badges compactos (`size="sm"`), parâmetros de carga (séries/reps/tempo) em linha única.
  - Hit target de clique total no card acionando `onView()`.

### 2. [MODIFICAÇÃO] `src/components/exercises/ExerciseLibrary.tsx`
- Remove a declaração inline duplicada de `ExerciseCard` e passa a importar `ExerciseCard` de `./ExerciseCard`.
- **Garantia de Regressão Zero:** Nenhuma prop, estilo ou comportamento do grid de exercícios existente é modificado.

### 3. [NOVO] Hook de Extração e Busca Semântica: `src/hooks/wiki/useArticleCitedExercises.ts`
- **Entrada:** Objeto `page: WikiPage`.
- **Fase 1 (Extração de Termos Clínicos - Heurística Pura Client-side):**
  - Analisa título, tags, categoria e texto dos blocos de conteúdo.
  - Mapeia termos clínicos através de um vocabulário especializado em fisioterapia (ex.: termos de ação: *mobilização, fortalecimento, alongamento, isometria, propriocepção, descarga de peso, eletroterapia, controle motor*; articulações: *tornozelo, joelho, quadril, ombro, coluna, punho, cervical*).
  - Gera de 2 a 5 consultas clínicas de alta relevância (ex.: `["fortalecimento tornozelo", "descarga de peso fratura tornozelo", "propriocepção tornozelo"]`).
- **Fase 2 (Resolução Paralela no Backend Existente):**
  - Utiliza `useQueries` do `@tanstack/react-query` chamando `exercisesApi.searchSemantic(term, 2)`.
  - Agrega e deduplica os exercícios pelo `id`.
  - Filtra por threshold de similaridade clínica (`similarity >= 0.30`).
  - Retorna `{ exercises: Exercise[], isLoading: boolean, hasMatches: boolean }`.

### 4. [NOVO] Sidebar de Exercícios Citados: `src/components/wiki/WikiArticleCitedExercises.tsx`
- Renderiza o container lateral:
  - Cabeçalho: Ícone clínico (`Dumbbell`), título "Exercícios Citados", badge de contagem.
  - Estado de carregamento: Skeletons compactos de card (`ExerciseCardSkeleton`).
  - Estado vazio honesto: Mensagem acolhedora e precisa ("Nenhum exercício diretamente catalogado na biblioteca para os termos deste protocolo").
  - Lista de cards: Renderiza `ExerciseCard` com `variant="compact"`.
  - Modal de visualização: Conecta ao `ExerciseViewModal` já existente para reproduzir vídeos e demonstrar parâmetros em tela cheia ao clicar.

### 5. [MODIFICAÇÃO] `src/components/wiki/WikiPageViewerContent.tsx`
- Adapta o layout geral para um grid responsivo em telas largas:
  - Container externo ampliado: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8`.
  - Em `lg`: Grid com 2 colunas `lg:grid lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 items-start`.
  - Coluna da esquerda (conteúdo): Preserva o bloco editorial com `max-w-[58ch]`, todos os blocos, AskAI e histórico.
  - Coluna da direita: Renderiza `WikiArticleCitedExercises` com fixação sticky `lg:sticky lg:top-6`.
  - Em telas menores (`< lg`): A sidebar flui naturalmente para baixo do conteúdo editorial como uma seção dedicada com grid responsivo de mini-cards.

---

## 🎨 Diretrizes Visuais & Princípios de Design

1. **Superfícies Sólidas:**
   - Proibido qualquer uso de `backdrop-blur`, gradientes transparentes artificiais ou efeito vidro.
   - Cores e bordas: Fundo de cards `bg-card`, bordas sólidas `border-border` (`border-slate-200` / `border-slate-800`).
2. **Paleta Clínica:**
   - Destaque em Azul Clínico / Dark Teal (`#005f73` / `#2563eb`).
   - Badges de categoria e dificuldade alinhados ao tema existente.
   - Badge de "Vídeo" em azul escuro e "Sem vídeo" em tom neutro sólido.
3. **Ergonomia e Acessibilidade:**
   - Hit targets de botões e links com no mínimo `44px × 44px`.
   - Navegação por teclado completa (`Tab` e `Enter` acionam preview do exercício).
   - Textos em Português do Brasil sem estrangeirismos indevidos.

---

## 📋 Plano de Tarefas Detalhado (Breakdown)

| ID | Tarefa | Arquivo(s) | Dependência | Status |
|:---|:---|:---|:---|:---|
| **T001** | Extrair `ExerciseCard` para componente modular compartilhado com variantes `default` e `compact` | `src/components/exercises/ExerciseCard.tsx` | Nenhuma | Pronto p/ Execução |
| **T002** | Refatorar `ExerciseLibrary.tsx` para consumir o novo `ExerciseCard` garantindo zero regressão | `src/components/exercises/ExerciseLibrary.tsx` | T001 | Pronto p/ Execução |
| **T003** | Desenvolver utilitário de extração heurística de termos clínicos fisioterapêuticos | `src/lib/wiki/clinicalTermExtractor.ts` | Nenhuma | Pronto p/ Execução |
| **T004** | Criar hook `useArticleCitedExercises` com busca semântica paralela via `useQueries` | `src/hooks/wiki/useArticleCitedExercises.ts` | T003 | Pronto p/ Execução |
| **T005** | Criar componente de sidebar `WikiArticleCitedExercises` com integração a `ExerciseViewModal` | `src/components/wiki/WikiArticleCitedExercises.tsx` | T001, T004 | Pronto p/ Execução |
| **T006** | Redesenhar `WikiPageViewerContent.tsx` para o layout "Player de Mídias" responsivo | `src/components/wiki/WikiPageViewerContent.tsx` | T005 | Pronto p/ Execução |
| **T007** | Validação automatizada: testes unitários de renderização de variantes e compatibilidade de tipos | `src/components/exercises/__tests__/ExerciseCard.test.tsx` | T001, T002 | Pronto p/ Execução |

---

## 🧪 Critérios de Aceite & Verificação

1. **Biblioteca de Exercícios Intacta:** A página `/exercises` deve renderizar exatamente com o mesmo comportamento, filtros, cards e modais sem qualquer anomalia.
2. **Layout na Wiki:** Ao acessar qualquer protocolo `/wiki/:slug`:
   - A coluna de leitura permanece confortável com `max-w-[58ch]`.
   - Em desktop (>= 1024px), a sidebar aparece à direita com posição sticky.
   - Em mobile/tablet (< 1024px), a seção de exercícios posiciona-se após os blocos de leitura.
3. **Fidelidade dos Dados:**
   - Badges "Vídeo" e "Sem vídeo" refletem estritamente a presença de `video_url`.
   - Nenhum exercício ou número inventado. Se não houver termos correspondentes com similaridade suficiente, exibe-se estado vazio honesto.
4. **Interatividade:** Clicar no card na sidebar abre o `ExerciseViewModal` permitindo assistir ao vídeo e conferir a prescrição sem sair da página do artigo.
5. **Zero Modificações no Backend:** Nenhuma rota nova ou migração de banco foi gerada; `ArticleDetailPage.tsx` permanece intocado.
