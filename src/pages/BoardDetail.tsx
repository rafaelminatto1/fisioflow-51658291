import { Suspense, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Inbox, Plus } from "lucide-react";
import { BoardHeader, type BoardView } from "@/components/boards/BoardHeader";
import { BoardCalendarView } from "@/components/boards/BoardCalendarView";
import { BoardListView } from "@/components/boards/BoardListView";
import { GanttView } from "@/components/boards/GanttView";
import { BoardWorkspaceSidebar } from "@/components/boards/BoardWorkspaceSidebar";
import { KanbanFull } from "@/components/boards/KanbanFull";
import { BoardLabelsContext } from "@/contexts/BoardLabelsContext";
import { boardLabelsApi } from "@/api/v2";
import { useQuery } from "@tanstack/react-query";
import type { BoardLabel } from "@/types/boards";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useBoardTarefas } from "@/hooks/useBoardColumns";
import {
  useBoard,
  useBoards,
  useCreateBoard,
  useCreateBoardFromTemplate,
  useDeleteBoard,
  useUpdateBoard,
} from "@/hooks/useBoards";
import { useTeamMembers } from "@/hooks/useTeamMembers";
import { useAuth } from "@/hooks/useAuth";
import type { Tarefa, TarefaStatus } from "@/types/tarefas";
import {
  LazyTaskDetailModal,
  LazyTaskQuickCreateModal,
} from "@/components/tarefas/v2/LazyComponents";
import { CreateBoardModal } from "@/components/boards/CreateBoardModal";
import { ArchivedBoardsDialog } from "@/components/boards/ArchivedBoardsDialog";
import { BoardLabelManager } from "@/components/boards/BoardLabelManager";
import { AutomationCenter } from "@/components/boards/AutomationCenter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { boardQueryKeys } from "@/lib/boards/queryKeys";

export default function BoardDetail() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const [view, setView] = useState<BoardView>("kanban");
  const [selectedTarefa, setSelectedTarefa] = useState<Tarefa | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [createTaskColumnId, setCreateTaskColumnId] = useState<string | null>(null);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [labelManagerOpen, setLabelManagerOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);

  const { user, organizationId } = useAuth();
  const { data: boards = [] } = useBoards();
  const { data: board, isLoading, error, refetch } = useBoard(boardId);
  const { data: tarefasRaw, refetch: refetchTarefas } = useBoardTarefas(boardId);
  const { data: labelsData } = useQuery({
    queryKey: boardQueryKeys.labels(organizationId ?? "pending", boardId ?? "pending"),
    queryFn: () => boardLabelsApi.list(boardId!),
    enabled: Boolean(boardId && organizationId),
  });
  const labels = useMemo(
    () => (labelsData?.data ?? []) as BoardLabel[],
    [labelsData?.data],
  );
  const labelsMap = useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);
  const { data: teamMembers } = useTeamMembers();
  const updateBoard = useUpdateBoard();
  const deleteBoard = useDeleteBoard();
  const createBoard = useCreateBoard();
  const createFromTemplate = useCreateBoardFromTemplate();

  const tarefas = useMemo(() => tarefasRaw ?? [], [tarefasRaw]);
  const columns = board?.columns ?? [];

  const boardStats = useMemo(() => {
    const completedCount = tarefas.filter((task) => task.status === "CONCLUIDO").length;
    const overdueCount = tarefas.filter((task) => {
      if (!task.data_vencimento || task.status === "CONCLUIDO") return false;
      return new Date(task.data_vencimento).getTime() < Date.now();
    }).length;
    return {
      taskCount: tarefas.length,
      columnCount: columns.length,
      completedCount,
      overdueCount,
    };
  }, [columns.length, tarefas]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <LoadingSkeleton type="card" className="h-[220px] w-full rounded-none" />
        <div className="px-4 py-6 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-12">
            <LoadingSkeleton type="card" className="h-[640px] rounded-[28px] lg:col-span-3" />
            <LoadingSkeleton type="card" className="h-[640px] rounded-[28px] lg:col-span-9" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !board) {
    const errorStatus = (error as { status?: number } | null)?.status;
    const isNotFound = errorStatus === 404;
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="rounded-2xl border bg-muted/40 p-4">
          <AlertTriangle className="h-8 w-8 text-muted-foreground" />
        </div>
        <div className="max-w-md space-y-1">
          <h1 className="text-xl font-semibold">
            {isNotFound ? "Board não encontrado" : "Não foi possível carregar o board"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isNotFound
              ? "Ele pode ter sido arquivado ou você não possui acesso a este board."
              : "O serviço pode estar temporariamente indisponível. Tente novamente sem perder sua navegação."}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {!isNotFound && (
            <Button onClick={() => refetch()}>
              Tentar novamente
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate("/boards")}>
            Ir para Boards
          </Button>
        </div>
      </div>
    );
  }

  const handleRename = (name: string) => {
    updateBoard.mutate({ id: board.id, name });
  };

  const handleStar = () => {
    updateBoard.mutate({ id: board.id, is_starred: !board.is_starred });
  };

  const handleArchiveConfirm = () => {
    deleteBoard.mutate(board.id, {
      onSuccess: () => navigate("/boards"),
    });
  };

  const handleViewTask = (tarefa: Tarefa) => {
    setSelectedTarefa(tarefa);
    setDetailOpen(true);
  };

  const handleAddTaskInList = (columnId: string) => {
    setCreateTaskColumnId(columnId);
  };

  const handleRefreshAll = () => {
    refetch();
    refetchTarefas();
  };

  const sidebarContent = (
    <BoardWorkspaceSidebar
      board={board}
      columns={columns}
      tarefas={tarefas}
      teamMembers={teamMembers}
      currentView={view}
      onViewChange={setView}
      onViewTask={handleViewTask}
    />
  );

  return (
    <BoardLabelsContext.Provider value={{ labels, labelsMap }}>
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.10),transparent_26%),linear-gradient(180deg,rgba(248,250,252,0.98),rgba(248,250,252,1))]">
        <BoardHeader
          board={board}
          currentView={view}
          onViewChange={setView}
          onRename={handleRename}
          onStar={handleStar}
          onArchive={() => setArchiveConfirmOpen(true)}
          onRefresh={handleRefreshAll}
          onOpenSidebar={() => setSidebarOpen(true)}
          onManageLabels={() => setLabelManagerOpen(true)}
          onManageAutomations={() => setAutomationOpen(true)}
          labelCount={labels.length}
          stats={boardStats}
        />

        <div className="mx-auto flex max-w-[1600px] items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6 lg:px-8">
          <span className="text-sm font-medium text-muted-foreground">Board atual</span>
          <Select value={board.id} onValueChange={(id) => navigate(`/boards/${id}`)}>
            <SelectTrigger className="h-9 w-full max-w-xs rounded-xl bg-card">
              <SelectValue aria-label={board.name}>{board.icon} {board.name}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {boards.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.icon} {option.name}{option.is_starred ? " ★" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-9 rounded-xl"
            onClick={() => setArchivedOpen(true)}
          >
            <Inbox className="mr-2 h-4 w-4" />
            Arquivados
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-xl"
            onClick={() => setCreateBoardOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo board
          </Button>
        </div>

        <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-[28px] border border-border/60 bg-card shadow-sm lg:hidden">
            <div className="p-4 sm:p-5">
              {view === "kanban" && (
                <KanbanFull
                  boardId={board.id}
                  columns={columns}
                  tarefas={tarefas}
                  teamMembers={teamMembers}
                  onRefetch={handleRefreshAll}
                  currentUserId={user?.uid}
                />
              )}

              {view === "list" && (
                <BoardListView
                  columns={columns}
                  tarefas={tarefas}
                  onAddTask={handleAddTaskInList}
                  onViewTask={handleViewTask}
                />
              )}

              {view === "calendar" && (
                <BoardCalendarView tarefas={tarefas} onViewTask={handleViewTask} />
              )}

              {view === "gantt" && (
                <GanttView tarefas={tarefas} teamMembers={teamMembers} onViewTask={handleViewTask} />
              )}
            </div>
          </div>

          <div className="hidden overflow-hidden rounded-[28px] border border-border/60 bg-card shadow-sm lg:block">
            <ResizablePanelGroup direction="horizontal" className="min-h-[calc(100vh-280px)]">
              <ResizablePanel defaultSize={22} minSize={18} maxSize={30}>
                <div className="h-full border-r border-border/60 bg-muted/25 p-4">
                  {sidebarContent}
                </div>
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={78} minSize={50}>
                <div className="h-full bg-card">
                  <div className="h-full p-6">
                    {view === "kanban" && (
                      <KanbanFull
                        boardId={board.id}
                        columns={columns}
                        tarefas={tarefas}
                        teamMembers={teamMembers}
                        onRefetch={handleRefreshAll}
                        currentUserId={user?.uid}
                      />
                    )}

                    {view === "list" && (
                      <BoardListView
                        columns={columns}
                        tarefas={tarefas}
                        onAddTask={handleAddTaskInList}
                        onViewTask={handleViewTask}
                      />
                    )}

                    {view === "calendar" && (
                      <BoardCalendarView tarefas={tarefas} onViewTask={handleViewTask} />
                    )}

                    {view === "gantt" && (
                      <GanttView tarefas={tarefas} teamMembers={teamMembers} onViewTask={handleViewTask} />
                    )}
                  </div>
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
        </div>

        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="w-full max-w-md p-0">
            <SheetHeader className="border-b px-6 py-5">
              <SheetTitle>Resumo do board</SheetTitle>
              <SheetDescription>
                Views, métricas, pessoas ativas e próximos prazos.
              </SheetDescription>
            </SheetHeader>
            <div className="h-[calc(100%-81px)] p-4">{sidebarContent}</div>
          </SheetContent>
        </Sheet>

        <Suspense fallback={null}>
          <LazyTaskDetailModal
            open={detailOpen}
            onOpenChange={setDetailOpen}
            tarefa={selectedTarefa}
            teamMembers={teamMembers ?? []}
          />
        </Suspense>

        <Suspense fallback={null}>
          <LazyTaskQuickCreateModal
            open={Boolean(createTaskColumnId)}
            onOpenChange={(open) => {
              if (!open) {
                setCreateTaskColumnId(null);
                refetchTarefas();
              }
            }}
            defaultStatus={"A_FAZER" as TarefaStatus}
            initialData={
              { board_id: board.id, column_id: createTaskColumnId } as Partial<Tarefa>
            }
          />
        </Suspense>

        <BoardLabelManager
          boardId={board.id}
          open={labelManagerOpen}
          onOpenChange={setLabelManagerOpen}
        />

        <AutomationCenter
          boardId={board.id}
          open={automationOpen}
          onOpenChange={setAutomationOpen}
          labels={labels}
        />

        <ArchivedBoardsDialog
          open={archivedOpen}
          onOpenChange={setArchivedOpen}
          onRestored={(restored) => navigate(`/boards/${restored.id}`)}
        />

        <CreateBoardModal
          open={createBoardOpen}
          onOpenChange={setCreateBoardOpen}
          isLoading={createBoard.isPending || createFromTemplate.isPending}
          onSubmitTemplate={(template) => {
            createFromTemplate.mutate(template, {
              onSuccess: (created) => {
                setCreateBoardOpen(false);
                navigate(`/boards/${created.id}`);
              },
            });
          }}
          onSubmit={(data) => {
            createBoard.mutate(data, {
              onSuccess: (created) => {
                setCreateBoardOpen(false);
                navigate(`/boards/${created.id}`);
              },
            });
          }}
        />

        <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Arquivar board "{board.name}"?</AlertDialogTitle>
              <AlertDialogDescription>
                O board será arquivado. As tarefas serão preservadas e podem ser recuperadas.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchiveConfirm}>Arquivar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </BoardLabelsContext.Provider>
  );
}
