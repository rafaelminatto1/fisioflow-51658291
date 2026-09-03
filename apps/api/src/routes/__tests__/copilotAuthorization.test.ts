import { beforeEach, describe, expect, it, vi } from "vitest";
import { runCopilotChat } from "../copilot";

const { runCopilot, tryDirectIntentBypass } = vi.hoisted(() => ({
  runCopilot: vi.fn(async () => ({
    answer: "Acesso negado.",
    toolCalls: [],
    pendingApprovals: [],
    deniedToolCalls: [],
  })),
  tryDirectIntentBypass: vi.fn(async () => null),
}));

vi.mock("../../agents/tools", () => ({
  buildRegistry: vi.fn(() => []),
}));

vi.mock("../../lib/copilot/workersAiAdapter", () => ({
  makeCallModel: vi.fn(() => vi.fn()),
}));

vi.mock("../../lib/copilot/runCopilot", () => ({ runCopilot }));

vi.mock("../../lib/copilot/intentClassifier", () => ({ tryDirectIntentBypass }));

describe("runCopilotChat direct-intent authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(["agenda de hoje", "buscar paciente Maria"])(
    "does not invoke direct intent bypass for patient: %s",
    async (content) => {
      await runCopilotChat(
        {} as any,
        { uid: "patient-1", role: "patient", roles: [], organizationId: "org-1" } as any,
        "token",
        "https://api.example.test",
        [{ role: "user", content }],
      );

      expect(tryDirectIntentBypass).not.toHaveBeenCalled();
      expect(runCopilot).toHaveBeenCalledOnce();
    },
  );
});
