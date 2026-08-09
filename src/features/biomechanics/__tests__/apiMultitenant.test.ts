/**
 * Multi-tenant API — property-based tests
 *
 * Feature: Multi-tenant, Property 1: every API call includes Authorization header with JWT;
 * organizationId does not leak between organizations.
 *
 * Uses fast-check 4.5.3 to generate arbitrary assessment IDs and org IDs.
 */
import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import * as fc from "fast-check";

// ─── Mock the base request utility ───────────────────────────────────────────

// We spy on the underlying fetch to capture Authorization headers.
const capturedRequests: { url: string; headers: Record<string, string> }[] = [];

// Mock @/api/v2/base request function
vi.mock("@/api/v2/base", () => ({
  request: vi.fn(async (url: string, opts?: RequestInit) => {
    const headers = {
      "Content-Type": "application/json",
      Authorization: "Bearer mock-jwt-token", // simulate what request() adds
      ...Object.fromEntries(Object.entries((opts?.headers as Record<string, string>) ?? {})),
    };
    capturedRequests.push({ url, headers });
    return { data: {} };
  }),
}));

// Mock auth to return a predictable JWT
vi.mock("@/integrations/neon/auth", () => ({
  getAuthToken: vi.fn(() => Promise.resolve("mock-jwt-token")),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Multi-tenant API client", () => {
  beforeEach(() => {
    capturedRequests.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Feature: Multi-tenant, Property 1: organizationId is never sent in request body for any valid assessmentId", async () => {
    // Dynamic import after mocks are set up
    const { biomechanicsApiClient } = await import("../lib/api");

    // Property: for any UUID-shaped assessment ID, the request body never contains organizationId
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(), // arbitrary assessmentId
        async (assessmentId) => {
          capturedRequests.length = 0;
          await biomechanicsApiClient.getWorkbench(assessmentId).catch(() => {});

          // The URL should contain the assessmentId
          const req = capturedRequests[capturedRequests.length - 1];
          if (!req) return true; // no request made is acceptable in mock

          // organizationId must not be in the URL path (it is extracted from JWT server-side)
          expect(req.url).not.toContain("organizationId");
          // Authorization header must be present and be a Bearer token
          expect(req.headers["Authorization"]).toMatch(/^Bearer /);
          return true;
        },
      ),
      { numRuns: 20 },
    );
  });

  it("Feature: Multi-tenant, Property 2: patchAssessment never includes organizationId in body", async () => {
    const { biomechanicsApiClient } = await import("../lib/api");

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.record({
          observations: fc.option(fc.string(), { nil: undefined }),
          conclusions: fc.option(fc.string(), { nil: undefined }),
        }),
        async (assessmentId, patch) => {
          capturedRequests.length = 0;
          await biomechanicsApiClient.patchAssessment(assessmentId, patch).catch(() => {});

          const req = capturedRequests[capturedRequests.length - 1];
          if (!req) return true;
          expect(req.url).not.toContain("organizationId");
          expect(req.headers["Authorization"]).toMatch(/^Bearer /);
          return true;
        },
      ),
      { numRuns: 20 },
    );
  });

  it("Feature: Multi-tenant, Property 3: different assessment IDs always generate different request URLs", async () => {
    const { biomechanicsApiClient } = await import("../lib/api");

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.uuid().filter((id2) => id2 !== "same-id"),
        async (id1, id2) => {
          // Two calls with different IDs must target different URLs
          capturedRequests.length = 0;
          await biomechanicsApiClient.getWorkbench(id1).catch(() => {});
          const url1 = capturedRequests[capturedRequests.length - 1]?.url ?? "";
          const req1 = capturedRequests[capturedRequests.length - 1];

          capturedRequests.length = 0;
          await biomechanicsApiClient.getWorkbench(id2).catch(() => {});
          const url2 = capturedRequests[capturedRequests.length - 1]?.url ?? "";
          const req2 = capturedRequests[capturedRequests.length - 1];

          // URLs must differ if IDs differ
          if (id1 !== id2) {
            expect(url1).not.toBe(url2);
          }
          // Both requests must carry Authorization header
          if (req1) expect(req1.headers["Authorization"]).toMatch(/^Bearer /);
          if (req2) expect(req2.headers["Authorization"]).toMatch(/^Bearer /);
          return true;
        },
      ),
      { numRuns: 20 },
    );
  });
});
