import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  draftProtocol: vi.fn(),
}));

vi.mock("../../agents/subagents/ProtocolDraftAgent", () => ({
  ProtocolDraftAgent: class {
    setOrgId = vi.fn(async ({ orgId }: { orgId: string }) => ({
      ok: true,
      orgId,
    }));
    draftProtocol = mocks.draftProtocol;
    saveProtocolDraft = vi.fn(async (args: { draftId: string }) => ({
      ok: true,
      draftId: args.draftId,
      recordedAt: "2026-09-03T00:00:00.000Z",
      persisted: false,
      note: "no persistence in Fase 6",
    }));
  },
}));

vi.mock("../../lib/auth", () => ({
  requireAuth: async (_c: any, next: any) => await next(),
  verifyToken: async () => ({
    uid: "user-1",
    organizationId: "00000000-0000-0000-0000-000000000001",
    role: "fisioterapeuta",
  }),
}));

vi.mock("../../lib/db", () => ({
  getRawSql: vi.fn(() => async () => ({ rows: [], rowCount: 0 })),
}));

import { Hono } from "hono";

async function buildApp() {
  const { default: evidenceToProtocolRoutes } = await import(
    "../evidenceToProtocol"
  );
  const app = new Hono<any>();
  app.use("*", async (c: any, next: any) => {
    c.set("user", {
      uid: "user-1",
      organizationId: "00000000-0000-0000-0000-000000000001",
      role: "fisioterapeuta",
    });
    await next();
  });
  app.route("/api/evidence-to-protocol", evidenceToProtocolRoutes);
  return app;
}

const ARTICLE_ID = "11111111-1111-4111-8111-111111111111";

describe("evidenceToProtocol — POST /api/evidence-to-protocol/articles/:articleId/transform", () => {
  beforeEach(() => {
    mocks.draftProtocol.mockReset();
  });

  it("valida articleId UUID, chama ProtocolDraftAgent.draftProtocol e retorna {draftId, draft}", async () => {
    const draftId = "22222222-2222-2222-2222-222222222222";
    const draft = {
      name: "Protocolo A",
      description: "Gerado a partir do artigo",
      sections: [
        { title: "Introdução", content: "Conteúdo da introdução", order: 1 },
        { title: "Conclusão", content: "Conteúdo da conclusão", order: 2 },
      ],
    };
    mocks.draftProtocol.mockResolvedValueOnce({
      draftId,
      articleId: ARTICLE_ID,
      userId: "user-1",
      draft,
      generatedAt: "2026-09-03T00:00:00.000Z",
    });

    const app = await buildApp();
    const res = await app.request(
      `/api/evidence-to-protocol/articles/${ARTICLE_ID}/transform`,
      { method: "POST" },
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      draftId: string;
      draft: typeof draft;
    };
    expect(body.draftId).toBe(draftId);
    expect(body.draft).toEqual(draft);
    expect(mocks.draftProtocol).toHaveBeenCalledTimes(1);
    expect(mocks.draftProtocol).toHaveBeenCalledWith({
      articleId: ARTICLE_ID,
      userId: "user-1",
    });
  });
});