import { describe, expect, it, vi } from "vitest";

import { TaskPatchQueue } from "./taskPatchQueue";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("TaskPatchQueue", () => {
  it("serializes requests and merges edits made during an active request", async () => {
    let releaseFirst: (() => void) | undefined;
    const send = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<void>((resolve) => { releaseFirst = resolve; }),
      )
      .mockResolvedValueOnce(undefined);
    const queue = new TaskPatchQueue(send);

    queue.enqueue({ titulo: "A" });
    queue.enqueue({ descricao: "B" });
    queue.enqueue({ titulo: "C" });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenNthCalledWith(1, { titulo: "A" });

    releaseFirst?.();
    await tick();
    await tick();

    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenNthCalledWith(2, { descricao: "B", titulo: "C" });
    expect(queue.hasUnsavedChanges()).toBe(false);
  });

  it("preserves failed and newer changes for an explicit retry", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const states: string[] = [];
    const queue = new TaskPatchQueue(send, (state) => states.push(state));

    queue.enqueue({ titulo: "A" });
    queue.enqueue({ descricao: "B" });
    await tick();

    expect(queue.hasUnsavedChanges()).toBe(true);
    expect(states).toContain("error");

    queue.enqueue({ titulo: "C" });
    queue.retry();
    await tick();
    await tick();

    expect(send).toHaveBeenLastCalledWith({ titulo: "C", descricao: "B" });
    expect(queue.hasUnsavedChanges()).toBe(false);
  });
});
