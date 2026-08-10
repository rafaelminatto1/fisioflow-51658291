import { describe, it, expect, vi, beforeEach } from "vitest";

const mockQuery = vi.fn();
const mockTransaction = vi.fn();
vi.mock("../../lib/db", () => ({
  createPool: vi.fn(() => ({ query: mockQuery, transaction: mockTransaction })),
}));

let mockUserRole = "fisioterapeuta";
let mockUserId = "user-fisio-001";

vi.mock("../../lib/auth", () => ({
  requireAuth: vi.fn(async (c: any, next: any) => {
    c.set("user", {
      uid: mockUserId,
      organizationId: "org-test-001",
      role: mockUserRole,
      email: "test@example.com",
    });
    await next();
  }),
}));

async function buildApp() {
  const { Hono } = await import("hono");
  const { tarefasRoutes } = await import("../tarefas");
  const app = new Hono<any>();
  app.route("/api/tarefas", tarefasRoutes);
  return app;
}

function makeRequest(method: string, path: string, body?: unknown) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: "Bearer fake-token" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

const BASE_ENV = { HYPERDRIVE: {}, ALLOWED_ORIGINS: "*", ENVIRONMENT: "development" };

describe("GET /api/tarefas — visibilidade por role", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserRole = "fisioterapeuta";
    mockUserId = "user-fisio-001";
  });

  it("fisioterapeuta vê todas as tarefas da organização", async () => {
    const tasks = [
      { id: "t1", titulo: "Tarefa Geral", responsavel_id: "user-outro-001" },
      { id: "t2", titulo: "Minha Tarefa", responsavel_id: "user-fisio-001" },
    ];
    mockQuery.mockResolvedValueOnce({ rows: tasks });

    const app = await buildApp();
    const res = await app.fetch(makeRequest("GET", "/api/tarefas"), BASE_ENV as any);

    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.data).toHaveLength(2);

    const tarefasQuery = mockQuery.mock.calls[0][0] as string;
    expect(tarefasQuery).not.toContain("responsavel_id");
  });

  it("estagiário só vê suas próprias tarefas", async () => {
    mockUserRole = "estagiario";
    mockUserId = "user-intern-001";

    const myTask = { id: "t3", titulo: "Minha Tarefa", responsavel_id: "user-intern-001" };
    mockQuery.mockResolvedValueOnce({ rows: [myTask] });

    const app = await buildApp();
    const res = await app.fetch(makeRequest("GET", "/api/tarefas"), BASE_ENV as any);

    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.data).toHaveLength(1);

    const tarefasQuery = mockQuery.mock.calls[0][0] as string;
    expect(tarefasQuery).toContain("responsavel_id");

    const tarefasParams = mockQuery.mock.calls[0][1] as any[];
    expect(tarefasParams).toContain("user-intern-001");
  });
});

const BOARD_ID = "11111111-1111-4111-8111-111111111111";
const TASK_A = "22222222-2222-4222-8222-222222222222";
const TASK_B = "33333333-3333-4333-8333-333333333333";
const COLUMN_ID = "44444444-4444-4444-8444-444444444444";

describe("POST /api/tarefas/bulk — atualização de order_index", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockResolvedValue([]);
    mockUserRole = "fisioterapeuta";
    mockUserId = "user-fisio-001";
  });

  it("atualiza order_index de múltiplas tarefas no mesmo board", async () => {
    const updates = [
      { id: TASK_A, order_index: 0 },
      { id: TASK_B, order_index: 1 },
    ];

    mockQuery.mockResolvedValueOnce({
      rows: [
        { id: TASK_A, board_id: BOARD_ID },
        { id: TASK_B, board_id: BOARD_ID },
      ],
    });

    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/tarefas/bulk", { updates }),
      BASE_ENV as any,
    );

    expect(res.status).toBe(200);
    expect(mockTransaction).toHaveBeenCalledOnce();
  });

  it("rejects a reorder when an inaccessible task is included", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: TASK_A, board_id: BOARD_ID }] });
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/tarefas/bulk", {
        updates: [
          { id: TASK_A, order_index: 0 },
          { id: TASK_B, order_index: 1 },
        ],
      }),
      BASE_ENV as any,
    );

    expect(res.status).toBe(404);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects a destination column from another board", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: TASK_A, board_id: BOARD_ID }] })
      .mockResolvedValueOnce({ rows: [] });
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/tarefas/bulk", {
        updates: [{ id: TASK_A, order_index: 0, column_id: COLUMN_ID }],
      }),
      BASE_ENV as any,
    );

    expect(res.status).toBe(409);
    expect(mockTransaction).not.toHaveBeenCalled();
  });
});
