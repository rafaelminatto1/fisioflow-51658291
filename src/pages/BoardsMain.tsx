import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertTriangle, LayoutGrid, Plus, RefreshCw } from "lucide-react";

import { BoardsEmptyState } from "@/components/boards/BoardsEmptyState";
import { CreateBoardModal } from "@/components/boards/CreateBoardModal";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useBoards, useCreateBoard } from "@/hooks/useBoards";
import { selectDefaultBoard } from "@/lib/boards/boardRouting";

export default function BoardsMain() {
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const { data: boards = [], isLoading, isError, refetch } = useBoards();
  const createBoard = useCreateBoard();

  const defaultBoard = selectDefaultBoard(boards);

  if (isLoading) {
    return (
      <div className="space-y-4 px-4 py-4 sm:px-6 lg:px-8">
        <LoadingSkeleton type="card" className="h-24 rounded-2xl" />
        <LoadingSkeleton type="card" className="h-[560px] rounded-3xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center gap-4 px-6 text-center">
        <AlertTriangle className="h-12 w-12 text-destructive" />
        <div>
          <h1 className="text-xl font-semibold">Não foi possível carregar os boards</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tente novamente para recuperar seus workspaces.
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (defaultBoard) {
    return <Navigate to={`/boards/${defaultBoard.id}`} replace />;
  }

  const handleCreate = (data: {
    name: string;
    description?: string;
    background_color: string;
    icon: string;
  }) => {
    createBoard.mutate(data, {
      onSuccess: (board) => {
        setCreateOpen(false);
        navigate(`/boards/${board.id}`, { replace: true });
      },
    });
  };

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-background px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Boards</h1>
            <p className="text-sm text-muted-foreground">Organize os fluxos da sua equipe.</p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Novo board
        </Button>
      </div>

      <BoardsEmptyState onCreate={() => setCreateOpen(true)} />
      <CreateBoardModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreate}
        isLoading={createBoard.isPending}
      />
    </div>
  );
}
