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
  Clock3,
  Menu,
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

interface BoardHeaderProps {
  board: Board;
  currentView: BoardView;
  onViewChange: (view: BoardView) => void;
  onRename: (name: string) => void;
  onStar: () => void;
  onArchive: () => void;
  onRefresh?: () => void;
  onOpenSidebar?: () => void;
  onManageLabels?: () => void;
  onManageAutomations?: () => void;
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
  currentView,
  onViewChange,
  onRename,
  onStar,
  onArchive,
  onRefresh,
  onOpenSidebar,
  onManageLabels,
  onManageAutomations,
  labelCount = 0,
  stats,
}: BoardHeaderProps) {
  const navigate = useNavigate();
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(board.name);

  const accentStyle = {
    background: board.background_image
      ? `linear-gradient(90deg, ${board.background_color ?? "#2563eb"}, transparent), url(${board.background_image}) center/cover`
      : board.background_color ?? "#2563eb",
  };

  const handleRenameSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== board.name) onRename(trimmed);
    else setRenameValue(board.name);
    setIsRenaming(false);
  };

  return (
    <div className="relative overflow-hidden border-b border-border bg-background">
      <div className="h-1 w-full" style={accentStyle} />
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => navigate("/boards")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Badge
            variant="secondary"
            className="rounded-full px-3 py-1"
          >
            Boards
          </Badge>
          <Badge
            variant="secondary"
            className="rounded-full px-3 py-1"
          >
            <Clock3 className="mr-1.5 h-3.5 w-3.5" />
            Atualizado{" "}
            {formatDistanceToNow(new Date(board.updated_at), {
              addSuffix: true,
              locale: ptBR,
            })}
          </Badge>
          <div className="ml-auto flex items-center gap-2">
            {onOpenSidebar && (
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden"
                onClick={onOpenSidebar}
              >
                <Menu className="mr-2 h-4 w-4" />
                Resumo
              </Button>
            )}
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:bg-muted hover:text-foreground"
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
                "text-muted-foreground hover:bg-muted hover:text-foreground",
                board.is_starred && "text-yellow-500",
              )}
              onClick={onStar}
            >
              <Star className={cn("h-5 w-5", board.is_starred && "fill-yellow-400")} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIsRenaming(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Renomear Board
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
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={onArchive}>
                  <Archive className="mr-2 h-4 w-4" />
                  Arquivar Board
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-8">
            {isRenaming ? (
              <form onSubmit={handleRenameSubmit} className="max-w-xl">
                <Input
                  className="h-12 text-lg font-semibold"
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
              <div className="space-y-2">
                <h1
                  className="flex cursor-pointer items-center gap-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
                  onClick={() => setIsRenaming(true)}
                  title="Clique para renomear"
                >
                  {board.icon && (
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-2xl">
                      {board.icon}
                    </span>
                  )}
                  <span>{board.name}</span>
                </h1>
                <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
                  {board.description ||
                    "Coordene o trabalho por fluxo visual, acompanhe prazos e mantenha o time alinhado sem perder contexto."}
                </p>
              </div>
            )}
          </div>

          {stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-4">
              <div className="rounded-xl border bg-card px-4 py-3">
                <div className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Tarefas</div>
                <div className="mt-1 text-2xl font-semibold text-foreground">{stats.taskCount}</div>
              </div>
              <div className="rounded-xl border bg-card px-4 py-3">
                <div className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Colunas</div>
                <div className="mt-1 text-2xl font-semibold text-foreground">{stats.columnCount}</div>
              </div>
              <div className="rounded-xl border bg-card px-4 py-3">
                <div className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Concluídas</div>
                <div className="mt-1 text-2xl font-semibold text-foreground">{stats.completedCount}</div>
              </div>
              <div className="rounded-xl border bg-card px-4 py-3">
                <div className="flex items-center gap-1 text-xs uppercase tracking-[0.12em] text-muted-foreground">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Risco
                </div>
                <div className="mt-1 text-2xl font-semibold text-foreground">{stats.overdueCount}</div>
              </div>
            </div>
          )}
        </div>

        <Tabs value={currentView} onValueChange={(value) => onViewChange(value as BoardView)}>
          <TabsList className="h-auto flex-wrap rounded-xl border bg-muted/60 p-1">
            <TabsTrigger
              value="kanban"
              className="gap-2 rounded-lg px-4 py-2"
            >
              <Layout className="h-4 w-4" />
              Board
            </TabsTrigger>
            <TabsTrigger
              value="list"
              className="gap-2 rounded-lg px-4 py-2"
            >
              <List className="h-4 w-4" />
              Lista
            </TabsTrigger>
            <TabsTrigger
              value="calendar"
              className="gap-2 rounded-lg px-4 py-2"
            >
              <Calendar className="h-4 w-4" />
              Calendário
            </TabsTrigger>
            <TabsTrigger
              value="gantt"
              className="gap-2 rounded-lg px-4 py-2"
            >
              <BarChart3 className="h-4 w-4" />
              Gantt / Cronograma
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
}
