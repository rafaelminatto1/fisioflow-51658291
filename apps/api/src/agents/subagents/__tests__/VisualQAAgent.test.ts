import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMock = vi.hoisted(() => vi.fn());

vi.mock("../../../lib/db", () => ({
  getRawSql: vi.fn(async () => dbMock),
}));

const fakeEnv = { ENVIRONMENT: "test" } as any;

const TEST_ORG_ID = "org-visual-qa";

function parseInsert(sql: string): { kind: "run" | "finding"; params: unknown[] } {
  if (/INSERT INTO qa_audit_runs/i.test(sql)) {
    return { kind: "run", params: [] };
  }
  if (/INSERT INTO qa_audit_findings/i.test(sql)) {
    return { kind: "finding", params: [] };
  }
  if (/UPDATE qa_audit_runs/i.test(sql)) {
    return { kind: "run", params: [] };
  }
  throw new Error(`unexpected query: ${sql}`);
}

beforeEach(() => {
  dbMock.mockReset();
});

describe("VisualQAAgent", () => {
  it("startAudit cria qa_audit_runs e retorna runId", async () => {
    const captured: { sql: string; params: unknown[] }[] = [];
    dbMock.mockImplementation(async (text: string, params: unknown[] = []) => {
      captured.push({ sql: text, params });
      if (/INSERT INTO qa_audit_runs/i.test(text)) {
        return { rows: [{ id: "run-abc" }], rowCount: 1 };
      }
      throw new Error(`unexpected: ${text}`);
    });

    const { VisualQAAgent } = await import("../VisualQAAgent");
    const agent = new VisualQAAgent(fakeEnv, TEST_ORG_ID);

    const result = await agent.startAudit({
      commitSha: "abc123",
      deployUrl: "https://staging.moocafisio.com.br",
    });

    expect(result.runId).toBe("run-abc");
    expect(captured).toHaveLength(1);
    expect(captured[0].sql).toMatch(/INSERT INTO qa_audit_runs/);
    // organization_id, trigger_source, commit_sha, deploy_url, environment
    expect(captured[0].params[0]).toBe(TEST_ORG_ID);
    expect(captured[0].params[2]).toBe("abc123");
    expect(captured[0].params[3]).toBe("https://staging.moocafisio.com.br");
  });

  it("collectFindings persiste qa_audit_findings", async () => {
    const captured: { sql: string; params: unknown[] }[] = [];
    dbMock.mockImplementation(async (text: string, params: unknown[] = []) => {
      captured.push({ sql: text, params });
      if (/INSERT INTO qa_audit_findings/i.test(text)) {
        return { rows: [{ id: "finding-xyz" }], rowCount: 1 };
      }
      throw new Error(`unexpected: ${text}`);
    });

    const { VisualQAAgent } = await import("../VisualQAAgent");
    const agent = new VisualQAAgent(fakeEnv, TEST_ORG_ID);

    const result = await agent.collectFindings({
      runId: "run-abc",
      route: "/agenda",
      type: "a11y_violation",
      severity: "major",
      description: "Botão sem label acessível",
    });

    expect(result.findingId).toBe("finding-xyz");
    expect(captured).toHaveLength(1);
    expect(captured[0].sql).toMatch(/INSERT INTO qa_audit_findings/);
    // params: run_id, organization_id, route, finding_type, severity, description
    expect(captured[0].params[0]).toBe("run-abc");
    expect(captured[0].params[1]).toBe(TEST_ORG_ID);
    expect(captured[0].params[2]).toBe("/agenda");
    expect(captured[0].params[3]).toBe("a11y_violation");
    expect(captured[0].params[4]).toBe("major");
    expect(captured[0].params[5]).toBe("Botão sem label acessível");
  });

  it("completeAudit atualiza o status do run", async () => {
    const captured: { sql: string; params: unknown[] }[] = [];
    dbMock.mockImplementation(async (text: string, params: unknown[] = []) => {
      captured.push({ sql: text, params });
      if (/UPDATE qa_audit_runs/i.test(text)) {
        return { rows: [{ id: "run-abc", status: params[0] }], rowCount: 1 };
      }
      throw new Error(`unexpected: ${text}`);
    });

    const { VisualQAAgent } = await import("../VisualQAAgent");
    const agent = new VisualQAAgent(fakeEnv, TEST_ORG_ID);

    await agent.completeAudit({ runId: "run-abc", status: "failed" });

    expect(captured).toHaveLength(1);
    expect(captured[0].sql).toMatch(/UPDATE qa_audit_runs/);
    expect(captured[0].sql).toMatch(/completed_at\s*=\s*NOW\(\)/i);
    // params: status, summary (jsonb), run_id, organization_id
    expect(captured[0].params[0]).toBe("failed");
    expect(captured[0].params[2]).toBe("run-abc");
    expect(captured[0].params[3]).toBe(TEST_ORG_ID);
  });
});