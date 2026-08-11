import type { Board, BoardColumn } from "@/types/boards";
import type { Tarefa } from "@/types/tarefas";

export { selectDefaultBoard } from "./boardRouting";

export function selectOrderedColumns(board: Pick<Board, "columns"> | undefined): BoardColumn[] {
  return [...(board?.columns ?? [])].sort(
    (left, right) => left.order_index - right.order_index || left.id.localeCompare(right.id),
  );
}
export function selectOrderedBoardTasks(tasks: readonly Tarefa[]): Tarefa[] {
  return [...tasks].sort(
    (left, right) =>
      left.order_index - right.order_index ||
      left.created_at.localeCompare(right.created_at) ||
      left.id.localeCompare(right.id),
  );
}

export function selectTasksByColumn(
  tasks: readonly Tarefa[],
  columns: readonly Pick<BoardColumn, "id">[],
): Map<string, Tarefa[]> {
  const grouped = new Map(columns.map((column) => [column.id, [] as Tarefa[]]));

  for (const task of selectOrderedBoardTasks(tasks)) {
    if (!task.column_id || !grouped.has(task.column_id)) continue;
    grouped.get(task.column_id)!.push(task);
  }

  return grouped;
}

export function selectTaskById(tasks: readonly Tarefa[], taskId: string): Tarefa | undefined {
  return tasks.find((task) => task.id === taskId);
}

export function selectTasksWithoutDueDate(tasks: readonly Tarefa[]): Tarefa[] {
  return tasks.filter((task) => !task.data_vencimento);
}

export function selectTasksWithDueDate(tasks: readonly Tarefa[]): Tarefa[] {
  return tasks.filter((task) => Boolean(task.data_vencimento));
}
