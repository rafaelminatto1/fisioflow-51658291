import type { BoardTaskOrderUpdate } from "@/hooks/useBoardColumns";
import type { Tarefa } from "@/types/tarefas";

type BuildTaskReorderInput = {
  sourceTasks: Tarefa[];
  destinationTasks: Tarefa[];
  sourceColumnId: string;
  destinationColumnId: string;
  sourceIndex: number;
  destinationIndex: number;
};

export function buildTaskReorderUpdates({
  sourceTasks,
  destinationTasks,
  sourceColumnId,
  destinationColumnId,
  sourceIndex,
  destinationIndex,
}: BuildTaskReorderInput): BoardTaskOrderUpdate[] {
  const nextSource = [...sourceTasks];
  const nextDestination =
    sourceColumnId === destinationColumnId ? nextSource : [...destinationTasks];
  const [movedTask] = nextSource.splice(sourceIndex, 1);

  if (!movedTask) return [];

  if (sourceColumnId === destinationColumnId) {
    nextSource.splice(destinationIndex, 0, movedTask);
    return nextSource.map((task, order_index) => ({
      id: task.id,
      column_id: sourceColumnId,
      order_index,
    }));
  }

  nextDestination.splice(destinationIndex, 0, movedTask);
  return [
    ...nextSource.map((task, order_index) => ({
      id: task.id,
      column_id: sourceColumnId,
      order_index,
    })),
    ...nextDestination.map((task, order_index) => ({
      id: task.id,
      column_id: destinationColumnId,
      order_index,
    })),
  ];
}
