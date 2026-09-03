import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Star,
  MoreHorizontal,
  Layout,
  List,
  Calendar,
  Pencil,
  Archive,
  Menu,
  Plus,
  RefreshCw,
  Tag,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Board } from "@/types/boards";

export type BoardView = "kanban" | "list" | "calendar" | "gantt";

/**
 * Quantas abas de board aparecem antes de o resto ir para o menu "mais".
 *
 * O design mostra todas as abas na linha, o que funciona com 3 ou 4 boards e
 * vira uma fila ilegível com 15. O overflow preserva a aparência no caso comum
 * sem quebrar no extremo.
 */
const MAX_ABAS_VISIVEIS = 4;

const VIEWS: Array<{ value: BoardView; label: string; icon: typeof Layout }> = [
  { value: "kanban", label: "Board", icon: Layout },
  { value: "list", label: "Lista", icon: List },
  { value: "calendar", label: "Calendário", icon: Calendar },
  { value: "gantt", label: "Cronograma", icon: BarChart3 },
];

interface BoardHeaderProps {
  board: Board;
  /** Todos os boards da organização, para as abas de troca. */
  boards?: Board[];
  onSelectBoard?: (boardId: string) => void;
  onCreateBoard?: () => void;
  currentView: BoardView;
  onViewChange: (view: BoardView) => void;
  onRename: (name: string) => void;
  onStar: () => void;
  onArchive: () => void;
  onRefresh?: () => void;
  onOpenSidebar?: () => void;
  onManageLabels?: () => void;
  onManageAutomations?: () => void;
  onOpenArchived?: () => void;
  labelCount?: number;
  stats?: {
    taskCount: number;
    columnCount: number;
    completedCount: number;
    overdueCount: number;
  };
}

export function BoardHeader({
  board,
  boards = [],
  onSelectBoard,
  onCreateBoard,
  currentView,
  onViewChange,
  onRename,
  onStar,
  onArchive,
  onRefresh,
  onOpenSidebar,
  onManageLabels,
  onManageAutomations,
  onOpenArchived,
  labelCount = 0,
  stats,
}: BoardHeaderProps) {
  const navigate = useNavigate();
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(board.name);

  const accentStyle = {
    background: board.background_image
      ? `linear-gradient(90deg, ${board.background_color ?? "#2563eb"}, transparent), url(${board.background_image}) center/cover`
      : (board.background_color ?? "#2563eb"),
  };

  const handleRenameSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== board.name) onRename(trimmed);
    else setRenameValue(board.name);
    setIsRenaming(false);
  };

  // O board aberto sempre aparece na linha, mesmo estando além do corte — do
  // contrário a aba ativa sumiria justamente quando há muitos boards.
  const outros = boards.filter((b) => b.id !== board.id);
  const visiveis = [board, ...outros.slice(0, MAX_ABAS_VISIVEIS - 1)];
  const noMenu = outros.slice(MAX_ABAS_VISIVEIS - 1);

  /**
   * Resumo em uma linha, no lugar dos quatro cartões de estatística que
   * ocupavam meia tela. O Kanban é o conteúdo; o cabeçalho é contexto.
   */
  const resumo = stats
    ? [
        `${stats.taskCount} ${stats.taskCount === 1 ? "cartão" : "cartões"}`,
        stats.overdueCount > 0 ? `${stats.overdueCount} atrasados` : null,
        `atualizado ${formatDistanceToNow(new Date(board.updated_at), {
          addSuffix: true,
          locale: ptBR,
        })}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <div className="relative border-b border-border bg-background">
      <div className="h-1 w-full" style={accentStyle} />

      <div className="mx-auto max-w-[1600px] px-4 pt-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => navigate("/boards")}
            title="Voltar"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="min-w-0 max-w-md flex-1">
              <Input
                className="h-9 text-base font-bold"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={handleRenameSubmit}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setRenameValue(board.name);
                    setIsRenaming(false);
                  }
                }}
                autoFocus
              />
            </form>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              <h1
                className="flex cursor-pointer items-center gap-2 truncate text-lg font-extrabold tracking-tight"
                onClick={() => setIsRenaming(true)}
                title="Clique para renomear"
              >
                {board.icon && <span className="text-xl leading-none">{board.icon}</span>}
                <span className="truncate">{board.name}</span>
              </h1>
              {resumo && (
                <span className="hidden truncate text-xs font-semibold text-muted-foreground md:inline">
                  {resumo}
                </span>
              )}
            </div>
          )}

          <div className="ml-auto flex items-center gap-1.5">
            <Tabs value={currentView} onValueChange={(v) => onViewChange(v as BoardView)}>
              <TabsList className="h-9 rounded-xl bg-muted/60 p-1">
                {VIEWS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="gap-1.5 rounded-lg px-3 py-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {onOpenSidebar && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 lg:hidden"
                onClick={onOpenSidebar}
                title="Resumo do board"
              >
                <Menu className="h-4 w-4" />
              </Button>
            )}
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={onRefresh}
                title="Atualizar board"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground",
                board.is_starred && "text-yellow-500",
              )}
              onClick={onStar}
              title={board.is_starred ? "Remover dos favoritos" : "Favoritar"}
            >
              <Star className={cn("h-4 w-4", board.is_starred && "fill-yellow-400")} />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIsRenaming(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Renomear board
                </DropdownMenuItem>
                {onManageLabels && (
                  <DropdownMenuItem onClick={onManageLabels}>
                    <Tag className="mr-2 h-4 w-4" />
                    Gerenciar etiquetas
                    {labelCount > 0 && (
                      <Badge variant="secondary" className="ml-auto text-xs">
                        {labelCount}
                      </Badge>
                    )}
                  </DropdownMenuItem>
                )}
                {onManageAutomations && (
                  <DropdownMenuItem onClick={onManageAutomations}>
                    <Zap className="mr-2 h-4 w-4" />
                    Automações
                  </DropdownMenuItem>
                )}
                {onOpenArchived && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onOpenArchived}>
                      <Archive className="mr-2 h-4 w-4" />
                      Boards arquivados
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={onArchive}>
                  <Archive className="mr-2 h-4 w-4" />
                  Arquivar este board
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Abas de board — trocar de board é navegação, não um campo de formulário. */}
        {boards.length > 0 && onSelectBoard && (
          <div className="mt-2.5 flex items-center gap-0.5 overflow-x-auto">
            {visiveis.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => b.id !== board.id && onSelectBoard(b.id)}
                className={cn(
                  "-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-bold transition-colors",
                  b.id === board.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {b.icon && <span className="mr-1.5">{b.icon}</span>}
                {b.name}
                {b.is_starred && <span className="ml-1 text-yellow-500">★</span>}
              </button>
            ))}

            {noMenu.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="-mb-px shrink-0 border-b-2 border-transparent px-3 py-2 text-[13px] font-bold text-muted-foreground hover:text-foreground"
                  >
                    +{noMenu.length} board{noMenu.length !== 1 ? "s" : ""}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
                  {noMenu.map((b) => (
                    <DropdownMenuItem key={b.id} onClick={() => onSelectBoard(b.id)}>
                      {b.icon && <span className="mr-2">{b.icon}</span>}
                      {b.name}
                      {b.is_starred && <span className="ml-auto text-yellow-500">★</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {onCreateBoard && (
              <button
                type="button"
                onClick={onCreateBoard}
                className="-mb-px shrink-0 whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-[13px] font-bold text-primary hover:text-primary/80"
              >
                <Plus className="mr-1 inline h-3.5 w-3.5" />
                Novo board
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
