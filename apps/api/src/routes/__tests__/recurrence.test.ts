/**
 * Testes da rota /api/recurrence (R7).
 *
 * Aqui a gente trava o comportamento HTTP end-to-end:
 *   1. POST /preview retorna lista materializada quando RRULE é válido.
 *   2. POST /preview devolve 400 com mensagem clara para RRULE inválido.
 *   3. DELETE /:id faz soft-delete (is_active=false) e devolve 404 quando
 *      o id não pertence à org (cross-tenant guard via RLS/pool).
 *   4. POST /from-appointment devolve 404 quando o appointment é de outra
 *      org (mesma proteção).
 *
 * Sem banco real: só o pool é stubado. O `RecurrenceAgent` é puro (sem I/O)
 * e roda de verdade — assim o teste cobre também a integração agent+rota.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

const FAKE_ORG = "00000000-0000-0000-0000-000000000099";

vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    c.set("user", {
      uid: "user-1",
      organizationId: FAKE_ORG,
      email: "test@test.com",
      role: "admin",
    });
    await next();
  },
}));

const mockPool = {
  query: vi.fn(),
};

vi.mock("../../lib/db", () => ({
  createPool: vi.fn(async () => mockPool),
  runWithOrg: vi.fn(async (_orgId: string, fn: () => Promise<unknown>) => fn()),
}));

const env: any = {};

async function buildApp() {
  const { recurrenceRoutes } = await import("../recurrence");
  const app = new Hono<any>();
  app.route("/recurrence", recurrenceRoutes);
  return app;
}

const baseHeaders = { "Content-Type": "application/json" };

describe("recurrenceRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPool.query.mockReset();
  });

  // ------------------------------ POST /preview (happy path)
  it("POST /preview devolve ocorrências materializadas quando RRULE é válido", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/recurrence/preview",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          rrule: "FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4",
          dtstart: "2026-09-01T14:00:00Z",
        }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { occurrences: unknown[]; count: number } };
    expect(body.data.count).toBe(4);
    expect(body.data.occurrences).toHaveLength(4);
  });

  // ------------------------------ POST /preview (validation)
  it("POST /preview devolve 400 com mensagem clara quando RRULE é inválido", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/recurrence/preview",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ rrule: "FREQ=HORLY", dtstart: "2026-09-01T14:00:00Z" }),
      },
      env,
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("FREQ");
  });

  // ------------------------------ DELETE /:id (soft-delete)
  it("DELETE /:id faz soft-delete (is_active=false) e devolve 404 quando id não pertence à org", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] }); // no row matched (cross-tenant or not found)

    const app = await buildApp();
    const res = await app.request(
      "/recurrence/series-other-org",
      { method: "DELETE", headers: baseHeaders },
      env,
    );

    expect(res.status).toBe(404);
    // Garantir que o UPDATE filtrou por organization_id (RLS defense in depth).
    const lastCall = mockPool.query.mock.calls[mockPool.query.mock.calls.length - 1];
    expect(lastCall[0]).toMatch(/UPDATE recurring_series/i);
    expect(lastCall[0]).toMatch(/organization_id/);
    expect(lastCall[1]).toEqual(["series-other-org", FAKE_ORG]);
  });

  // ------------------------------ POST /from-appointment (cross-tenant)
  it("POST /from-appointment devolve 404 quando o appointment é de outra org", async () => {
    // SELECT do appointment retorna vazio -> 404
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const app = await buildApp();
    const res = await app.request(
      "/recurrence/from-appointment",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          appointment_id: "11111111-1111-4111-8111-111111111111",
          rrule: "FREQ=WEEKLY;BYDAY=MO;COUNT=10",
        }),
      },
      env,
    );

    const body = (await res.json()) as { error: string; issues?: unknown[] };
    expect(res.status).toBe(404);
    expect(body.error).toMatch(/Appointment/);
    // Garantir que filtrou por organization_id no SELECT também.
    const selectCall = mockPool.query.mock.calls[0];
    expect(selectCall[0]).toMatch(/FROM appointments/);
    expect(selectCall[0]).toMatch(/organization_id/);
  });
});