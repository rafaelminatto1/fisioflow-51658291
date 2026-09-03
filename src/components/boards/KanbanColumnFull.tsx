import { useState, useRef, useEffect, memo } from "react";
import { Droppable, Draggable } from "@hello-pangea/dnd";
import { Plus, MoreHorizontal, Trash2, Pencil, AlertCircle, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KanbanCardV2, KanbanCardContent } from "@/components/tarefas/v2/KanbanCardV2";
import type { BoardColumn } from "@/types/boards";
import type { Tarefa } from "@/types/tarefas";

interface KanbanColumnFullProps {
  column: BoardColumn;
  index: number;
  tarefas: Tarefa[];
  onAddTask: (columnId: string) => void;
  onEditTask: (tarefa: Tarefa) => void;
  onViewTask: (tarefa: Tarefa) => void;
  onDeleteTask: (id: string) => void;
  onRenameColumn: (id: string, name: string) => void;
  onDeleteColumn: (id: string, targetColumnId?: string) => void;
  onUpdateColumnWip: (id: string, wipLimit: number | null) => void;
  availableColumns: BoardColumn[];
  isDeletingColumn?: boolean;
  isDragDisabled?: boolean;
}

export const KanbanColumnFull = memo(function KanbanColumnFull({
  column,
  index,
  tarefas,
  onAddTask,
  onEditTask,
  onViewTask,
  onDeleteTask,
  onRenameColumn,
  onDeleteColumn,
  onUpdateColumnWip,
  availableColumns,
  isDeletingColumn = false,
  isDragDisabled = false,
}: KanbanColumnFullProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(column.name);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTargetColumnId, setDeleteTargetColumnId] = useState("");
  const [wipInput, setWipInput] = useState(String(column.wip_limit ?? ""));
  const [wipEditOpen, setWipEditOpen] = useState(false);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRenaming) renameRef.current?.focus();
  }, [isRenaming]);

  const isOverWip = !!column.wip_limit && tarefas.length > column.wip_limit;
  const isAtWip = !!column.wip_limit && tarefas.length === column.wip_limit;
  const deleteTargets = availableColumns.filter((candidate) => candidate.id !== column.id);
  const requiresDeleteTarget = tarefas.length > 0;
  const canDeleteColumn = !requiresDeleteTarget || Boolean(deleteTargetColumnId);

  const handleRenameSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== column.name) {
      onRenameColumn(column.id, trimmed);
    } else {
      setRenameValue(column.name);
    }
    setIsRenaming(false);
  };

  const handleWipSave = () => {
    const val = wipInput.trim();
    const num = val === "" ? null : Number(val);
    if (val !== "" && (!Number.isInteger(num) || num! < 1)) return;
    onUpdateColumnWip(column.id, num);
    setWipEditOpen(false);
  };

  return (
    <>
      <Draggable draggableId={`col-${column.id}`} index={index} isDragDisabled={isDragDisabled}>
        {(colProvided, colSnapshot) => (
          <div
            ref={colProvided.innerRef}
            {...colProvided.draggableProps}
            className={cn(
              // Largura flexivel com piso: ate ~5 colunas elas dividem o espaco como no
              // design; a partir dai o container rola em vez de espremer o cartao.
              "flex w-[300px] min-w-[280px] flex-1 flex-col rounded-2xl bg-muted/40 p-2.5 transition-all duration-200",
              isOverWip && "ring-2 ring-red-500/50",
              colSnapshot.isDragging && "shadow-2xl opacity-90",
            )}
          >
            {/* Column Header */}
            <div className="flex items-center gap-2 px-1.5 pb-2.5 pt-1">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: column.color ?? "#94A3B8" }}
                aria-hidden
              />
              {/* Drag handle */}
              <div
                {...colProvided.dragHandleProps}
                className="cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground"
              >
                <GripVertical className="h-4 w-4" />
              </div>

              {/* Column name (click to rename) */}
              {isRenaming ? (
                <form onSubmit={handleRenameSubmit} className="flex-1">
                  <input
                    ref={renameRef}
                    className="w-full bg-white/80 rounded px-1.5 py-0.5 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={handleRenameSubmit}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setRenameValue(column.name);
                        setIsRenaming(false);
                      }
                    }}
                  />
                </form>
              ) : (
                <h3
                  className="flex-1 cursor-pointer truncate text-[11px] font-extrabold uppercase tracking-[0.06em] transition-colors hover:text-primary"
                  onClick={() => setIsRenaming(true)}
                  title="Clique para renomear"
                >
                  {column.name}
                </h3>
              )}

              {/* WIP badge */}
              <Tooltip>
                <TooltipTrigger>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "rounded-full border border-border bg-card px-1.5 py-0 text-[10px] font-extrabold tabular-nums text-muted-foreground",
                      isOverWip && "border-red-300 bg-red-500/15 text-red-700",
                      isAtWip && !isOverWip && "border-yellow-300 bg-yellow-500/15 text-yellow-700",
                    )}
                  >
                    {tarefas.length}
                    {column.wip_limit ? `/${column.wip_limit}` : ""}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  {isOverWip
                    ? `Limite WIP excedido! (${tarefas.length}/${column.wip_limit})`
                    : isAtWip
                      ? "Limite WIP atingido"
                      : `${tarefas.length} tarefa(s)`}
                </TooltipContent>
              </Tooltip>
              {isOverWip && <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />}

              {/* Actions */}
              <div className="flex items-center gap-0.5 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onAddTask(column.id)}
                  aria-label={`Adicionar tarefa em ${column.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-6 w-6">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                      <span className="sr-only">Ações da coluna {column.name}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => setIsRenaming(true)}>
                      <Pencil className="h-4 w-4 mr-2" />
                      Renomear
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setWipInput(String(column.wip_limit ?? ""));
                        setWipEditOpen(true);
                      }}
                    >
                      <AlertCircle className="h-4 w-4 mr-2" />
                      Limite WIP
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => {
                        setDeleteTargetColumnId("");
                        setDeleteConfirmOpen(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Deletar Coluna
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* WIP Edit inline */}
            {wipEditOpen && (
              <div className="px-3 py-2 bg-muted/50 border-b flex items-center gap-2">
                <span className="text-xs text-muted-foreground flex-1">
                  Limite WIP (vazio = sem limite):
                </span>
                <Input
                  className="h-7 w-16 text-xs"
                  type="number"
                  min={1}
                  value={wipInput}
                  onChange={(e) => setWipInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleWipSave();
                    if (e.key === "Escape") setWipEditOpen(false);
                  }}
                  autoFocus
                />
                <Button size="sm" className="h-7 px-2 text-xs" onClick={handleWipSave}>
                  OK
                </Button>
              </div>
            )}

            {/* Droppable task area */}
            <Droppable
              droppableId={column.id}
              type="TASK"
              getContainerForClone={() => document.body}
              renderClone={(provided, _snapshot, rubric) => {
                const tarefa = tarefas.find((t) => t.id === rubric.draggableId);
                if (!tarefa) return null;
                return (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    style={provided.draggableProps.style}
                    className="rounded-xl shadow-2xl border-2 border-primary bg-card opacity-95 cursor-grabbing ring-2 ring-primary/20 overflow-hidden w-[264px]"
                  >
                    <KanbanCardContent tarefa={tarefa} variant="ghost" />
                  </div>
                );
              }}
            >
              {(provided, snapshot) => (
                <ScrollArea className="h-[calc(100vh-420px)] flex-1">
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn(
                      "min-h-[200px] space-y-3 p-3 transition-colors duration-200",
                      snapshot.isDraggingOver && "bg-primary/5",
                    )}
                  >
                    {tarefas.map((tarefa, idx) => (
                      <KanbanCardV2
                        key={tarefa.id}
                        tarefa={tarefa}
                        index={idx}
                        onEdit={onEditTask}
                        onView={onViewTask}
                        onDelete={onDeleteTask}
                        isDragDisabled={isDragDisabled}
                      />
                    ))}
                    {provided.placeholder}
                    {tarefas.length === 0 && !snapshot.isDraggingOver && (
                      <div
                        className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed border-muted-foreground/20 rounded-xl cursor-pointer hover:border-primary/30 hover:bg-muted/50 transition-colors"
                        onClick={() => onAddTask(column.id)}
                      >
                        <Plus className="h-7 w-7 text-muted-foreground/40 mb-2" />
                        <p className="text-xs text-muted-foreground">Adicionar tarefa</p>
                      </div>
                    )}
                    {tarefas.length === 0 && snapshot.isDraggingOver && (
                      <div className="h-20 border-2 border-dashed border-primary/50 rounded-xl bg-primary/5 flex items-center justify-center">
                        <p className="text-sm text-primary">Solte aqui</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              )}
            </Droppable>

            {/* Quick add bottom */}
            <div className="p-2 pt-0">
              <Button
                variant="ghost"
                className="w-full justify-start text-muted-foreground hover:text-foreground text-xs"
                onClick={() => onAddTask(column.id)}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Adicionar tarefa
              </Button>
            </div>
          </div>
        )}
      </Draggable>

      {/* Delete confirm */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir coluna “{column.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {requiresDeleteTarget
                ? `${tarefas.length} tarefa${tarefas.length === 1 ? " será movida" : "s serão movidas"} antes da exclusão. Escolha a coluna de destino.`
                : "A coluna está vazia e pode ser excluída com segurança."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {requiresDeleteTarget && (
            <div className="space-y-2 py-2">
              <label className="text-sm font-medium" htmlFor={`delete-target-${column.id}`}>
                Mover tarefas para
              </label>
              {deleteTargets.length > 0 ? (
                <Select value={deleteTargetColumnId} onValueChange={setDeleteTargetColumnId}>
                  <SelectTrigger id={`delete-target-${column.id}`} className="w-full">
                    <SelectValue placeholder="Selecione uma coluna de destino" />
                  </SelectTrigger>
                  <SelectContent>
                    {deleteTargets.map((target) => (
                      <SelectItem key={target.id} value={target.id}>
                        {target.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Crie outra coluna antes de excluir esta. As tarefas não podem ficar sem coluna.
                </p>
              )}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              disabled={!canDeleteColumn || isDeletingColumn}
              onClick={() => {
                onDeleteColumn(column.id, deleteTargetColumnId || undefined);
                setDeleteConfirmOpen(false);
              }}
            >
              {isDeletingColumn ? "Excluindo…" : requiresDeleteTarget ? "Mover e excluir" : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
});
