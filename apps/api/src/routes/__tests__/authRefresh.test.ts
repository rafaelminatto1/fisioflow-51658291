import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";
import type { Env } from "../../types/env";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

const mockQuery = vi.fn();
vi.mock("../../lib/db", () => ({
  createPool: vi.fn(() => ({ query: mockQuery })),
  getRawSql: vi.fn(() => mockQuery),
  runWithOrg: vi.fn((_orgId: string, fn: () => Promise<unknown>) => fn()),
}));

vi.mock("../../lib/dbWrapper", () => ({
  withTimeout: vi.fn((fn: any) => fn),
}));

const buildApp = async () => {
  const { authRoutes } = await import("../auth");
  const app = new Hono<{ Bindings: Env }>();
  app.route("/api/auth", authRoutes);
  return app;
};

const BASE_ENV: Partial<Env> = {
  NEON_AUTH_URL: "https://auth.example.com/db/auth",
  HYPERDRIVE: {} as any,
  ALLOWED_ORIGINS: "*",
  ENVIRONMENT: "development",
};

function makeRequest(
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
}

/**
 * S9 — testes de /api/auth/refresh:
 * - Body vazio (sem token) → 401, NÃO 400 (S9 fix)
 * - Authorization header sem token → 401
 * - Token inválido (Neon Auth rejeita) → 401 com mensagem "Sessão expirada"
 * - Token válido → 200 com novo JWT
 */
describe("S9: POST /api/auth/refresh", () => {
  beforeEach(() => vi.clearAllMocks());

  it("retorna 401 (não 400) quando body é vazio e sem header", async () => {
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/auth/refresh", {}),
      BASE_ENV as Env,
    );
    expect(res.status).toBe(401);
    expect(mockFetch).not.toHaveBeenCalled();
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/sessão expirada/i);
  });

  it("retorna 401 quando body vazio sem body nenhum", async () => {
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/auth/refresh"),
      BASE_ENV as Env,
    );
    expect(res.status).toBe(401);
  });

  it("retorna 401 quando header Authorization é vazio", async () => {
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/auth/refresh", {}, { Authorization: "Bearer " }),
      BASE_ENV as Env,
    );
    expect(res.status).toBe(401);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("retorna 401 quando header é 'Bearer' sozinho (sem token)", async () => {
    // IMPORTANTE: fetch trims trailing whitespace, então "Bearer " chega como "Bearer".
    // O código precisa rejeitar o caso (não tratar "Bearer" como token válido).
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/auth/refresh", {}, { Authorization: "Bearer" }),
      BASE_ENV as Env,
    );
    expect(res.status).toBe(401);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("retorna 401 quando token é inválido (Neon Auth não materializa)", async () => {
    // get-session do Neon retorna 401 quando token não presta
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Invalid token" }), { status: 401 }),
    );
    const app = await buildApp();
    const res = await app.fetch(
      makeRequest("POST", "/api/auth/refresh", { token: "invalid-token" }),
      BASE_ENV as Env,
    );
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/sessão expirada/i);
  });
});
