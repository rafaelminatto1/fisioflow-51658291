# Board Header Simplification -- Design Spec

**Date**: 2026-08-20
**Status**: Approved (Spec Review Passed)
**Author**: AI Assistant (brainstorming + user approval)

---

## 1. Problem Statement

O header atual do board ocupa **~350-400px** de altura vertical antes do conteúdo do Kanban, forçando o usuário a rolar excessivamente. O usuário pediu explicitamente: *tem que ser igual ao trello*.

### Breakdown Atual

| Componente | Linhas | Altura Estimada | Elementos |
|------------|--------|-----------------|-----------|
| BoardHeader.tsx | 270 | ~270px | Accent bar, nav row, título+descrição, 4 stat cards, 4 view tabs |
| BoardDetail.tsx (203-226) | 24 | ~60px | Dropdown Board atual + botão Novo board |
| **Total** | -- | **~330-400px** | -- |

**Referência Trello**: ~60px total (single compact bar).

---

## 2. Solution Overview

**Abordagem Escolhida**: **Minimal Trello-Style (Abordagem 1)**

Reduzir header para **~60-80px** em uma única barra compacta, movendo estatísticas e seletores para o sidebar existente.

### Decisões Principais

| Elemento | Decisão | Justificativa |
|----------|---------|---------------|
| **Altura target** | ~60-80px | Igual ao Trello |
| **Accent bar (cor)** | **Manter** (2px) | Identidade visual do board |
| **Nome + ícone do board** | **Manter**, clicável p/ renomear | Essencial |
| **Estrela (favorito)** | **Manter**, topo-direita | Acesso rápido |
| **Menu dropdown (...)** | **Expandir** com: Renomear, Favoritar, Novo board, **Meus boards**, Arquivar | Centraliza ações de board |
| **Estatísticas (4 cards)** | **REMOVER** do header ? **Sidebar apenas** | Já existe em BoardWorkspaceSidebar |
| **Descrição do board** | **REMOVER** (tooltip opcional no ícone i) | Reduz ruído visual |
| **Badges Boards / Atualizado** | **REMOVER** | Desnecessário |
| **View tabs (4 tabs)** | **Substituir** por 4 ícones compactos na barra | Economia de espaço |
| **Seletor Board atual** | **REMOVER** do header ? **Menu dropdown (...)** | Estilo Trello Boards menu |

---

## 3. Detailed Design

### 3.1 Novo Layout BoardHeader.tsx (~60px)

`
+-----------------------------------------------------------------------------------+
| ¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦¦ |  <- Accent bar (2px height, gradient/image)
+-----------------------------------------------------------------------------------+
| ?                                    [Ícone] Nome do Board              ?  ?     |  <- Single flex row, ~56px, max-w-[1600px]
|      (Back)                            (click->rename)                   (star) (menu)    |
+-----------------------------------------------------------------------------------+
`

**Dropdown Menu (...) — Conteúdo:**
`
+-------------------------+
| ?  Renomear board       |
| ?  Favoritar            |
| ----------------------- |
| +  Novo board           |
| ?  Meus boards  ?       |  <- Submenu com lista de boards clicáveis (teclado navegável: setas Enter/Esc)
| ----------------------- |
| ??  Arquivar board      |
| ?  Configurações        |  <- Futuro
+-------------------------+
`

**View Switcher**: 4 ícones compactos (24x24) integrados à direita do nome do board, antes da estrela:
- Layout (Kanban)
- List (Lista)
- Calendar (Calendário)
- BarChart3 (Gantt)

Estilo: Button variant=ghost size=icon com estado ativo destacado.

---

### 3.2 Mudanças em BoardDetail.tsx

**Remover linhas 203-226** (barra redundante Board atual + Novo board):

`	sx
// REMOVER ESTE BLOCO COMPLETO:
<div className=mx-auto flex max-w-[1600px] items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6 lg:px-8>
  <span className=text-sm font-medium text-muted-foreground>Board atual</span>
  <Select value={board.id} onValueChange={(id) => navigate(/boards/)}>
    <SelectTrigger className=h-9 w-full max-w-xs rounded-xl bg-card>
      <SelectValue aria-label={board.name}>{board.icon} {board.name}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      {boards.map((option) => (
        <SelectItem key={option.id} value={option.id}>
          {option.icon} {option.name}{option.is_starred ?  ? : }
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
  <Button variant=outline size=sm className=ml-auto h-9 rounded-xl onClick={() => setCreateBoardOpen(true)}>
    <Plus className=mr-2 h-4 w-4 />
    Novo board
  </Button>
</div>
`

**Resultado**: Header flui direto para o conteúdo Kanban.

---

### 3.3 BoardWorkspaceSidebar.tsx — Garantir View Switcher

O sidebar já recebe currentView e onViewChange (linhas 176-186 do BoardDetail.tsx). **Verificado**: o sidebar atualmente NÃO renderiza seletor de visualização — precisa ser adicionado (~20 linhas):

`	sx
// No topo do sidebar content (após SheetHeader):
<div className=mb-6>
  <label className=text-xs uppercase tracking-wide text-muted-foreground mb-2 block>
    Visualização
  </label>
  <div className=flex gap-1>
    {(['kanban', 'list', 'calendar', 'gantt'] as BoardView[]).map((v) => (
      <Button
        key={v}
        variant={currentView === v ? default : outline}
        size=sm
        className=flex-1 gap-1
        onClick={() => onViewChange(v)}
      >
        {ViewIcon[v]} <span className=hidden sm:inline>{ViewLabel[v]}</span>
      </Button>
    ))}
  </div>
</div>
`

**Nota**: Sidebar já abre por padrão no mobile (comportamento existente via BoardWorkspaceSidebar + Sheet).

---

### 3.4 Responsividade

| Breakpoint | Comportamento |
|------------|---------------|
| **Desktop (=1024px)** | Layout completo: back, nome, 4 view icons, star, menu |
| **Tablet (768-1023px)** | Ocultar labels dos view icons (apenas ícones) |
| **Mobile (<768px)** | Ocultar view icons da barra -> acessíveis via sidebar/menu; back + nome + star + menu |

---

## 4. Component Changes Summary

| Arquivo | Mudança | Linhas Afetadas |
|---------|---------|-----------------|
| src/components/boards/BoardHeader.tsx | **Rewrite completo** do layout para single-row compacto; adicionar view icons; expandir dropdown | ~270 -> ~150 linhas |
| src/pages/BoardDetail.tsx | **Remover** linhas 203-226 (board selector bar) + passar oards prop | -24 linhas |
| src/components/boards/BoardWorkspaceSidebar.tsx | **Adicionar** view switcher no topo (~20 linhas) | +20 linhas |
| src/types/boards.ts | **Confirmado**: BoardView já exportado corretamente | 0 linhas |

---

## 5. Acceptance Criteria

- [ ] Header total height = 80px (incluindo accent bar)
- [ ] Board name + icon clicável -> renomear inline
- [ ] Star toggle funcional
- [ ] Dropdown (...) com: Renomear, Favoritar, Novo board, **Meus boards** (submenu teclado navegável: setas, Enter, Esc), Arquivar
- [ ] 4 view icons na barra (desktop) / sidebar (mobile) — alternam view corretamente
- [ ] Stats (tarefas, colunas, concluídas, risco) **não aparecem no header** — apenas no sidebar
- [ ] Descrição do board **não aparece no header**
- [ ] Badges Boards / Atualizado **removidos**
- [ ] Board selector removido do header — troca via dropdown Meus boards
- [ ] Mobile: view icons ocultos na barra, acessíveis no sidebar
- [ ] Nenhuma regressão em funcionalidades existentes (renomear, favoritar, arquivar, trocar view/board)

---

## 6. Technical Notes

### State Management
- isRenaming + enameValue -> mantidos em BoardHeader
- currentView + onViewChange -> passados de BoardDetail (já existe)
- oards list -> já buscada em BoardDetail (linha 67), passar para BoardHeader via prop **required**

### Props Novas em BoardHeader
`	sx
interface BoardHeaderProps {
  // ...existing
  boards: Board[];            // REQUIRED: para dropdown Meus boards
  onViewChange: (view: BoardView) => void;  // JÁ EXISTE
  currentView: BoardView;     // JÁ EXISTE
}
`

### CSS Classes Principais
- Container: mx-auto max-w-[1600px] px-4 py-3 sm:px-6 lg:px-8
- Row: lex items-center justify-between gap-4
- View icons: lex items-center gap-1 (desktop) / hidden sm:flex
- Dropdown: DropdownMenuContent com submenu para boards

---

## 7. Migration Path

1. **Branch feature**: eature/board-header-simplification
2. **Editar** BoardHeader.tsx (maior mudança)
3. **Editar** BoardDetail.tsx (remover bloco + passar oards prop required)
4. **Editar** BoardWorkspaceSidebar.tsx (adicionar view switcher ~20 linhas)
5. **Testar**: Desktop, tablet, mobile; todos os fluxos (renomear, favoritar, arquivar, trocar view/board)
6. **PR** -> Review -> Merge

---

## 8. Risks & Mitigations

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Dropdown Meus boards não carrega boards | Baixa | Médio | Usar oards já buscado em BoardDetail (useBoards) |
| View icons não sincronizam com sidebar | Baixa | Baixo | Single source of truth: currentView em BoardDetail |
| Mobile UX ruim (view switcher escondido) | Média | Baixo | Sidebar já abre por padrão no mobile (comportamento existente) |
| Regressão no rename inline | Baixa | Alto | Manter lógica existente isRenaming/handleRenameSubmit |

---

## 9. Out of Scope

- Redesign do sidebar completo
- Novas visualizações (além das 4 existentes)
- Persistência de preferência de view por usuário
- Animações/transições elaboradas (manter padrão shadcn)

---

**Aprovado pelo usuário**: ? Sim (2026-08-20)
**Spec Review**: ? Approved (2026-08-20)
