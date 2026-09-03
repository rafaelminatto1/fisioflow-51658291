import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler, classifyError } from "../errorHandler";
import { QueryTimeoutError, DatabaseError } from "../../lib/dbWrapper";

/**
 * S9 — testes do errorHandler:
 * 1. 5xx sempre popula o Analytics Engine com event="error" e detail não-vazio
 * 2. 4xx NÃO popula o Analytics Engine (não é surto de erro)
 * 3. O detail inclui requestId, type e message
 * 4. writeEvent é fire-and-forget (nunca lança mesmo se ANALYTICS ausente)
 */

type AnalyticsBinding = {
  writeDataPoint: ReturnType<typeof vi.fn>;
};

function makeEnv(analytics?: AnalyticsBinding) {
  return {
    ANALYTICS: analytics,
    ENVIRONMENT: "test",
    ALLOWED_ORIGINS: "https://app.moocafisio.com.br",
  } as any;
}

function makeCtx(opts: {
  method?: string;
  path?: string;
  statusCode?: number;
  analytics?: AnalyticsBinding;
  user?: { organizationId?: string };
  requestId?: string;
}) {
  const requestId = opts.requestId ?? "req-12345";
  const status = { status: opts.statusCode ?? 500 };
  const headers: Record<string, string> = {};
  if (opts.user) headers["x-user-org"] = opts.user.organizationId ?? "";
  return {
    req: {
      method: opts.method ?? "POST",
      path: opts.path ?? "/api/test",
      header: (k: string) => headers[k] ?? undefined,
    },
    res: status,
    json: (_body: any, _statusCode?: number, _headers?: Record<string, string>) =>
      new Response(JSON.stringify(_body), { status: _statusCode ?? 200 }),
    get: (key: string) => {
      if (key === "requestId") return requestId;
      if (key === "user") return opts.user;
      return undefined;
    },
    executionCtx: { waitUntil: vi.fn() } as any,
    env: makeEnv(opts.analytics),
  } as any;
}

describe("errorHandler (S9)", () => {
  let analytics: AnalyticsBinding;

  beforeEach(() => {
    analytics = { writeDataPoint: vi.fn() };
  });

  it("classifica erros do Neon como TIMEOUT 504 com detalhes", () => {
    const e = new QueryTimeoutError("SELECT 1", 5000, "SELECT 1 FROM patients LIMIT 1");
    const app = classifyError(e);
    expect(app.statusCode).toBe(504);
    expect(app.type).toBe("TIMEOUT_ERROR");
  });

  it("classifica erros genéricos como INTERNAL 500", () => {
    const app = classifyError(new Error("boom"));
    expect(app.statusCode).toBe(500);
    expect(app.type).toBe("INTERNAL_ERROR");
  });

  it("5xx popula Analytics Engine com event=error, detail com type+message+requestId", async () => {
    const ctx = makeCtx({
      method: "POST",
      path: "/api/auth/login",
      analytics,
      requestId: "req-aaaa",
    });
    const err = new Error("Neon Auth unreachable");
    const res = await errorHandler(err, ctx);
    expect(res).toBeDefined();
    expect(analytics.writeDataPoint).toHaveBeenCalledTimes(1);
    const call = analytics.writeDataPoint.mock.calls[0][0];
    const blobs = call.blobs;
    expect(blobs[0]).toBe("/api/auth/login"); // route
    expect(blobs[1]).toBe("POST"); // method
    expect(blobs[3]).toBe("error"); // event
    expect(blobs[4]).toMatch(/INTERNAL_ERROR/);
    expect(blobs[4]).toMatch(/Neon Auth unreachable/);
    expect(blobs[4]).toMatch(/req=req-aaaa/);
    const doubles = call.doubles;
    expect(doubles[1]).toBe(500); // status
  });

  it("4xx NÃO popula Analytics Engine (surto de erro = só 5xx)", async () => {
    const ctx = makeCtx({ method: "GET", path: "/api/x", analytics });
    const err = new Error("validation: bad input");
    await errorHandler(err, ctx);
    expect(analytics.writeDataPoint).not.toHaveBeenCalled();
  });

  it("404 (not found) NÃO popula Analytics Engine", async () => {
    const ctx = makeCtx({ method: "GET", path: "/api/x", analytics });
    const err = new Error("not found");
    await errorHandler(err, ctx);
    expect(analytics.writeDataPoint).not.toHaveBeenCalled();
  });

  it("sem binding ANALYTICS não lança exceção (fire-and-forget)", async () => {
    const ctx = makeCtx({ method: "POST", path: "/api/x" }); // sem analytics
    const err = new Error("boom");
    await expect(errorHandler(err, ctx)).resolves.toBeDefined();
  });

  it("writeEvent com erro de query timeout inclui tipo correto", async () => {
    const ctx = makeCtx({ method: "GET", path: "/api/reports/x", analytics });
    const e = new QueryTimeoutError("SELECT 1", 5000, "SELECT 1 FROM patients LIMIT 1");
    await errorHandler(e, ctx);
    const call = analytics.writeDataPoint.mock.calls[0][0];
    expect(call.blobs[4]).toMatch(/TIMEOUT_ERROR/);
    expect(call.doubles[1]).toBe(504);
  });

  it("normaliza rota (UUID vira :id) para o evento de erro", async () => {
    const ctx = makeCtx({
      method: "GET",
      path: "/api/patients/3fa85f64-5717-4562-b3fc-2c963f66afa6",
      analytics,
    });
    const err = new Error("boom");
    await errorHandler(err, ctx);
    const call = analytics.writeDataPoint.mock.calls[0][0];
    expect(call.blobs[0]).toBe("/api/patients/:id");
  });

  it("preserva organizationId do user no evento de erro", async () => {
    const ctx = makeCtx({
      method: "POST",
      path: "/api/x",
      analytics,
      user: { organizationId: "00000000-0000-0000-0000-000000000001" },
    });
    const err = new Error("boom");
    await errorHandler(err, ctx);
    const call = analytics.writeDataPoint.mock.calls[0][0];
    expect(call.blobs[2]).toBe("00000000-0000-0000-0000-000000000001");
  });
});
