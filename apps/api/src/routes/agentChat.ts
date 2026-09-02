import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { UnifiedChatAgent } from "../agents/UnifiedChatAgent";
import type { Env } from "../types/env";

export const agentChatRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

function createAgent(env: Env): UnifiedChatAgent {
  return new UnifiedChatAgent(env);
}

agentChatRoutes.post("/chat", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = body.sessionId as string | undefined;
  const message = body.message as string;
  const subAgentId = body.subAgentId as string | undefined;

  if (!message || typeof message !== "string" || message.trim().length < 1) {
    return c.json({ error: "Mensagem é obrigatória" }, 400);
  }

  try {
    const agent = createAgent(c.env);
    const result = await agent.chat({
      sessionId,
      message: message.trim(),
      userId: user.uid,
      organizationId: user.organizationId,
      subAgentId,
    });

    if (result.error) {
      return c.json({ error: result.error }, 400);
    }

    return c.json({ data: result });
  } catch (error: any) {
    console.error("[AgentChat] Error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});

agentChatRoutes.get("/sessions", requireAuth, async (c) => {
  const user = c.get("user");
  const limit = Math.min(Number(c.req.query("limit") || "20"), 100);
  const offset = Math.max(Number(c.req.query("offset") || "0"), 0);

  try {
    const agent = createAgent(c.env);
    const result = await agent.getSessions({
      userId: user.uid,
      organizationId: user.organizationId,
      limit,
      offset,
    });

    return c.json({ data: result });
  } catch (error: any) {
    console.error("[AgentChat] List sessions error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});

agentChatRoutes.get("/sessions/:id/messages", requireAuth, async (c) => {
  const user = c.get("user");
  const sessionId = c.req.param("id");
  const limit = Math.min(Number(c.req.query("limit") || "50"), 200);
  const offset = Math.max(Number(c.req.query("offset") || "0"), 0);

  try {
    const agent = createAgent(c.env);
    const result = await agent.getSessionMessages({
      sessionId,
      organizationId: user.organizationId,
      limit,
      offset,
    });

    if (result.error) {
      return c.json({ error: result.error }, 404);
    }

    return c.json({ data: result });
  } catch (error: any) {
    console.error("[AgentChat] Get messages error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});

agentChatRoutes.post("/sessions/:sessionId/approve", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const toolCallId = body.toolCallId as string;
  const approved = body.approved as boolean;
  const modifiedArgs = body.modifiedArgs as Record<string, unknown> | undefined;

  if (!toolCallId || typeof approved !== "boolean") {
    return c.json({ error: "toolCallId e approved são obrigatórios" }, 400);
  }

  try {
    const agent = createAgent(c.env);
    const result = await agent.approveToolCall({
      toolCallId,
      approved,
      modifiedArgs,
      userId: user.uid,
      organizationId: user.organizationId,
    });

    if (result.error) {
      return c.json({ error: result.error }, 400);
    }

    return c.json({ data: result });
  } catch (error: any) {
    console.error("[AgentChat] Approve error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});

agentChatRoutes.post("/sessions/:sessionId/execute", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const toolCallId = body.toolCallId as string;

  if (!toolCallId) {
    return c.json({ error: "toolCallId é obrigatório" }, 400);
  }

  try {
    const agent = createAgent(c.env);
    const result = await agent.executeApprovedToolCall({
      toolCallId,
      userId: user.uid,
      organizationId: user.organizationId,
    });

    if (result.error) {
      return c.json({ error: result.error }, 400);
    }

    return c.json({ data: result });
  } catch (error: any) {
    console.error("[AgentChat] Execute error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});

agentChatRoutes.post("/route", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const message = body.message as string;
  const context = (body.context || {}) as Record<string, unknown>;

  if (!message || typeof message !== "string" || message.trim().length < 2) {
    return c.json({ error: "Mensagem muito curta para roteamento" }, 400);
  }

  try {
    const agent = createAgent(c.env);
    const result = await agent.routeAgentRequest({
      message: message.trim(),
    });

    return c.json({
      data: {
        ...result,
        organizationId: user.organizationId,
        userId: user.uid,
        context,
      },
    });
  } catch (error: any) {
    console.error("[AgentChat] Route error:", error);
    return c.json({ error: error.message || "Erro interno" }, 500);
  }
});