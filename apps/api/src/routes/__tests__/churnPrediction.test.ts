import { beforeEach, describe, it, expect, vi } from "vitest";

const mockExecute = vi.fn();

vi.mock("../../lib/db", () => ({
  createDb: vi.fn(() => ({ execute: mockExecute })),
  createReplicaPool: vi.fn(() => ({ query: vi.fn() })),
  createPool: vi.fn(() => ({ query: vi.fn() })),
}));

vi.mock("../../lib/auth", () => ({
  DEFAULT_ORG_ID: "00000000-0000-0000-0000-000000000001",
  requireAuth: vi.fn(async (c: any, next: any) => {
    c.set("user", {
      uid: "user-test",
      organizationId: "00000000-0000-0000-0000-000000000001",
      role: "admin",
      email: "test@example.com",
    });
    await next();
  }),
}));

describe("GET /api/churn-prediction/at-risk-signals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("executa as queries de churn prediction e mapeia sinais com sucesso", async () => {
    const { Hono } = await import("hono");
    const { churnPredictionRoutes } = await import("../churnPrediction");
    
    const app = new Hono<any>();
    app.route("/api/churn-prediction", churnPredictionRoutes);

    const mockNoshowRows = [
      {
        id: "pat-1",
        full_name: "Paciente Faltoso",
        phone: "(11) 99999-1111",
        whatsapp: "5511999991111",
        noshow_count: 4,
        signal_type: "increasing_noshow",
        risk_level: "high",
      },
    ];

    const mockGapRows = [
      {
        id: "pat-2",
        full_name: "Paciente Ausente",
        phone: "(11) 99999-2222",
        whatsapp: "5511999992222",
        days_since_last: 35,
        signal_type: "scheduling_gap",
        risk_level: "medium",
      },
    ];

    mockExecute.mockImplementation(async (query: any) => {
      const queryStr = JSON.stringify(query);
      if (queryStr.includes("increasing_noshow")) {
        return mockNoshowRows;
      }
      if (queryStr.includes("scheduling_gap")) {
        return mockGapRows;
      }
      return [];
    });

    const res = await app.request("http://localhost/api/churn-prediction/at-risk-signals", {
      method: "GET",
    });

    expect(res.status).toBe(200);
    const json = await res.json() as any;

    expect(json.total).toBe(2);
    expect(json.high_risk).toBe(1);
    expect(json.medium_risk).toBe(1);
    expect(json.data).toHaveLength(2);
    expect(json.data[0].patient_id).toBe("pat-1");
    expect(json.data[1].patient_id).toBe("pat-2");
  });
});
