import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestHarness } from "wrangler";

const server = createTestHarness({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  workers: [{ configPath: "wrangler.integration.toml" }],
});

beforeAll(async () => {
  await server.listen();
});

afterAll(async () => {
  await server.close();
});

describe("API Worker integration", () => {
  it("serves the liveness endpoint from the complete Worker bundle", async () => {
    const response = await server.fetch("http://api.test/api/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("public");
    await expect(response.json()).resolves.toMatchObject({
      status: "ok",
      env: "test",
    });
  });

  it("blocks sensitive repository paths before routing", async () => {
    const response = await server.fetch("http://api.test/.git/config");

    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.text()).resolves.toBe("Forbidden");
  });
});
