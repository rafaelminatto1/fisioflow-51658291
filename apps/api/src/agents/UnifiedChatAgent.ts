import { getRawSql } from "../lib/db";
import { callAIGateway, DEFAULT_FALLBACK_CHAIN, type AIGatewayCallOptions } from "../lib/ai/aiGateway";
import { buildRegistry } from "../agents/tools";
import { createHash } from "crypto";
import type { Env } from "../types/env";

export interface UnifiedChatState {
  currentSessionId: string | null;
  pendingToolCall: {
    id: string;
    toolName: string;
    arguments: unknown;
    argumentsHash: string;
    idempotencyKey: string;
    expiresAt: string;
  } | null;
  subAgentId: string | null;
}

const APPROVAL_REQUIRED_TOOLS = new Set([
  "createEvolution",
  "scheduleAppointment",
  "prescribeExercises",
  "generateReport",
]);

function computeArgumentsHash(toolName: string, args: unknown): string {
  const sortedKeys = Object.keys((args as Record<string, unknown>) || {}).sort();
  const canonical = JSON.stringify({ tool: toolName, arguments: args }, sortedKeys);
  return createHash("sha256").update(canonical).digest("hex");
}

function generateIdempotencyKey(toolName: string, args: unknown): string {
  return computeArgumentsHash(toolName, args).slice(0, 32);
}

export class UnifiedChatAgent {
  state: UnifiedChatState = {
    currentSessionId: null,
    pendingToolCall: null,
    subAgentId: null,
  };

  constructor(public env: Env) {}

  private async getDb() {
    return getRawSql(this.env);
  }

  setState(newState: UnifiedChatState) {
    this.state = newState;
  }

  async startSession({
    title,
    subAgentId,
    model,
    userId,
    organizationId,
  }: {
    title?: string;
    subAgentId?: string;
    model?: string;
    userId: string;
    organizationId: string;
  }) {
    const db = await this.getDb();
    const sessionTitle = title || "Nova conversa";

    const result = await db(
      `INSERT INTO agent_sessions (organization_id, user_id, title, sub_agent_id, model, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       RETURNING id, created_at`,
      [organizationId, userId, sessionTitle, subAgentId || null, model || null, JSON.stringify({})],
    );

    const row = result.rows?.[0] as { id: string; created_at: string };
    this.setState({ ...this.state, currentSessionId: row.id, subAgentId: subAgentId || null });

    return { sessionId: row.id, createdAt: row.created_at };
  }

  async getSessions({
    userId,
    organizationId,
    limit = 20,
    offset = 0,
  }: {
    userId: string;
    organizationId: string;
    limit?: number;
    offset?: number;
  }) {
    const db = await this.getDb();

    const result = await db(
      `SELECT id, title, sub_agent_id, model, archived_at, created_at, updated_at
       FROM agent_sessions
       WHERE organization_id = $1 AND user_id = $2 AND archived_at IS NULL
       ORDER BY updated_at DESC
       LIMIT $3 OFFSET $4`,
      [organizationId, userId, limit, offset],
    );

    return { sessions: result.rows || [] };
  }

  async getSessionMessages({
    sessionId,
    organizationId,
    limit = 50,
    offset = 0,
  }: {
    sessionId: string;
    organizationId: string;
    limit?: number;
    offset?: number;
  }) {
    const db = await this.getDb();

    const sessionCheck = await db(
      `SELECT id FROM agent_sessions WHERE id = $1 AND organization_id = $2 LIMIT 1`,
      [sessionId, organizationId],
    );

    if (!sessionCheck.rows?.length) {
      return { messages: [], error: "Session not found" };
    }

    const result = await db(
      `SELECT id, role, content, tool_call_id, tool_name, tool_arguments, tool_result,
              tool_approved_by, tool_approved_at, metadata, created_at
       FROM agent_messages
       WHERE session_id = $1 AND organization_id = $2
       ORDER BY created_at ASC
       LIMIT $3 OFFSET $4`,
      [sessionId, organizationId, limit, offset],
    );

    return { messages: result.rows || [] };
  }

  async chat({
    sessionId,
    message,
    userId,
    organizationId,
    subAgentId,
  }: {
    sessionId?: string;
    message: string;
    userId: string;
    organizationId: string;
    subAgentId?: string;
  }) {
    const db = await this.getDb();
    let currentSessionId = sessionId;

    if (!currentSessionId) {
      const sessionResult = await this.startSession({ userId, organizationId, subAgentId });
      currentSessionId = sessionResult.sessionId;
    }

    const sessionCheck = await db(
      `SELECT id, sub_agent_id FROM agent_sessions
       WHERE id = $1 AND organization_id = $2 AND user_id = $3
       LIMIT 1`,
      [currentSessionId, organizationId, userId],
    );

    if (!sessionCheck.rows?.length) {
      return { error: "Session not found or access denied" };
    }

    const existingRow = sessionCheck.rows[0] as { sub_agent_id: string | null };
    const effectiveSubAgentId = subAgentId || existingRow.sub_agent_id;
    this.setState({ ...this.state, currentSessionId, subAgentId: effectiveSubAgentId });

    await db(
      `INSERT INTO agent_messages (session_id, organization_id, role, content, metadata)
       VALUES ($1, $2, 'user', $3, $4::jsonb)`,
      [currentSessionId, organizationId, message, JSON.stringify({})],
    );

    const tools = buildRegistry();
    const toolDescriptions = tools.map((t) => `- ${t.name}: ${t.description}`).join("\n");

    const systemPrompt = `Você é o assistente clínico unificado da FisioFlow.
Sub-agente ativo: ${effectiveSubAgentId || "general"}.

Ferramentas disponíveis:
${toolDescriptions}

REGRAS:
1. Use as ferramentas quando necessário para buscar informações ou executar ações.
2. Para ações de escrita, SEMPRE solicite aprovação do usuário ANTES de executar.
3. Responda em português brasileiro.
4. Seja conciso e clínico.`;

    const gatewayOptions: AIGatewayCallOptions = {
      prompt: message,
      systemPrompt,
      organizationId,
      userId,
      sessionId: currentSessionId,
      fallbacks: DEFAULT_FALLBACK_CHAIN,
      cacheTtl: 3600,
    };

    let aiResponse: string;
    const toolCalls: Array<{ name: string; arguments: Record<string, unknown> }> = [];

    try {
      const response = await callAIGateway(this.env, gatewayOptions);
      aiResponse = response.content;

      const toolCallMatches = aiResponse.match(/TOOL_CALL:\s*(\{[\s\S]*?\})/g);
      if (toolCallMatches) {
        for (const match of toolCallMatches) {
          try {
            const toolCall = JSON.parse(match.replace("TOOL_CALL:", "").trim());
            if (toolCall && typeof toolCall.name === "string") {
              toolCalls.push(toolCall);
            }
          } catch {
            // ignore parse errors
          }
        }
      }
    } catch (error: any) {
      aiResponse = `Erro ao processar sua solicitação: ${error.message}`;
    }

    for (const toolCall of toolCalls) {
      const tool = tools.find((t) => t.name === toolCall.name);
      if (!tool) continue;

      const requiresApproval = APPROVAL_REQUIRED_TOOLS.has(toolCall.name);

      if (requiresApproval) {
        const argumentsHash = computeArgumentsHash(toolCall.name, toolCall.arguments);
        const idempotencyKey = generateIdempotencyKey(toolCall.name, toolCall.arguments);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

        const tcResult = await db(
          `INSERT INTO agent_tool_calls
             (session_id, organization_id, user_id, tool_name, arguments, arguments_hash, idempotency_key, expires_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)
           ON CONFLICT (organization_id, idempotency_key) DO UPDATE SET updated_at = NOW()
           RETURNING id`,
          [
            currentSessionId,
            organizationId,
            userId,
            toolCall.name,
            JSON.stringify(toolCall.arguments),
            argumentsHash,
            idempotencyKey,
            expiresAt.toISOString(),
          ],
        );

        const tcRow = tcResult.rows?.[0] as { id: string };
        const toolCallId = tcRow.id;

        await db(
          `INSERT INTO agent_messages
             (session_id, organization_id, role, content, tool_call_id, tool_name, tool_arguments, metadata)
           VALUES ($1, $2, 'assistant', $3, $4, $5, $6::jsonb, $7::jsonb)`,
          [
            currentSessionId,
            organizationId,
            `[Ação pendente: ${toolCall.name} - aguardando aprovação]`,
            toolCallId,
            toolCall.name,
            JSON.stringify(toolCall.arguments),
            JSON.stringify({ pendingApproval: true }),
          ],
        );

        this.setState({
          ...this.state,
          pendingToolCall: {
            id: toolCallId,
            toolName: toolCall.name,
            arguments: toolCall.arguments,
            argumentsHash,
            idempotencyKey,
            expiresAt: expiresAt.toISOString(),
          },
        });

        return {
          sessionId: currentSessionId,
          message: `[Aprovação necessária] ${toolCall.name} requer sua aprovação para executar.`,
          pendingApproval: {
            toolCallId,
            toolName: toolCall.name,
            arguments: toolCall.arguments,
            expiresAt: expiresAt.toISOString(),
          },
        };
      } else {
        try {
          const ctx = {
            env: this.env,
            user: { organizationId, id: userId, uid: userId },
            baseUrl: "",
            token: "",
          };
          const result = await tool.execute(ctx, toolCall.arguments);

          await db(
            `INSERT INTO agent_messages
               (session_id, organization_id, role, content, tool_call_id, tool_name, tool_arguments, tool_result, metadata)
             VALUES ($1, $2, 'tool', $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)`,
            [
              currentSessionId,
              organizationId,
              JSON.stringify(result),
              `tc-${Date.now()}`,
              toolCall.name,
              JSON.stringify(toolCall.arguments),
              JSON.stringify(result),
              JSON.stringify({}),
            ],
          );

          aiResponse += `\n\n[Resultado de ${toolCall.name}]: ${JSON.stringify(result)}`;
        } catch (error: any) {
          aiResponse += `\n\n[Erro em ${toolCall.name}]: ${error.message}`;
        }
      }
    }

    if (toolCalls.length === 0 || !toolCalls.some((tc) => APPROVAL_REQUIRED_TOOLS.has(tc.name))) {
      await db(
        `INSERT INTO agent_messages (session_id, organization_id, role, content, metadata)
         VALUES ($1, $2, 'assistant', $3, $4::jsonb)`,
        [currentSessionId, organizationId, aiResponse, JSON.stringify({})],
      );
    }

    await db(
      `UPDATE agent_sessions SET updated_at = NOW() WHERE id = $1`,
      [currentSessionId],
    );

    return { sessionId: currentSessionId, message: aiResponse };
  }

  async approveToolCall({
    toolCallId,
    approved,
    modifiedArgs,
    userId,
    organizationId,
  }: {
    toolCallId: string;
    approved: boolean;
    modifiedArgs?: Record<string, unknown>;
    userId: string;
    organizationId: string;
  }) {
    const db = await this.getDb();

    const tcResult = await db(
      `SELECT * FROM agent_tool_calls WHERE id = $1 AND organization_id = $2 LIMIT 1`,
      [toolCallId, organizationId],
    );

    if (!tcResult.rows?.length) {
      return { error: "Tool call not found" };
    }

    const toolCall = tcResult.rows[0] as { user_id: string; expires_at: string; status: string };

    if (toolCall.user_id === userId) {
      return { error: "Auto-aprovação não permitida" };
    }

    if (new Date(toolCall.expires_at) < new Date()) {
      await db(`UPDATE agent_tool_calls SET status = 'expired', updated_at = NOW() WHERE id = $1`, [toolCallId]);
      return { error: "Aprovação expirada" };
    }

    if (toolCall.status !== "pending" && toolCall.status !== "approved") {
      return { error: `Tool call status is ${toolCall.status}, cannot approve` };
    }

    if (approved) {
      await db(
        `UPDATE agent_tool_calls
         SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW()
         WHERE id = $2`,
        [userId, toolCallId],
      );

      return { status: "approved", toolCallId };
    } else {
      await db(
        `UPDATE agent_tool_calls
         SET status = 'rejected', rejection_reason = 'Rejeitado pelo aprovador', updated_at = NOW()
         WHERE id = $1`,
        [toolCallId],
      );

      this.setState({ ...this.state, pendingToolCall: null });
      return { status: "rejected", toolCallId };
    }
  }

  async executeApprovedToolCall({
    toolCallId,
    userId,
    organizationId,
  }: {
    toolCallId: string;
    userId: string;
    organizationId: string;
  }) {
    const db = await this.getDb();

    const claimResult = await db(
      `UPDATE agent_tool_calls
       SET status = 'executing', updated_at = NOW()
       WHERE id = $1
         AND organization_id = $2
         AND status = 'approved'
         AND user_id != $3
       RETURNING *`,
      [toolCallId, organizationId, userId],
    );

    if (!claimResult.rows?.length) {
      return { error: "Tool call not available for execution" };
    }

    const toolCall = claimResult.rows[0] as {
      id: string;
      session_id: string;
      tool_name: string;
      arguments: Record<string, unknown>;
      approved_by: string;
      approved_at: string;
    };

    const tools = buildRegistry();
    const tool = tools.find((t) => t.name === toolCall.tool_name);

    if (!tool) {
      await db(
        `UPDATE agent_tool_calls
         SET status = 'execution_failed', error = 'Tool not found', updated_at = NOW()
         WHERE id = $1`,
        [toolCallId],
      );
      return { error: "Tool not found" };
    }

    try {
      const ctx = {
        env: this.env,
        user: { organizationId, id: userId, uid: userId },
        baseUrl: "",
        token: "",
      };
      const result = await tool.execute(ctx, toolCall.arguments);

      await db(
        `UPDATE agent_tool_calls
         SET status = 'executed', result = $1::jsonb, executed_at = NOW(), updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(result), toolCallId],
      );

      await db(
        `INSERT INTO agent_messages
           (session_id, organization_id, role, content, tool_call_id, tool_name, tool_arguments, tool_result, tool_approved_by, tool_approved_at, metadata)
         VALUES ($1, $2, 'tool', $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10::jsonb)`,
        [
          toolCall.session_id,
          organizationId,
          JSON.stringify(result),
          toolCallId,
          toolCall.tool_name,
          JSON.stringify(toolCall.arguments),
          JSON.stringify(result),
          toolCall.approved_by,
          toolCall.approved_at,
          JSON.stringify({ executed: true }),
        ],
      );

      this.setState({ ...this.state, pendingToolCall: null });
      return { status: "executed", result, toolCallId };
    } catch (error: any) {
      await db(
        `UPDATE agent_tool_calls
         SET status = 'execution_failed', error = $1, updated_at = NOW()
         WHERE id = $2`,
        [error.message, toolCallId],
      );
      return { error: error.message, status: "execution_failed" };
    }
  }

  async routeAgentRequest({
    message,
  }: {
    message: string;
  }) {
    const intents = [
      { id: "wiki", keywords: ["wiki", "protocolo", "artigo", "conhecimento", "buscar"] },
      { id: "clinical", keywords: ["paciente", "evolução", "prontuário", "exame", "agenda", "prescrever"] },
      { id: "patient", keywords: ["meu exercício", "minha consulta", "meu tratamento", "portal"] },
      { id: "external", keywords: ["convênio", "nfse", "portal externo", "autorização", "laboratório"] },
      { id: "help", keywords: ["ajuda", "como usar", "tutorial", "plataforma"] },
      { id: "supervisor", keywords: ["dashboard", "indicadores", "supervisor", "gestão", "relatório"] },
    ];

    const lowerMessage = message.toLowerCase();
    let bestMatch = "clinical";
    let maxScore = 0;
    let bestIntent = intents[0];

    for (const intent of intents) {
      const score = intent.keywords.filter((k) => lowerMessage.includes(k)).length;
      if (score > maxScore) {
        maxScore = score;
        bestMatch = intent.id;
        bestIntent = intent;
      }
    }

    this.setState({ ...this.state, subAgentId: bestMatch });

    return {
      subAgentId: bestMatch,
      handoffMessage: `Roteado para ${bestMatch} (confiança: ${maxScore}/${bestIntent.keywords.length})`,
    };
  }
}