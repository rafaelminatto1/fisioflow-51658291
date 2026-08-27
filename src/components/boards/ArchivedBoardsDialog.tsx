import { ArchiveRestore, Inbox } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useArchivedBoards, useRestoreBoard } from "@/hooks/useBoards";
import type { Board } from "@/types/boards";

interface ArchivedBoardsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chamado após restaurar — normalmente para navegar até o board. */
  onRestored?: (board: Board) => void;
}

export function ArchivedBoardsDialog({
  open,
  onOpenChange,
  onRestored,
}: ArchivedBoardsDialogProps) {
  // Só busca quando o diálogo está aberto: é uma lista raramente consultada.
  const { data: boards = [], isLoading } = useArchivedBoards(open);
  const restoreBoard = useRestoreBoard();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Inbox className="h-5 w-5" />
            Boards arquivados
          </DialogTitle>
          <DialogDescription>
            Restaurar um board devolve todas as suas colunas e tarefas.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            <LoadingSkeleton type="card" className="h-16 rounded-xl" />
            <LoadingSkeleton type="card" className="h-16 rounded-xl" />
          </div>
        ) : boards.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum board arquivado.
          </p>
        ) : (
          <div className="max-h-[360px] space-y-2 overflow-y-auto">
            {boards.map((board) => (
              <div
                key={board.id}
                className="flex items-center gap-3 rounded-xl border border-border/60 p-3"
              >
                <div
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-lg"
                  style={{ backgroundColor: `${board.background_color ?? "#94A3B8"}25` }}
                >
                  {board.icon ?? "📋"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{board.name}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {typeof board.task_count === "number" && (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        {board.task_count} tarefa{board.task_count !== 1 ? "s" : ""}
                      </Badge>
                    )}
                    {board.updated_at && (
                      <span>
                        Arquivado em{" "}
                        {format(new Date(board.updated_at), "dd/MM/yyyy", { locale: ptBR })}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={restoreBoard.isPending}
                  onClick={() =>
                    restoreBoard.mutate(board.id, {
                      onSuccess: (restored) => {
                        onOpenChange(false);
                        onRestored?.(restored);
                      },
                    })
                  }
                >
                  <ArchiveRestore className="mr-2 h-4 w-4" />
                  Restaurar
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
