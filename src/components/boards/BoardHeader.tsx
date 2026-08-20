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
  Plus,
  LayoutDashboard,
  ChevronRight,
  Settings,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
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
  boards: Board[];
}

const VIEW_OPTIONS = [
  { value: "kanban" as BoardView, icon: Layout, label: "Kanban" },
  { value: "list" as BoardView, icon: List, label: "Lista" },
  { value: "calendar" as BoardView, icon: Calendar, label: "Calendário" },
  { value: "gantt" as BoardView, icon: BarChart3, label: "Gantt" },
] as const;

export function BoardHeader({
  board,
  currentView,
  onViewChange,
  onRename,
  onStar,
  onArchive,
  onRefresh: _onRefresh,
  onOpenSidebar,
  boards,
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
      <div className="h-[2px] w-full" style={accentStyle} />
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:bg-muted hover:text-foreground shrink-0"
            onClick={() => navigate("/boards")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="flex-1 min-w-0">
              <Input
                className="h-10 text-lg font-semibold bg-transparent border-none focus:ring-0"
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
            <button
              type="button"
              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer text-left p-0 hover:opacity-80"
              onClick={() => setIsRenaming(true)}
              title="Clique para renomear"
            >
              {board.icon && (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-xl shrink-0">
                  {board.icon}
                </span>
              )}
              <h1 className="text-lg font-semibold tracking-tight text-foreground truncate">
                {board.name}
              </h1>
            </button>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-1">
          {VIEW_OPTIONS.map(({ value, icon: Icon, label }) => (
            <Button
              key={value}
              variant={currentView === value ? "default" : "ghost"}
              size="icon"
              className="h-9 w-9 rounded-lg"
              onClick={() => onViewChange(value)}
              title={label}
            >
              <Icon className="h-4 w-4" />
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenSidebar && (
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={onOpenSidebar}
            >
              <Menu className="h-5 w-5" />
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
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => setIsRenaming(true)} className="flex items-center gap-2">
                <Pencil className="h-4 w-4" />
                Renomear board
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onStar} className="flex items-center gap-2">
                <Star className={cn("h-4 w-4", board.is_starred && "fill-yellow-400")} />
                {board.is_starred ? "Desfavoritar" : "Favoritar"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  navigate("/boards/new");
                }}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Novo board
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4" />
                  Meus boards
                  <ChevronRight className="h-4 w-4 ml-auto" />
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {boards.map((b) => (
                    <DropdownMenuItem
                      key={b.id}
                      onClick={() => navigate(`/boards/${b.id}`)}
                      className="flex items-center gap-2"
                    >
                      {b.icon && <span className="text-xl">{b.icon}</span>}
                      <span className="flex-1 truncate">{b.name}</span>
                      {b.is_starred && <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive flex items-center gap-2" onClick={onArchive}>
                <Archive className="h-4 w-4" />
                Arquivar board
              </DropdownMenuItem>
              <DropdownMenuItem className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Configurações
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}