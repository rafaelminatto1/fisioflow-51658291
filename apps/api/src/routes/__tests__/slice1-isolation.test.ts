import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

const ORG_A_ID = "a0000000-0000-0000-0000-000000000001";
const ORG_B_ID = "b0000000-0000-0000-0000-000000000002";
const PATIENT_A_ID = "11111111-1111-1111-1111-111111111111";
const PATIENT_B_ID = "22222222-2222-2222-2222-222222222222";

// Mocks for DB and Auth
const mockQuery = vi.fn();

function createDrizzleMock(rows: any[] = []) {
  const chain: any = {
    select: vi.fn(() => chain),
    from: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    offset: vi.fn(() => chain),
    orderBy: vi.fn(() => chain),
    then: (resolve: (val: any) => void) => Promise.resolve(rows).then(resolve),
  };
  // Allow array indexing like result[0]
  return chain;
}

let mockDrizzleRows: any[] = [];

vi.mock("../../lib/db", () => ({
  createPool: vi.fn(() => ({ query: mockQuery })),
  createDb: vi.fn(() => createDrizzleMock(mockDrizzleRows)),
  getRawSql: vi.fn(() => vi.fn().mockResolvedValue({ rows: [] })),
}));

let mockUser: {
  uid: string;
  organizationId: string;
  role: string;
  email: string;
} | null = {
  uid: "user-org-a",
  organizationId: ORG_A_ID,
  role: "physiotherapist",
  email: "fisio@orga.com",
};

vi.mock("../../lib/auth", () => ({
  requireAuth: vi.fn(async (c: any, next: any) => {
    if (!mockUser) {
      return c.json(
        {
          type: "https://fisioflow.com/errors/unauthorized",
          title: "Não autenticado",
          status: 401,
          detail: "Token ausente ou inválido",
          traceId: "trace-test-401",
        },
        401,
      );
    }
    c.set("user", mockUser);
    c.set("requestId", "trace-test-123");
    await next();
  }),
  requireRole: vi.fn((roles: string[]) => async (c: any, next: any) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    if (!roles.includes(user.role)) return c.json({ error: "Forbidden" }, 403);
    await next();
  }),
}));

async function buildTestApp() {
  const { patientsRoutes } = await import("../patients");
  const { appointmentsRoutes } = await import("../appointments");
  const { financialRoutes } = await import("../financial");
  const { financialAnalyticsRoutes } = await import("../financial-analytics");

  const app = new Hono<any>();
  app.route("/api/patients", patientsRoutes);
  app.route("/api/appointments", appointmentsRoutes);
  app.route("/api/financial", financialRoutes);
  app.route("/api/financial-analytics", financialAnalyticsRoutes);
  return app;
}

function createRequest(method: string, path: string, body?: unknown) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer mock-valid-jwt",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

const ENV = {
  HYPERDRIVE: {},
  ALLOWED_ORIGINS: "*",
  ENVIRONMENT: "test",
};

describe("Fase 1 — Primeiro Slice Vertical (Isolamento, RBAC & Problem Details)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDrizzleRows = [];
  });

  describe("1. Isolamento Multi-Tenant (Org A vs Org B)", () => {
    it("Org A não lê nem infere pacientes pertencentes à Org B na listagem", async () => {
      mockUser = {
        uid: "user-org-a",
        organizationId: ORG_A_ID,
        role: "physiotherapist",
        email: "fisio@orga.com",
      };

      const patientOrgA = {
        id: PATIENT_A_ID,
        organization_id: ORG_A_ID,
        full_name: "Paciente Org A",
        email: "pacientea@test.com",
      };

      // Mock da query SQL do patients.ts que usa createPool
      mockQuery.mockImplementation((sqlText: string, params: any[]) => {
        // Se a query inclui o organization_id de Org A, devolve paciente A
        if (params && params.includes(ORG_A_ID)) {
          return Promise.resolve({ rows: [patientOrgA] });
        }
        return Promise.resolve({ rows: [] });
      });

      const app = await buildTestApp();
      const res = await app.fetch(createRequest("GET", "/api/patients"), ENV as any);

      expect(res.status).toBe(200);
      const data = (await res.json()) as any;
      expect(data).toHaveProperty("data");
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data[0].id).toBe(PATIENT_A_ID);
      expect(data.data[0].organization_id).toBe(ORG_A_ID);
    });

    it("Tentativa de acessar paciente da Org B retorna 404 sob o tenant da Org A", async () => {
      mockUser = {
        uid: "user-org-a",
        organizationId: ORG_A_ID,
        role: "physiotherapist",
        email: "fisio@orga.com",
      };

      // Paciente B não existe no tenant da Org A (retorna array vazio)
      mockDrizzleRows = [];

      const app = await buildTestApp();
      const res = await app.fetch(createRequest("GET", `/api/patients/${PATIENT_B_ID}`), ENV as any);

      // Bloqueio tenant: retorna 404
      expect(res.status).toBe(404);
      const data = (await res.json()) as any;
      expect(data.error).toBe("Paciente não encontrado");
    });
  });

  describe("2. RBAC & Proteção Financeira por Cargo (DEC-020)", () => {
    it("Fisioterapeuta recebe 403 Forbidden ao tentar acessar relatórios/transações financeiras", async () => {
      mockUser = {
        uid: "fisio-001",
        organizationId: ORG_A_ID,
        role: "physiotherapist",
        email: "fisio@clinica.com",
      };

      const app = await buildTestApp();
      const res = await app.fetch(createRequest("GET", "/api/financial/transactions"), ENV as any);

      expect(res.status).toBe(403);
      const errorBody = (await res.json()) as any;
      expect(errorBody.type).toBe("https://fisioflow.com/errors/forbidden");
      expect(errorBody.status).toBe(403);
      expect(errorBody.detail).toContain("physiotherapist");
      expect(errorBody.traceId).toBeDefined();
    });

    it("Estagiário (intern) recebe 403 Forbidden ao acessar Command Center financeiro", async () => {
      mockUser = {
        uid: "intern-001",
        organizationId: ORG_A_ID,
        role: "intern",
        email: "estagiario@clinica.com",
      };

      const app = await buildTestApp();
      const res = await app.fetch(
        createRequest("GET", "/api/financial-analytics/command-center"),
        ENV as any,
      );

      expect(res.status).toBe(403);
      const errorBody = (await res.json()) as any;
      expect(errorBody.type).toBe("https://fisioflow.com/errors/forbidden");
      expect(errorBody.status).toBe(403);
      expect(errorBody.traceId).toBeDefined();
    });

    it("Clinic Admin (admin) tem acesso autorizado aos módulos financeiros", async () => {
      mockUser = {
        uid: "admin-001",
        organizationId: ORG_A_ID,
        role: "clinic_admin",
        email: "proprietario@clinica.com",
      };

      mockDrizzleRows = [];

      const app = await buildTestApp();
      const res = await app.fetch(createRequest("GET", "/api/financial/transactions"), ENV as any);

      expect(res.status).toBe(200);
    });
  });

  describe("3. Formato de Resposta Problem Details (RFC 7807)", () => {
    it("Erros de autorização retornam payload estruturado com traceId", async () => {
      mockUser = {
        uid: "fisio-002",
        organizationId: ORG_A_ID,
        role: "physiotherapist",
        email: "fisio2@clinica.com",
      };

      const app = await buildTestApp();
      const res = await app.fetch(createRequest("GET", "/api/financial/transactions"), ENV as any);

      expect(res.status).toBe(403);
      const body = (await res.json()) as any;

      expect(body).toHaveProperty("type");
      expect(body).toHaveProperty("title");
      expect(body).toHaveProperty("status", 403);
      expect(body).toHaveProperty("detail");
      expect(body).toHaveProperty("traceId");
    });
  });
});
