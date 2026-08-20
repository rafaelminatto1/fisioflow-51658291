# Implementation Plan: Board Header Simplification

**Spec**: 2026-08-20-board-header-simplification-design.md
**Date**: 2026-08-20
**Branch**: feature/board-header-simplification

---

## Overview

Reduzir header do board de ~350-400px para ~60-80px (estilo Trello) atraves de:
1. **BoardHeader.tsx**: Rewrite completo -> single-row compacta
2. **BoardDetail.tsx**: Remover barra redundante (linhas 203-226) + passar boards prop
3. **BoardWorkspaceSidebar.tsx**: Adicionar view switcher no topo (~20 linhas)

---

## Tasks

### T001: Setup Branch & Verification
- [ ] Criar branch feature/board-header-simplification from main
- [ ] Verificar exports em src/types/boards.ts (BoardView, Board)
- [ ] Confirmar estrutura atual do BoardWorkspaceSidebar (linhas 176-186 recebem currentView/onViewChange)

### T002: BoardHeader.tsx - Rewrite Completo (~270 -> ~150 linhas)

**Subtasks:**
- [ ] Remover imports nao utilizados: Tabs, TabsList, TabsTrigger, Badge, formatDistanceToNow, ptBR, Clock3, BarChart3, Layout, List, Calendar, Pencil, Archive, Menu, RefreshCw
- [ ] Manter imports essenciais: ArrowLeft, Star, MoreHorizontal, Button, Input, DropdownMenu*, cn, Board, BoardView
- [ ] Adicionar imports para view icons: Layout, List, Calendar, BarChart3 (from lucide-react)
- [ ] Atualizar interface BoardHeaderProps:
  interface BoardHeaderProps {
    board: Board;
    currentView: BoardView;
    onViewChange: (view: BoardView) => void;
    onRename: (name: string) => void;
    onStar: () => void;
    onArchive: () => void;
    onRefresh?: () => void;
    onOpenSidebar?: () => void;
    boards: Board[];           // NOVO - required
    // REMOVER: stats?
  }
- [ ] Remover estado stats do componente (nao usado no novo layout)
- [ ] Simplificar accentStyle - manter apenas a barra de 2px
- [ ] **Novo Layout JSX** (single flex row):
  <div className=relative overflow-hidden border-b border-border bg-background>
    {/* Accent bar - 2px */}
    <div className=h-[2px] w-full style={accentStyle} />
    
    {/* Main row */}
    <div className=mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8>
      {/* Left: Back + Board name/rename */}
      <div className=flex items-center gap-3 min-w-0 flex-1>
        <Button variant=ghost size=icon className=text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 onClick={() => navigate(/boards)}>
          <ArrowLeft className=h-5 w-5 />
        </Button>
        
        {isRenaming ? (
          <form onSubmit={handleRenameSubmit} className=flex-1 min-w-0>
            <Input
              className=h-10 text-lg font-semibold bg-transparent border-none focus:ring-0
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={(e) => { if (e.key === Escape) { setRenameValue(board.name); setIsRenaming(false); } }}
              autoFocus
            />
          </form>
        ) : (
          <div className=flex items-center gap-3 min-w-0 flex-1 cursor-pointer onClick={() => setIsRenaming(true)} title=Clique para renomear>
            {board.icon && (
              <span className=flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-xl shrink-0>
                {board.icon}
              </span>
            )}
            <h1 className=text-lg font-semibold tracking-tight text-foreground truncate>{board.name}</h1>
          </div>
        )}
      </div>
      
      {/* Center: View Switcher (desktop only) */}
      <div className=hidden sm:flex items-center gap-1>
        {VIEW_OPTIONS.map(({ value, icon: Icon, label }) => (
          <Button
            key={value}
            variant={currentView === value ? default : ghost}
            size=icon
            className=h-9 w-9 rounded-lg
            onClick={() => onViewChange(value)}
            title={label}
          >
            <Icon className=h-4 w-4 />
          </Button>
        ))}
      </div>
      
      {/* Right: Star + Menu */}
      <div className=flex items-center gap-1 shrink-0>
        <Button
          variant=ghost
          size=icon
          className={cn(text-muted-foreground hover:bg-muted hover:text-foreground, board.is_starred && text-yellow-500)}
          onClick={onStar}
        >
          <Star className={cn(h-5 w-5, board.is_starred && fill-yellow-400)} />
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant=ghost size=icon className=text-muted-foreground hover:bg-muted hover:text-foreground>
              <MoreHorizontal className=h-5 w-5 />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align=end className=w-56>
            <DropdownMenuItem onClick={() => setIsRenaming(true)} className=flex items-center gap-2>
              <Pencil className=h-4 w-4 />
              Renomear board
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onStar} className=flex items-center gap-2>
              <Star className={cn(h-4 w-4, board.is_starred && fill-yellow-400)} />
              {board.is_starred ? Desfavoritar : Favoritar}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setCreateBoardOpen(true)} className=flex items-center gap-2>
              <Plus className=h-4 w-4 />
              Novo board
            </DropdownMenuItem>
            <DropdownMenuItem className=flex items-center gap-2>
              <LayoutDashboard className=h-4 w-4 />
              Meus boards
              <ChevronRight className=h-4 w-4 ml-auto />
            </DropdownMenuItem>
            {/* Submenu para Meus boards - implementar com DropdownMenuSub ou nested */}
            <DropdownMenuSeparator />
            <DropdownMenuItem className=text-destructive flex items-center gap-2 onClick={onArchive}>
              <Archive className=h-4 w-4 />
              Arquivar board
            </DropdownMenuItem>
            <DropdownMenuItem className=flex items-center gap-2>
              <Settings className=h-4 w-4 />
              Configuracoes
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  </div>
- [ ] Adicionar constante VIEW_OPTIONS:
  const VIEW_OPTIONS = [
    { value: kanban as BoardView, icon: Layout, label: Kanban },
    { value: list as BoardView, icon: List, label: Lista },
    {value: calendar as BoardView, icon: Calendar, label: Calendario },
    { value: gantt as BoardView, icon: BarChart3, label: Gantt },
  ] as const;
- [ ] Adicionar imports novos: Plus, LayoutDashboard, ChevronRight, Settings (lucide-react)
- [ ] Implementar submenu Meus boards - usar DropdownMenuSub/DropdownMenuSubTrigger/DropdownMenuSubContent com lista de boards

### T003: BoardDetail.tsx - Remover Barra Redundante + Passar Props

**Subtasks:**
- [ ] Remover linhas 203-226 (bloco completo do seletor Board atual + Novo board)
- [ ] Adicionar boards prop no BoardHeader (linha 191-201):
  <BoardHeader
    board={board}
    currentView={view}
    onViewChange={setView}
    onRename={handleRename}
    onStar={handleStar}
    onArchive={() => setArchiveConfirmOpen(true)}
    onRefresh={handleRefreshAll}
    onOpenSidebar={() => setSidebarOpen(true)}
    boards={boards}  // NOVO
    // REMOVER: stats={boardStats}
  />
- [ ] Remover boardStats useMemo (linhas 88-100) - nao mais necessario
- [ ] Verificar se useBoards hook retorna array tipado corretamente

### T004: BoardWorkspaceSidebar.tsx - Adicionar View Switcher

**Subtasks:**
- [ ] Abrir arquivo e localizar onde renderizar o conteudo principal (apos SheetHeader)
- [ ] Adicionar no topo do conteudo (apos linha ~60 aproximadamente):
  import { Layout, List, Calendar, BarChart3 } from lucide-react;
  import { Button } from @/components/ui/button;
  import type { BoardView } from @/components/boards/BoardHeader;
  
  const VIEW_OPTIONS = [
    { value: kanban as BoardView, icon: Layout, label: Kanban },
    { value: list as BoardView, icon: List, label: Lista },
    { value: calendar as BoardView, icon: Calendar, label: Calendario },
    { value: gantt as BoardView, icon: BarChart3, label: Gantt },
  ] as const;
- [ ] No JSX do sidebar content, adicionar antes da lista de metricas/outros:
  <div className=mb-6>
    <label className=text-xs uppercase tracking-wide text-muted-foreground mb-2 block>
      Visualizacao
    </label>
    <div className=flex gap-1>
      {VIEW_OPTIONS.map(({ value, icon: Icon, label }) => (
        <Button
          key={value}
          variant={currentView === value ? default : outline}
          size=sm
          className=flex-1 gap-1
          onClick={() => onViewChange(value)}
        >
          <Icon className=h-4 w-4 />
          <span className=hidden sm:inline>{label}</span>
        </Button>
      ))}
    </div>
  </div>

### T005: Testes & Verificacao

**Subtasks:**
- [ ] **Desktop (>=1024px)**: Header ~60px, 4 view icons visiveis, dropdown funcional, rename inline, star toggle
- [ ] **Tablet (768-1023px)**: View icons sem labels, layout responsivo
- [ ] **Mobile (<768px)**: View icons ocultos no header, acessiveis no sidebar, sidebar abre por padrao
- [ ] **Fluxos criticos**:
  - [ ] Renomear board (click no nome -> input -> enter/blur salva)
  - [ ] Favoritar/Desfavoritar (estrela + dropdown)
  - [ ] Arquivar board (dropdown -> confirm dialog)
  - [ ] Trocar view (icons header desktop / sidebar mobile)
  - [ ] Trocar board (dropdown Meus boards -> click -> navega)
  - [ ] Criar novo board (dropdown Novo board -> modal)
  - [ ] Refresh board (icone refresh se houver)
  - [ ] Abrir sidebar (mobile: botao menu hamburger)
- [ ] **Acessibilidade**: Keyboard navigation no dropdown/submenu, focus states, ARIA labels
- [ ] **TypeScript**: Zero erros, props tipadas corretamente

### T006: Cleanup & Polish
- [ ] Remover imports nao utilizados nos 3 arquivos
- [ ] Verificar lint: npm run lint (ou equivalent)
- [ ] Verificar typecheck: npm run typecheck
- [ ] Revisar diff final vs spec

---

## Dependencies

| Task | Depends On |
|------|------------|
| T002 | T001 |
| T003 | T001, T002 (precisa da nova interface) |
| T004 | T001 (precisa de BoardView type) |
| T005 | T002, T003, T004 |
| T006 | T005 |

---

## Estimated Effort

| Task | Estimativa |
|------|------------|
| T001 | 15 min |
| T002 | 90 min (maior mudança) |
| T003 | 20 min |
| T004 | 30 min |
| T005 | 45 min |
| T006 | 15 min |
| **Total** | **~3.5 horas** |

---

## Risk Mitigation

| Risco | Mitigacao no Plano |
|-------|-------------------|
| Submenu Meus boards complexo | Implementar por ultimo no T002; fallback: link para /boards |
| View icons nao sincronizam | Single source of truth: currentView state em BoardDetail |
| Mobile sidebar nao abre | Verificar comportamento existente em BoardWorkspaceSidebar + Sheet |
| Regressao rename | Manter logica isRenaming/handleRenameSubmit identica |

---

## Acceptance Checklist (Final)

- [ ] Header height <= 80px (medir no DevTools)
- [ ] Todas as funcionalidades existentes preservadas
- [ ] Zero TypeScript errors
- [ ] Zero lint warnings
- [ ] Mobile/Tablet/Desktop testados
- [ ] Spec criteria 100% atendidos

---

**Pronto para implementacao**
