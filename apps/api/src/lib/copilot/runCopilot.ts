import type { CallModel, CopilotMessage, CopilotTool, ToolCall, ToolCtx } from "./types";
import { getAvailableTools, requiresApproval } from "../../agents/policies/toolPolicy";

export type PendingToolApproval = {
  callId: string;
  toolName: string;
  arguments: Record<string, unknown>;
};

export async function runCopilot(opts: {
  callModel: CallModel;
  tools: CopilotTool[];
  ctx: ToolCtx;
  messages: CopilotMessage[];
  maxTurns?: number;
}): Promise<{
  answer: string;
  toolCalls: ToolCall[];
  pendingApprovals: PendingToolApproval[];
  deniedToolCalls: string[];
}> {
  const { callModel, tools, ctx, maxTurns = 4 } = opts;
  const messages = [...opts.messages];
  const executed: ToolCall[] = [];
  const pendingApprovals: PendingToolApproval[] = [];
  const deniedToolCalls: string[] = [];
  const roles = [ctx.user.role, ...(ctx.user.roles ?? [])].filter(
    (role): role is string => Boolean(role),
  );
  const availableTools = new Set<string>(getAvailableTools(roles));
  let lastContent = "";

  for (let turn = 0; turn < maxTurns; turn++) {
    const reply = await callModel(messages);
    lastContent = reply.content ?? lastContent;
    if (!reply.toolCalls || reply.toolCalls.length === 0) {
      return {
        answer: reply.content ?? lastContent,
        toolCalls: executed,
        pendingApprovals,
        deniedToolCalls,
      };
    }

    // Append the assistant turn that requested the tools (OpenAI threading).
    messages.push({
      role: "assistant",
      content: reply.content ?? "",
      tool_calls: reply.rawToolCalls,
    });

    for (const call of reply.toolCalls) {
      if (!availableTools.has(call.name)) {
        deniedToolCalls.push(call.name);
        messages.push({
          role: "tool",
          name: call.name,
          tool_call_id: call.id,
          content: JSON.stringify({
            error: "tool_not_allowed",
            message: "A ferramenta não está autorizada para os papéis deste usuário.",
          }),
        });
        continue;
      }
      const tool = tools.find((t) => t.name === call.name);
      let result: unknown;
      if (!tool) {
        result = { error: `Ferramenta desconhecida: ${call.name}` };
      } else if (requiresApproval(call.name)) {
        const approval = {
          callId: call.id || crypto.randomUUID(),
          toolName: call.name,
          arguments: call.arguments,
        };
        pendingApprovals.push(approval);
        result = {
          approvalRequested: true,
          ...approval,
          message: "A ação não foi executada e aguarda aprovação humana.",
        };
      } else {
        const parsed = tool.parameters.safeParse(call.arguments);
        if (!parsed.success) {
          result = { error: `Args inválidos: ${parsed.error.message}` };
        } else {
          try {
            result = await tool.execute(ctx, parsed.data as Record<string, unknown>);
            executed.push(call);
          } catch (e) {
            result = { error: String((e as Error)?.message ?? e) };
          }
        }
      }
      messages.push({
        role: "tool",
        name: call.name,
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }
  return {
    answer: lastContent || "Não foi possível concluir.",
    toolCalls: executed,
    pendingApprovals,
    deniedToolCalls,
  };
}
