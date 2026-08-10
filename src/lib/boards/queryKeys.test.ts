import { describe, expect, it } from "vitest";

import { boardQueryKeys } from "./queryKeys";

describe("boardQueryKeys", () => {
  it("scopes every board key by organization", () => {
    expect(boardQueryKeys.list("org-a")).toEqual(["boards", "org-a", "list", { archived: false }]);
    expect(boardQueryKeys.detail("org-a", "board-1")).toEqual([
      "boards",
      "org-a",
      "detail",
      "board-1",
    ]);
  });

  it("creates prefix-compatible keys for board resources", () => {
    const detail = boardQueryKeys.detail("org-a", "board-1");
    const tasks = boardQueryKeys.tasks("org-a", "board-1");
    const comments = boardQueryKeys.taskResource(
      "org-a",
      "board-1",
      "task-1",
      "comments",
    );

    expect(tasks.slice(0, detail.length)).toEqual(detail);
    expect(comments.slice(0, tasks.length)).toEqual(tasks);
  });

  it("does not collide across organizations or archived filters", () => {
    expect(boardQueryKeys.tasks("org-a", "board-1")).not.toEqual(
      boardQueryKeys.tasks("org-b", "board-1"),
    );
    expect(boardQueryKeys.list("org-a", false)).not.toEqual(boardQueryKeys.list("org-a", true));
  });
});
