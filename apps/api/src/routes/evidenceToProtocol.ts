/**
 * Evidence-to-Protocol (R4b Fase 6)
 *
 * POST /api/evidence-to-protocol/articles/:articleId/transform
 *
 * Recebe um articleId (UUID) e delega ao ProtocolDraftAgent para gerar um
 * rascunho de protocolo clínico estruturado a partir do artigo (tabela
 * `articles`). Persistência virá em fase posterior.
 */

import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../types/env";
import type { AuthVariables } from "../lib/auth";
import { requireAuth } from "../lib/auth";
import {
  ProtocolDraftAgent,
  type ProtocolDraft,
} from "../agents/subagents/ProtocolDraftAgent";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const TransformParamsSchema = z.object({
  articleId: z.string().uuid(),
});

app.post("/articles/:articleId/transform", requireAuth, async (c) => {
  const user = c.get("user");
  const parsed = TransformParamsSchema.safeParse({
    articleId: c.req.param("articleId"),
  });
  if (!parsed.success) {
    return c.json(
      { error: "articleId inválido", details: parsed.error.format() },
      400,
    );
  }

  const agent = new ProtocolDraftAgent(c.env);
  if (user?.organizationId) {
    await agent.setOrgId({ orgId: user.organizationId });
  }

  const result = await agent.draftProtocol({
    articleId: parsed.data.articleId,
    userId: user.uid,
  });

  const responseBody: {
    draftId: string;
    draft: ProtocolDraft;
    articleId: string;
    generatedAt: string;
  } = {
    draftId: result.draftId,
    draft: result.draft,
    articleId: result.articleId,
    generatedAt: result.generatedAt,
  };

  return c.json(responseBody);
});

export default app;
export { app as evidenceToProtocolRoutes };