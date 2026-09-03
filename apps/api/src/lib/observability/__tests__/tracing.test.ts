import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { withRequestContext } from "../tracing";

function makeEnv() {
  const writeDataPoint = vi.fn();
  return {
    ANALYTICS: { writeDataPoint },
    ENVIRONMENT: "development",
  } as any;
}

describe("withRequestContext", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("atribui um X-Request-Id (UUIDv4) ao contexto e ecoa no response header", async () => {
    const env = makeEnv();
    const app = new Hono<any>();
    app.use("*", (c, next) => withRequestContext({ c, next }));
    let capturedRequestId: string | undefined;
    app.get("/probe", (c) => {
      capturedRequestId = c.get("requestId");
      return c.json({ ok: true });
    });

    const res = await app.request("/probe", {}, env);

    expect(res.status).toBe(200);
    expect(capturedRequestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(res.headers.get("X-Request-Id")).toBe(capturedRequestId);
  });

  it("registra api.request.count + api.request.duration_ms no Analytics Engine após next()", async () => {
    const env = makeEnv();
    const app = new Hono<any>();
    app.use("*", (c, next) => withRequestContext({ c, next }));
    app.get("/slow", async (c) => {
      await new Promise((r) => setTimeout(r, 5));
      return c.json({ ok: true });
    });

    const res = await app.request("/slow", {}, env);
    expect(res.status).toBe(200);

    // Deve ter emitido 2 datapoints: count + duration_ms
    const calls = env.ANALYTICS.writeDataPoint.mock.calls;
    expect(calls.length).toBeGreaterThanOrEqual(2);

    const names = calls.map((call: unknown[]) => String((call[0] as { blobs?: string[] })?.blobs?.[0] ?? ""));
    expect(names).toContain("api.request.count");
    expect(names).toContain("api.request.duration_ms");

    const duration = calls.find(
      (call: unknown[]) => String((call[0] as { blobs?: string[] })?.blobs?.[0] ?? "") === "api.request.duration_ms",
    )?.[0];
    expect((duration as { doubles?: number[] })?.doubles?.[0]).toBeGreaterThanOrEqual(0);
    expect((duration as { indexes?: string[] })?.indexes).toContain("fisioflow-metrics");
  });
});