import { beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.fn();
const mockTransaction = vi.fn();

vi.mock("../../lib/db", () => ({
  createPool: vi.fn(() => ({ query: mockQuery, transaction: mockTransaction })),
}));

vi.mock("../../lib/auth", () => ({
  requireAuth: vi.fn(async (c: any, next: any) => {
    c.set("user", {
      uid: "user-test",
      organizationId: "11111111-1111-4111-8111-111111111111",
      role: "admin",
      email: "test@example.com",
    });
    await next();
  }),
}));

const SOURCE_COLUMN = "22222222-2222-4222-8222-222222222222";
const TARGET_COLUMN = "33333333-3333-4333-8333-333333333333";
const BOARD_ID = "44444444-4444-4444-8444-444444444444";

async function buildApp() {
  const { Hono } = await import("hono");
  const { boardsRoutes } = await import("../boards");
  const app = new Hono<any>();
  app.route("/api/boards", boardsRoutes);
  return app;
}

function deleteColumn(targetColumnId?: string) {
  const query = targetColumnId ? `?targetColumnId=${targetColumnId}` : "";
  return new Request(`http://localhost/api/boards/columns/${SOURCE_COLUMN}${query}`, {
    method: "DELETE",
    headers: { Authorization: "Bearer fake-token" },
  });
}

function reorderColumns(updates: Array<{ id: string; order_index: number }>) {
  return new Request("http://localhost/api/boards/columns/reorder", {
    method: "POST",
    headers: {
      Authorization: "Bearer fake-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ updates }),
  });
}

function createColumn(body: Record<string, unknown>) {
  return new Request(`http://localhost/api/boards/${BOARD_ID}/columns`, {
    method: "POST",
    headers: {
      Authorization: "Bearer fake-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

const BASE_ENV = { HYPERDRIVE: {}, ALLOWED_ORIGINS: "*", ENVIRONMENT: "development" };

describe("DELETE /api/boards/columns/:colId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockResolvedValue([]);
  });

  it("returns 404 without mutating when the source column is inaccessible", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] });
    const response = await (await buildApp()).fetch(deleteColumn(), BASE_ENV as any);

    expect(response.status).toBe(404);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("refuses to orphan tasks when no destination is supplied", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ board_id: BOARD_ID, task_count: 2 }] });
    const response = await (await buildApp()).fetch(deleteColumn(), BASE_ENV as any);
    const body = (await response.json()) as any;

    expect(response.status).toBe(409);
    expect(body.code).toBe("COLUMN_NOT_EMPTY");
    expect(body.task_count).toBe(2);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects a destination outside the source board or tenant", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ board_id: BOARD_ID, task_count: 2 }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await (await buildApp()).fetch(
      deleteColumn(TARGET_COLUMN),
      BASE_ENV as any,
    );

    expect(response.status).toBe(404);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("moves tasks and deletes the column in one tenant-scoped transaction", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ board_id: BOARD_ID, task_count: 2 }] })
      .mockResolvedValueOnce({ rows: [{ id: TARGET_COLUMN }] });
    const response = await (await buildApp()).fetch(
      deleteColumn(TARGET_COLUMN),
      BASE_ENV as any,
    );
    const body = (await response.json()) as any;

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true, moved_tasks: 2 });
    expect(mockTransaction).toHaveBeenCalledOnce();

    const statements = mockTransaction.mock.calls[0][0] as Array<{
      text: string;
      values: unknown[];
    }>;
    expect(statements).toHaveLength(2);
    expect(statements[0].text).toContain("organization_id = $4");
    expect(statements[0].values).toEqual([
      TARGET_COLUMN,
      SOURCE_COLUMN,
      BOARD_ID,
      "11111111-1111-4111-8111-111111111111",
    ]);
    expect(statements[1].text).toContain("b.organization_id = $2");
  });

  it("deletes an empty column without issuing an unscoped task update", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ board_id: BOARD_ID, task_count: 0 }] });
    const response = await (await buildApp()).fetch(deleteColumn(), BASE_ENV as any);

    expect(response.status).toBe(200);
    const statements = mockTransaction.mock.calls[0][0] as Array<{ text: string }>;
    expect(statements).toHaveLength(1);
    expect(statements[0].text).toContain("DELETE FROM board_columns");
  });
});

describe("DELETE /api/boards/:id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 404 when the board is absent, inaccessible, or already archived", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    const request = new Request(`http://localhost/api/boards/${BOARD_ID}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer fake-token" },
    });
    const response = await (await buildApp()).fetch(request, BASE_ENV as any);

    expect(response.status).toBe(404);
  });

  it("confirms archive only when a tenant-scoped board changed", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: BOARD_ID }], rowCount: 1 });
    const request = new Request(`http://localhost/api/boards/${BOARD_ID}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer fake-token" },
    });
    const response = await (await buildApp()).fetch(request, BASE_ENV as any);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mockQuery.mock.calls[0][0]).toContain("organization_id = $2");
  });
});

describe("POST /api/boards/columns/reorder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockResolvedValue([]);
  });

  it("rejects malformed or duplicate updates before querying the database", async () => {
    const response = await (await buildApp()).fetch(
      reorderColumns([
        { id: SOURCE_COLUMN, order_index: 0 },
        { id: SOURCE_COLUMN, order_index: 1 },
      ]),
      BASE_ENV as any,
    );

    expect(response.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects inaccessible columns without applying a partial reorder", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: SOURCE_COLUMN, board_id: BOARD_ID }] });
    const response = await (await buildApp()).fetch(
      reorderColumns([
        { id: SOURCE_COLUMN, order_index: 0 },
        { id: TARGET_COLUMN, order_index: 1 },
      ]),
      BASE_ENV as any,
    );

    expect(response.status).toBe(404);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects columns from different boards", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        { id: SOURCE_COLUMN, board_id: BOARD_ID },
        { id: TARGET_COLUMN, board_id: "55555555-5555-4555-8555-555555555555" },
      ],
    });
    const response = await (await buildApp()).fetch(
      reorderColumns([
        { id: SOURCE_COLUMN, order_index: 0 },
        { id: TARGET_COLUMN, order_index: 1 },
      ]),
      BASE_ENV as any,
    );

    expect(response.status).toBe(409);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("reorders accessible columns from one board atomically", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        { id: SOURCE_COLUMN, board_id: BOARD_ID },
        { id: TARGET_COLUMN, board_id: BOARD_ID },
      ],
    });
    const response = await (await buildApp()).fetch(
      reorderColumns([
        { id: SOURCE_COLUMN, order_index: 1 },
        { id: TARGET_COLUMN, order_index: 0 },
      ]),
      BASE_ENV as any,
    );

    expect(response.status).toBe(200);
    expect(mockTransaction).toHaveBeenCalledOnce();
    expect(mockTransaction.mock.calls[0][0]).toHaveLength(2);
  });
});

describe("POST /api/boards/:id/columns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an invalid column without checking or mutating the board", async () => {
    const response = await (await buildApp()).fetch(
      createColumn({ name: "   ", wip_limit: 0 }),
      BASE_ENV as any,
    );

    expect(response.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("normalizes a valid column and assigns the server-side next position", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: BOARD_ID }] })
      .mockResolvedValueOnce({ rows: [{ next_idx: 4 }] })
      .mockResolvedValueOnce({
        rows: [{ id: SOURCE_COLUMN, board_id: BOARD_ID, name: "Reavaliação", order_index: 4 }],
      });
    const response = await (await buildApp()).fetch(
      createColumn({ name: "  Reavaliação  ", order_index: 99 }),
      BASE_ENV as any,
    );

    expect(response.status).toBe(201);
    expect(mockQuery.mock.calls[2][1]).toEqual([
      BOARD_ID,
      "Reavaliação",
      "#E2E8F0",
      null,
      4,
    ]);
  });
});
