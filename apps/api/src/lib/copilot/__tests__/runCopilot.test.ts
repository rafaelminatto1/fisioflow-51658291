import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import { runCopilot } from "../runCopilot";

const professionalCtx = {
  user: { role: "fisioterapeuta", roles: [], organizationId: "org-1", uid: "user-1" },
} as any;

const tool = {
  name: "search_evidence",
  description: "echo",
  parameters: z.object({ msg: z.string() }),
  execute: vi.fn(async (_ctx: unknown, a: Record<string, unknown>) => ({ echoed: a.msg })),
} as any;

describe("runCopilot", () => {
  it("executes a requested tool then returns the final answer", async () => {
    const callModel = vi
      .fn()
      .mockResolvedValueOnce({ toolCalls: [{ name: "search_evidence", arguments: { msg: "hi" } }] })
      .mockResolvedValueOnce({ content: "done" });
    const out = await runCopilot({
      callModel,
      tools: [tool],
      ctx: professionalCtx,
      messages: [{ role: "user", content: "x" }],
    });
    expect(out.answer).toBe("done");
    expect(tool.execute).toHaveBeenCalled();
    expect(out.toolCalls[0].name).toBe("search_evidence");
    expect(callModel).toHaveBeenCalledTimes(2);
  });

  it("returns content immediately when no tool calls", async () => {
    const callModel = vi.fn().mockResolvedValueOnce({ content: "hello" });
    const out = await runCopilot({ callModel, tools: [], ctx: professionalCtx, messages: [] });
    expect(out.answer).toBe("hello");
  });

  it("stops at maxTurns", async () => {
    const callModel = vi
      .fn()
      .mockResolvedValue({ toolCalls: [{ name: "search_evidence", arguments: { msg: "x" } }] });
    const out = await runCopilot({ callModel, tools: [tool], ctx: professionalCtx, messages: [], maxTurns: 2 });
    expect(callModel).toHaveBeenCalledTimes(2);
    expect(out.answer).toBeDefined();
  });

  it("reports an error for an unknown tool without throwing", async () => {
    const callModel = vi
      .fn()
      .mockResolvedValueOnce({ toolCalls: [{ name: "nope", arguments: {} }] })
      .mockResolvedValueOnce({ content: "ok" });
    const out = await runCopilot({ callModel, tools: [tool], ctx: professionalCtx, messages: [] });
    expect(out.answer).toBe("ok");
  });

  it("não executa ferramenta de escrita sem aprovação", async () => {
    const writeTool = {
      name: "schedule_session",
      description: "agenda",
      parameters: z.object({ patientId: z.string() }),
      execute: vi.fn(async () => ({ scheduled: true })),
    } as any;
    const callModel = vi
      .fn()
      .mockResolvedValueOnce({
        toolCalls: [
          { id: "call-1", name: "schedule_session", arguments: { patientId: "patient-1" } },
        ],
      })
      .mockResolvedValueOnce({ content: "Aguardando aprovação." });

    const out = await runCopilot({
      callModel,
      tools: [writeTool],
      ctx: professionalCtx,
      messages: [{ role: "user", content: "Agende a sessão" }],
    });

    expect(writeTool.execute).not.toHaveBeenCalled();
    expect(out.toolCalls).toEqual([]);
    expect(out.pendingApprovals).toEqual([
      {
        callId: "call-1",
        toolName: "schedule_session",
        arguments: { patientId: "patient-1" },
      },
    ]);
  });

  it("nega ferramenta profissional para papel paciente", async () => {
    const patientHistoryTool = {
      name: "get_patient_history",
      description: "histórico",
      parameters: z.object({ patientId: z.string() }),
      execute: vi.fn(async () => ({ patient: "segredo" })),
    } as any;
    const callModel = vi
      .fn()
      .mockResolvedValueOnce({
        toolCalls: [
          { id: "call-2", name: "get_patient_history", arguments: { patientId: "patient-1" } },
        ],
      })
      .mockResolvedValueOnce({ content: "Acesso negado." });

    const out = await runCopilot({
      callModel,
      tools: [patientHistoryTool],
      ctx: {
        user: { role: "patient", roles: [], organizationId: "org-1", uid: "patient-user" },
      } as any,
      messages: [{ role: "user", content: "Mostre o prontuário" }],
    });

    expect(patientHistoryTool.execute).not.toHaveBeenCalled();
    expect(out.toolCalls).toEqual([]);
    expect(out.deniedToolCalls).toEqual(["get_patient_history"]);
  });
});
