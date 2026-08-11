import { useCallback, useEffect, useRef, useState } from "react";

import {
  TaskPatchQueue,
  type TaskPatch,
  type TaskPatchQueueState,
} from "@/lib/boards/taskPatchQueue";

type TaskAutosaveQueue = {
  enqueue: (patch: TaskPatch) => void;
  retry: () => void;
  state: TaskPatchQueueState;
};

/** Keeps one serial autosave queue per open task. */
export function useTaskAutosaveQueue(
  taskId: string | undefined,
  savePatch: (patch: TaskPatch) => Promise<void>,
): TaskAutosaveQueue {
  const [state, setState] = useState<TaskPatchQueueState>("idle");
  const savePatchRef = useRef(savePatch);
  const queueRef = useRef<{ taskId?: string; queue: TaskPatchQueue } | null>(null);

  savePatchRef.current = savePatch;

  if (!queueRef.current || queueRef.current.taskId !== taskId) {
    queueRef.current = {
      taskId,
      queue: new TaskPatchQueue(
        (patch) => savePatchRef.current(patch),
        setState,
      ),
    };
  }

  useEffect(() => {
    setState("idle");
  }, [taskId]);

  const enqueue = useCallback((patch: TaskPatch) => {
    queueRef.current?.queue.enqueue(patch);
  }, []);

  const retry = useCallback(() => {
    queueRef.current?.queue.retry();
  }, []);

  return { enqueue, retry, state };
}
