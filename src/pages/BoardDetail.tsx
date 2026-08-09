import { Suspense, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { AlertTriangle, Plus, Users, Target, RotateCcw } from "lucide-react";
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
import { cn } from "@/lib/utils";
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
import { useBoard, useDeleteBoard, useUpdateBoard } from "@/hooks/useBoards";
import { useTeamMembers } from "@/hooks/useTeamMembers";
import { useAuth } from "@/hooks/useAuth";
import type { Tarefa } from "@/types/tarefas";
import { LazyTaskDetailModal } from "@/components/tarefas/v2/LazyComponents";

const BOARD_TABS = [
  { id: 'fluxo-pacientes', label: 'Fluxo de pacientes', icon: Users, href: '/boards' },
  { id: 'tarefas-equipe', label: 'Tarefas da equipe', icon: Target, href: '/boards/tarefas-equipe' },
  { id: 'reengajamento', label: 'Reengajamento', icon: RotateCcw, href: '/boards/reengajamento' },
] as const;

const getActiveTabId = (boardId: string | undefined, boardName: string | undefined) => {
  if (!boardId) return 'fluxo-pacientes';
  if (boardId === 'tarefas-equipe' || boardName?.toLowerCase().includes('tarefa')) return 'tarefas-equipe';
  if (boardId === 'reengajamento' || boardName?.toLowerCase().includes('reengaj')) return 'reengajamento';
  return 'fluxo-pacientes';
};

export default function BoardDetail() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const [view, setView] = useState<BoardView>("kanban");
  const [selectedTarefa, setSelectedTarefa] = useState<Tarefa | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { user } = useAuth();
  const { data: board, isLoading, error, refetch } = useBoard(boardId);
  const { data: tarefasRaw, refetch: refetchTarefas } = useBoardTarefas(boardId);
  const { data: labelsData } = useQuery({
    queryKey: ["boards", boardId, "labels"],
    queryFn: () => boardLabelsApi.list(boardId!),
    enabled: !!boardId,
  });
  const labels: BoardLabel[] = (labelsData?.data ?? []) as BoardLabel[];
  const labelsMap = useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);
  const { data: teamMembers } = useTeamMembers();
  const updateBoard = useUpdateBoard();
  const deleteBoard = useDeleteBoard();

  const tarefas = tarefasRaw ?? [];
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
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-4">
        <AlertTriangle className="h-12 w-12 text-muted-foreground" />
        <p className="text-muted-foreground">Board não encontrado.</p>
        <Button variant="outline" onClick={() => navigate("/boards")}>
          Voltar aos Boards
        </Button>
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

  const handleAddTaskInList = (_columnId: string) => {
    setView("kanban");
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
          stats={boardStats}
        />

        {/* Board Tabs Navigation */}
        <div className="mx-auto max-w-[1600px] px-4 pb-2 sm:px-6 lg:px-8">
          <div className="flex items-center gap-1 border-b border-border">
            {BOARD_TABS.map((tab) => (
              <Link
                key={tab.id}
                to={tab.href}
                className={cn(
                  'flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 -mb-px transition-colors',
                  getActiveTabId(boardId, board?.name) === tab.id
                    ? 'text-primary border-primary'
                    : 'text-muted-foreground hover:text-foreground border-transparent'
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </Link>
            ))}
            <Link
              to="/boards/new"
              className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-primary border-b-2 -mb-px border-primary hover:bg-primary/5 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Novo board
            </Link>
          </div>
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
                <GanttView
                  items={tarefas.map((t) => ({
                    id: t.id,
                    title: t.titulo,
                    due_date: t.data_vencimento,
                    is_completed: t.status === "CONCLUIDO",
                    priority: t.prioridade,
                    assignee_name: teamMembers?.find((m) => m.id === t.responsavel_id)?.full_name,
                  }))}
                />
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
                      <GanttView
                        items={tarefas.map((t) => ({
                          id: t.id,
                          title: t.titulo,
                          due_date: t.data_vencimento,
                          is_completed: t.status === "CONCLUIDO",
                          priority: t.prioridade,
                          assignee_name: teamMembers?.find((m) => m.id === t.responsavel_id)?.full_name,
                        }))}
                      />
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
