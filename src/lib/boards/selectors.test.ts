import { describe, expect, it } from "vitest";

import type { BoardColumn } from "@/types/boards";
import type { Tarefa } from "@/types/tarefas";
import {
  selectOrderedBoardTasks,
  selectOrderedColumns,
  selectTasksByColumn,
  selectTasksWithDueDate,
  selectTasksWithoutDueDate,
} from "./selectors";

const column = (id: string, order_index: number): BoardColumn => ({
  id,
  board_id: "board-1",
  name: id,
  order_index,
  created_at: "2026-08-09T00:00:00.000Z",
});
const task = (id: string, column_id: string | undefined, order_index: number): Tarefa => ({
  id,
  titulo: id,
  status: "A_FAZER",
  prioridade: "MEDIA",
  tipo: "TAREFA",
  created_at: `2026-08-09T00:00:0${order_index}.000Z`,
  updated_at: "2026-08-09T00:00:00.000Z",
  column_id,
  order_index,
  tags: [],
});

describe("board selectors", () => {
  it("sorts copies without mutating canonical data", () => {
    const columns = [column("second", 2), column("first", 1)];
    const tasks = [task("second", "first", 2), task("first", "first", 1)];

    expect(selectOrderedColumns({ columns }).map((item) => item.id)).toEqual(["first", "second"]);
    expect(selectOrderedBoardTasks(tasks).map((item) => item.id)).toEqual(["first", "second"]);
    expect(columns[0].id).toBe("second");
    expect(tasks[0].id).toBe("second");
  });

  it("groups only tasks that belong to known columns", () => {
    const columns = [column("todo", 0), column("done", 1)];
    const grouped = selectTasksByColumn(
      [task("done-1", "done", 0), task("orphan", undefined, 0), task("todo-1", "todo", 0)],
      columns,
    );

    expect(grouped.get("todo")?.map((item) => item.id)).toEqual(["todo-1"]);
    expect(grouped.get("done")?.map((item) => item.id)).toEqual(["done-1"]);
    expect([...grouped.values()].flat().some((item) => item.id === "orphan")).toBe(false);
  });

  it("keeps undated tasks explicit for calendar and gantt projections", () => {
    const dated = { ...task("dated", "todo", 0), data_vencimento: "2026-08-10" };
    const undated = task("undated", "todo", 1);

    expect(selectTasksWithDueDate([dated, undated]).map((item) => item.id)).toEqual(["dated"]);
    expect(selectTasksWithoutDueDate([dated, undated]).map((item) => item.id)).toEqual([
      "undated",
    ]);
  });
});
