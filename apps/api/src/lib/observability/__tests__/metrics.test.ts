import { beforeEach, describe, expect, it, vi } from "vitest";
import { METRICS_INDEX, recordMetric } from "../metrics";

function makeEnv(overrides: Record<string, unknown> = {}) {
  const writeDataPoint = vi.fn();
  return {
    ANALYTICS: { writeDataPoint },
    ...overrides,
  } as any;
}

describe("recordMetric", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("writes a datapoint with name+value+tags into Analytics Engine", () => {
    const env = makeEnv();
    recordMetric(env, {
      name: "api.request.count",
      value: 1,
      tags: { route: "/api/patients", method: "GET", status: 200 },
      orgId: "org-abc",
    });

    expect(env.ANALYTICS.writeDataPoint).toHaveBeenCalledTimes(1);
    const call = env.ANALYTICS.writeDataPoint.mock.calls[0][0];
    expect(call.blobs[0]).toBe("api.request.count");
    expect(call.blobs[1]).toBe("org-abc");
    expect(call.blobs[2]).toContain("route=/api/patients");
    expect(call.blobs[2]).toContain("status=200");
    expect(call.doubles[0]).toBe(1);
    expect(call.doubles[1]).toBeGreaterThan(0);
    expect(call.indexes).toEqual([METRICS_INDEX, "org-abc"]);
  });

  it("no-op when ANALYTICS binding is absent (does not throw)", () => {
    const env = { ANALYTICS: undefined } as any;
    expect(() =>
      recordMetric(env, { name: "copilot.tool.calls", value: 1 }),
    ).not.toThrow();
  });

  it("swallows errors from writeDataPoint", () => {
    const env = {
      ANALYTICS: {
        writeDataPoint: vi.fn(() => {
          throw new Error("boom");
        }),
      },
    } as any;
    expect(() =>
      recordMetric(env, { name: "ai.cost.usd", value: 0.0042 }),
    ).not.toThrow();
  });
});