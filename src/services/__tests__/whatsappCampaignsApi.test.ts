import { describe, it, expect, vi } from "vitest";

vi.mock("@/api/v2/base", () => ({
  request: vi.fn(async (path: string, options: any = {}) => {
    const method = options.method || "GET";
    if (method === "GET") {
      return { data: [] };
    }
    if (method === "POST" && path === "/api/whatsapp/campaigns") {
      return { data: { id: "camp-1", name: "Test", status: "draft", total_recipients: 10 } };
    }
    if (method === "POST" && path.includes("/send")) {
      return { data: { id: "camp-1", total_recipients: 10 } };
    }
    if (method === "PATCH") {
      return { data: { id: "camp-1", name: "Updated" } };
    }
    if (method === "DELETE") {
      return { data: { ok: true } };
    }
    return { data: {} };
  }),
}));

vi.mock("@/lib/api/unwrapData", () => ({
  unwrapData: (res: unknown) => {
    if (res && typeof res === "object" && "data" in res) {
      return (res as { data: unknown }).data;
    }
    return res;
  },
}));

describe("whatsappCampaignsApi", () => {
  it("list returns campaigns array", async () => {
    const { whatsappCampaignsApi } = await import("@/services/whatsappCampaignsApi");
    const result = await whatsappCampaignsApi.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("create sends POST with correct data", async () => {
    const { whatsappCampaignsApi } = await import("@/services/whatsappCampaignsApi");
    const mockRequest = await import("@/api/v2/base");
    const { request } = mockRequest as any;

    await whatsappCampaignsApi.create({
      name: "Test Campaign",
      template_key: "welcome_template",
      source_type: "csv",
      source_config: {},
    });

    expect(request).toHaveBeenCalledWith(
      "/api/whatsapp/campaigns",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Test Campaign",
          template_key: "welcome_template",
          source_type: "csv",
          source_config: {},
        }),
      }),
    );
  });

  it("send calls the send endpoint", async () => {
    const { whatsappCampaignsApi } = await import("@/services/whatsappCampaignsApi");
    const mockRequest = await import("@/api/v2/base");
    const { request } = mockRequest as any;

    await whatsappCampaignsApi.send("camp-1");

    expect(request).toHaveBeenCalledWith(
      "/api/whatsapp/campaigns/camp-1/send",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("getRecipients builds query string", async () => {
    const { whatsappCampaignsApi } = await import("@/services/whatsappCampaignsApi");
    const mockRequest = await import("@/api/v2/base");
    const { request } = mockRequest as any;

    await whatsappCampaignsApi.getRecipients("camp-1", { status: "failed", limit: 50 });

    expect(request).toHaveBeenCalledWith(
      "/api/whatsapp/campaigns/camp-1/recipients?status=failed&limit=50",
    );
  });
});
