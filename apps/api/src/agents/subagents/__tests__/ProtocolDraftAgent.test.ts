import { beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.fn();

vi.mock("../../../lib/db", () => ({
  getRawSql: vi.fn(() => ((text: string, params?: unknown[]) => mockQuery(text, params))),
}));

import { ProtocolDraftAgent } from "../ProtocolDraftAgent";

const ARTICLE_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "user-1";
const ENV = {} as any;

describe("ProtocolDraftAgent", () => {
  let agent: ProtocolDraftAgent;

  beforeEach(() => {
    mockQuery.mockReset();
    agent = new ProtocolDraftAgent(ENV);
  });

  it("setOrgId persiste orgId no state e aceita UUID válido", async () => {
    const result = await agent.setOrgId({ orgId: "org-abc-123" });
    expect(result).toEqual({ ok: true, orgId: "org-abc-123" });
    expect(agent.getState().orgId).toBe("org-abc-123");
  });

  it("draftProtocol lê o artigo e retorna draft com name, description e sections", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: ARTICLE_ID,
          title: "Efetividade do exercício terapêutico em dor lombar crônica",
          description: "Revisão sistemática sobre exercício para lombalgia",
          content_md:
            "# Introdução\nA lombalgia crônica é prevalente.\n\n## Métodos\nRevisão sistemática.\n\n## Resultados\nMelhora significativa da dor.\n\n## Conclusão\nExercício é efetivo.",
          kind: "pdf",
        },
      ],
      rowCount: 1,
    });

    const out = await agent.draftProtocol({
      articleId: ARTICLE_ID,
      userId: USER_ID,
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const sqlArg = String(mockQuery.mock.calls[0][0]);
    expect(sqlArg).toMatch(/articles/);
    expect(sqlArg.toLowerCase()).toContain("where");

    expect(out.draft.name).toBe(
      "Efetividade do exercício terapêutico em dor lombar crônica"
    );
    expect(out.draft.description).toBe(
      "Revisão sistemática sobre exercício para lombalgia"
    );
    expect(Array.isArray(out.draft.sections)).toBe(true);
    expect(out.draft.sections.length).toBeGreaterThanOrEqual(2);

    const headings = out.draft.sections.map((s) => s.title);
    expect(headings).toContain("Introdução");
    expect(headings).toContain("Conclusão");

    for (const section of out.draft.sections) {
      expect(typeof section.title).toBe("string");
      expect(typeof section.content).toBe("string");
    }

    expect(out.draftId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    expect(out.articleId).toBe(ARTICLE_ID);
    expect(out.userId).toBe(USER_ID);
  });
});