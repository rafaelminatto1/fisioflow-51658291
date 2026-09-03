import { beforeEach, describe, expect, it, vi } from "vitest";

type QueryResult = { rows: unknown[]; rowCount: number };
type QueryFn = (text: string, params?: unknown[]) => Promise<QueryResult>;

const mocks = vi.hoisted(() => ({
  // getRawSql(env) returns a callable DbQuery
  getRawSql: vi.fn<(env?: unknown) => Promise<QueryFn>>(async () => async () => ({
    rows: [],
    rowCount: 0,
  })),
}));

vi.mock("../../lib/db", () => ({
  getRawSql: mocks.getRawSql,
}));

vi.mock("../../lib/auth", () => ({
  requireAuth: async (_c: any, next: any) => await next(),
}));

const memberUser = {
  uid: "user-1",
  email: "qa@example.com",
  organizationId: "org-qa",
  role: "fisioterapeuta",
};

async function buildApp(env: Record<string, unknown> = {}) {
  const { Hono } = await import("hono");
  const { visualQARoutes } = await import("../visualQA");
  const app = new Hono<any>();
  app.use("*", async (c, next) => {
    c.set("user", memberUser);
    await next();
  });
  app.route("/api/visual-qa", visualQARoutes);
  return { app, env };
}

beforeEach(() => {
  mocks.getRawSql.mockReset();
  // Default empty result
  mocks.getRawSql.mockImplementation(async () => async () => ({ rows: [], rowCount: 0 }));
});

describe("visualQA routes", () => {
  it("GET /runs retorna runs paginados com findings_count", async () => {
    mocks.getRawSql.mockImplementationOnce(
      async () => async () =>
        ({
          rows: [
            {
              id: "run-1",
              trigger_source: "deploy",
              commit_sha: "abc",
              deploy_url: "https://staging",
              environment: "staging",
              status: "running",
              started_at: "2026-09-01T00:00:00.000Z",
              completed_at: null,
              findings_count: 3,
            },
          ],
          rowCount: 1,
        }) as unknown as QueryResult,
    );
    const { app, env } = await buildApp();

    const res = await app.request(
      "/api/visual-qa/runs?limit=20&offset=0",
      {},
      env as any,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { runs: Array<Record<string, unknown>> } };
    expect(Array.isArray(body.data.runs)).toBe(true);
    expect(body.data.runs[0]).toMatchObject({
      id: "run-1",
      status: "running",
      findings_count: 3,
    });
  });

  it("GET /runs/:runId/findings retorna findings ordenados por severidade", async () => {
    mocks.getRawSql.mockImplementationOnce(
      async () => async () =>
        ({
          rows: [
            {
              id: "finding-1",
              run_id: "run-1",
              route: "/agenda",
              finding_type: "a11y_violation",
              severity: "critical",
              description: "Botão sem label",
              detected_at: "2026-09-01T00:00:00.000Z",
            },
          ],
          rowCount: 1,
        }) as unknown as QueryResult,
    );
    const { app, env } = await buildApp();

    const res = await app.request("/api/visual-qa/runs/run-1/findings", {}, env as any);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { findings: Array<Record<string, unknown>> } };
    expect(body.data.findings).toHaveLength(1);
    expect(body.data.findings[0].severity).toBe("critical");
  });

  it("POST /trigger retorna 401 quando X-Internal-Token ausente", async () => {
    const { app, env } = await buildApp({ INTERNAL_TRIGGER_TOKEN: "expected-token" });

    const res = await app.request(
      "/api/visual-qa/trigger",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deployUrl: "https://staging.moocafisio.com.br" }),
      },
      env as any,
    );
    expect(res.status).toBe(401);
  });
});