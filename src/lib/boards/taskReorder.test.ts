import { describe, expect, it } from "vitest";

import { buildTaskReorderUpdates } from "./taskReorder";
import type { Tarefa } from "@/types/tarefas";

const task = (id: string) => ({ id }) as Tarefa;

describe("buildTaskReorderUpdates", () => {
  it("reorders tasks inside the same column", () => {
    expect(
      buildTaskReorderUpdates({
        sourceTasks: [task("a"), task("b"), task("c")],
        destinationTasks: [task("a"), task("b"), task("c")],
        sourceColumnId: "todo",
        destinationColumnId: "todo",
        sourceIndex: 0,
        destinationIndex: 2,
      }),
    ).toEqual([
      { id: "b", column_id: "todo", order_index: 0 },
      { id: "c", column_id: "todo", order_index: 1 },
      { id: "a", column_id: "todo", order_index: 2 },
    ]);
  });

  it("moves a task across columns and reindexes both columns atomically", () => {
    expect(
      buildTaskReorderUpdates({
        sourceTasks: [task("a"), task("b")],
        destinationTasks: [task("c")],
        sourceColumnId: "todo",
        destinationColumnId: "done",
        sourceIndex: 1,
        destinationIndex: 0,
      }),
    ).toEqual([
      { id: "a", column_id: "todo", order_index: 0 },
      { id: "b", column_id: "done", order_index: 0 },
      { id: "c", column_id: "done", order_index: 1 },
    ]);
  });
});
