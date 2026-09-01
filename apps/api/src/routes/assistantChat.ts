import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { callAI } from "../lib/ai/callAI";
import { buildRegistry } from "../agents/tools";
import { searchAiSearch } from "../lib/cloudflareAiSearch";
import { getRawSql } from "../lib/db";
import { toolPolicy } from "../agents/policies/toolPolicy";
import { contextPolicy } from "../agents/policies/contextPolicy";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const ChatBody = z.object({
  message: z.string().min(1),
  context: z.record(z.string(), z.unknown()).optional(),
  model: z.enum(["llama_3_1_8b", "llama_3_3_70b", "deepseek_r1"]).optional(),
});

/**
 * /api/assistant/chat — Assistente unificado com políticas de segurança
 * - Contexto da Wiki/protocolos via AI Search (retrieval-only)
 * - Contexto clínico read-only via Neon com RLS
 * - Para ações mutáveis, retorna aprovação solicitada
 * - Toda inferência passa pelo AI Gateway (callAI)
 */
app.post("/chat", requireAuth, async (c) => {
  const body = ChatBody.parse(await c.req.json());
  const user = c.get("user");
  const orgId = user.organizationId;
  const userId = user.uid;

  const text = body.message.trim();
  if (text.length < 2) {
    return c.json({ reply: "Pode detalhar a pergunta?", sources: [] });
  }

  try {
    // 1. Recuperação de conhecimento (Wiki/Protocolos/Artigos) via AI Search
    let knowledgeContext = "";
    let sources: Array<{ title: string; slug: string; source: string }> = [];

    if (c.env.AI_SEARCH) {
      try {
        const result = await searchAiSearch(c.env, {
          organizationId: orgId,
          query: text,
          maxNumResults: 4,
          retrievalType: "hybrid",
          rerank: true,
        });

        knowledgeContext = result.sources
          .map((s) => s.content)
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 6000);

        sources = result.sources.map((s) => ({
          title: String(s.metadata?.title ?? s.filename ?? ""),
          slug: String(s.metadata?.slug ?? ""),
          source: String(s.metadata?.source ?? "kb"),
        }));
      } catch (e) {
        console.warn("[AssistantChat] AI Search retrieval failed:", e);
      }
    }

    // 2. Contexto clínico read-only via Neon com RLS (apenas leitura)
    let clinicalContext = "";
    try {
      const sql = getRawSql(c.env, "read");

      // Busca sessões recentes e evoluções (read-only com RLS garantindo escopo de org)
      const recentActivity = await sql`
        WITH recent_sessions AS (
          SELECT s.date, s.observacao, p.full_name AS patient_name
          FROM sessions s
          JOIN patients p ON p.id = s.patient_id
          WHERE s.organization_id = ${orgId}
            AND s.date >= CURRENT_DATE - INTERVAL '30 days'
          ORDER BY s.date DESC
          LIMIT 3
        )
        SELECT json_agg(
          json_build_object(
            'date', date,
            'observacao', observacao,
            'patient_name', patient_name
          )
        ) AS activity
        FROM recent_sessions
      `;

      if (recentActivity.rows?.[0]?.activity) {
        clinicalContext = `
CONTEXTO CLÍNICO (atividade recente da clínica):
${JSON.stringify(recentActivity.rows[0].activity, null, 2)}
        `;
      }
    } catch (e) {
      console.warn("[AssistantChat] Clinical context fetch failed:", e);
    }

    // 3. Prepara o contexto completo
    const contextParts = [
      knowledgeContext && `CONHECIMENTO (Wiki/Protocolos/Artigos):\n${knowledgeContext}`,
      clinicalContext && clinicalContext.trim(),
    ].filter(Boolean);

    const fullContext = contextParts.join("\n\n");

    // 4. Gera a resposta via AI Gateway (callAI)
    const prompt = `
Você é o FisioFlow Assistant, assistente de IA unificado da clínica.
Responda em português do Brasil, direto ao ponto, baseado em evidências.

DIRETRIZES:
1. NUNCA invente diagnósticos, doses ou procedimentos
2. SEMPRE cite fontes quando usar conhecimento externo
3. Para ações que modificam dados, SOLICITE APROVAÇÃO (descreva a consequência)
4. Mantenha foco em contexto clínico, operacional e de conhecimento

${fullContext ? `CONTEXTO DISPONÍVEL:\n${fullContext}\n` : "Sem contexto adicional."}

PERGUNTA: ${text}
`;

    const result = await callAI(c.env, {
      task: "assistant-chat",
      prompt,
      organizationId: orgId,
      ...(body.model && { model: body.model }),
    });

    return c.json({
      answer: result.content,
      sources,
      generatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("[AssistantChat] Error:", error);
    return c.json(
      { error: "Falha interna do assistente", details: error.message },
      500
    );
  }
});

/**
 * /api/assistant/tools — Lista de ferramentas disponíveis para o usuário
 * Útil para o frontend saber quais ações o assistente pode oferecer
 */
app.get("/tools", requireAuth, async (c) => {
  const user = c.get("user");
  const tools = buildRegistry();

  // Filtra ferramentas baseadas nas policies (menor privilégio)
  // Para simplificar, retornamos todas as ferramentas de leitura
  // e indicamos quais requerem aprovação
  const toolsWithApprovalInfo = tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    requiresApproval: toolPolicy.requiresApproval(
      tool.name,
      {},
      user.organizationId,
      user.uid
    ),
  }));

  return c.json({ tools: toolsWithApprovalInfo });
});

/**
 * /api/assistant/approval/:id — Consulta status de uma aprovação
 * Implementação futura: quando integrado com Durable Object
 */
app.get("/approval/:id", requireAuth, async (c) => {
  const approvalId = c.req.param("id");
  return c.json({
    approvalId,
    status: "pending",
    message: "Funcionalidade de aprovação em implementação.",
  });
});

export default app;