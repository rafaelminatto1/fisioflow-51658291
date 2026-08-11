export type TaskPatch = Record<string, unknown>;

export type TaskPatchQueueState = "idle" | "pending" | "error";

type SendPatch = (patch: TaskPatch) => Promise<void>;
type StateListener = (state: TaskPatchQueueState) => void;

/**
 * Serializes patches for one task. Changes received while a request is running
 * are merged into the next request, so an older response can never overtake a
 * newer local edit.
 */
export class TaskPatchQueue {
  private pendingPatch: TaskPatch | null = null;
  private failedPatch: TaskPatch | null = null;
  private running = false;
  private state: TaskPatchQueueState = "idle";

  constructor(
    private readonly send: SendPatch,
    private readonly onStateChange: StateListener = () => undefined,
  ) {}

  enqueue(patch: TaskPatch): void {
    if (this.failedPatch) {
      this.failedPatch = { ...this.failedPatch, ...this.pendingPatch, ...patch };
      this.pendingPatch = null;
      return;
    }
    this.pendingPatch = { ...this.pendingPatch, ...patch };
    void this.flush();
  }

  retry(): void {
    if (!this.failedPatch) return;
    this.pendingPatch = { ...this.failedPatch, ...this.pendingPatch };
    this.failedPatch = null;
    void this.flush();
  }

  hasUnsavedChanges(): boolean {
    return Boolean(this.pendingPatch || this.failedPatch || this.running);
  }

  private setState(state: TaskPatchQueueState): void {
    if (this.state === state) return;
    this.state = state;
    this.onStateChange(state);
  }

  private async flush(): Promise<void> {
    if (this.running || !this.pendingPatch) return;

    const patch = this.pendingPatch;
    this.pendingPatch = null;
    this.running = true;
    this.setState("pending");

    try {
      await this.send(patch);
      this.running = false;
      if (this.pendingPatch) {
        await this.flush();
      } else {
        this.setState("idle");
      }
    } catch {
      this.running = false;
      this.failedPatch = { ...patch, ...this.pendingPatch };
      this.pendingPatch = null;
      this.setState("error");
    }
  }
}
