import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildRegistry } from "../tools";

const mockRawSql = vi.fn();

vi.mock("../../lib/db", () => ({
  getRawSql: vi.fn(() => mockRawSql),
}));

vi.mock("../../lib/cloudflareAiSearch", () => ({
  searchAiSearch: vi.fn(async (_env: any, params: any) => {
    if (params.query?.includes("LCA")) {
      return {
        sources: [
          {
            id: "ai-search-1",
            filename: "wiki/lca-retorno.md",
            content: "Trilha completa de retorno ao esporte após LCA.",
            metadata: { title: "Trilha: LCA e Retorno ao Esporte", source: "wiki_pages" },
            score: 0.95,
          },
        ],
      };
    }
    return { sources: [] };
  }),
}));

describe("search_clinical_knowledge tool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extracts keywords and retrieves protocols with phases and wiki pages", async () => {
    const registry = buildRegistry();
    const tool = registry.find((t) => t.name === "search_clinical_knowledge");
    expect(tool).toBeDefined();

    mockRawSql.mockImplementation((query: string) => {
      if (query.includes("FROM wiki_pages")) {
        return Promise.resolve({
          rows: [
            {
              id: "wiki-1",
              title: "Protocolo Prático: LCA e Retorno ao Esporte",
              source: "wiki_pages",
              content: "Critérios de progressão clínica e testes de alta para LCA.",
              rank: 100,
            },
          ],
        });
      }
      if (query.includes("FROM exercise_protocols")) {
        return Promise.resolve({
          rows: [
            {
              id: "proto-1",
              title: "Protocolo de Reabilitação Pós-Cirurgia de LCA",
              condition_name: "Reconstrução de LCA",
              description: "Protocolo acelerado baseado em evidência.",
              objectives: "Ganho de ADM e força.",
              phases: [
                {
                  name: "Fase 1 — Inflamatória",
                  weekStart: 1,
                  weekEnd: 2,
                  goals: ["Extensão completa", "Ativação de quadríceps"],
                  precautions: ["Sem flexão > 90°"],
                },
                {
                  name: "Fase 2 — Fortalecimento",
                  weekStart: 3,
                  weekEnd: 6,
                  goals: ["Flexão 120°", "Marcha sem apoio"],
                  precautions: ["Sem impacto"],
                },
              ],
              milestones: [
                { week: 2, title: "Extensão Completa 0°", criteria: ["SLR sem lag"] },
              ],
              progression_criteria: [
                { phase: "Fase 1 → 2", criteria: ["Sem derrame", "Extensão 0°"] },
              ],
              contraindications: "Infecção ativa",
              source: "exercise_protocols",
              rank: 100,
            },
          ],
        });
      }
      return Promise.resolve({ rows: [] });
    });

    const ctx = {
      env: { AI_SEARCH: {} } as any,
      user: { id: "u1", organizationId: "org-test-1", role: "admin" } as any,
      token: "test-token",
      baseUrl: "https://api.test",
    };

    const result = (await tool!.execute(ctx, {
      q: "[Filtro: Protocolos Clínicos] Protocolo LCA (Semanas 1-4)",
      limit: 5,
    })) as {
      count: number;
      query_used: string;
      sources: Array<{ title: string; source: string; content: string }>;
    };

    expect(result.count).toBeGreaterThanOrEqual(2);
    expect(result.query_used).toContain("LCA");

    const titles = result.sources.map((s) => s.title);
    expect(titles).toContain("Protocolo de Reabilitação Pós-Cirurgia de LCA");
    expect(titles).toContain("Protocolo Prático: LCA e Retorno ao Esporte");

    const lcaProto = result.sources.find((s) => s.title === "Protocolo de Reabilitação Pós-Cirurgia de LCA");
    expect(lcaProto?.content).toContain("Semanas 1 a 2");
    expect(lcaProto?.content).toContain("Extensão completa");
    expect(lcaProto?.content).toContain("Semanas 3 a 6");
    expect(lcaProto?.content).toContain("Semana 2");
  });
});
