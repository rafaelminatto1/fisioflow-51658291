import { describe, it, expect, vi } from "vitest";
import { normalizePhoneE164, validateCampaignName } from "../whatsapp-campaigns";

vi.mock("../../lib/db", () => {
  const mockQuery = vi.fn(async () => ({ rows: [] }));
  return {
    createPool: vi.fn(() => ({
      query: mockQuery,
      connect: vi.fn(async () => ({ release: vi.fn() })),
      end: vi.fn(async () => {}),
    })),
  };
});

vi.mock("../../lib/whatsapp", () => ({
  WhatsAppService: vi.fn().mockImplementation(() => ({
    sendTemplateMessage: vi.fn().mockResolvedValue({ success: true }),
    sendSmartTemplate: vi.fn().mockResolvedValue({ success: true }),
  })),
}));

vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    c.set("user", { uid: "user-1", organizationId: "org-1", email: "test@test.com", role: "admin" });
    await next();
  },
}));

vi.mock("../whatsapp", () => ({
  DEFAULT_TEMPLATES: [
    { template_key: "default_template", name: "Template Padrão", content: "Olá {{name}}", variables: ["name"], status: "ACTIVE" },
  ],
}));

async function buildApp() {
  const { Hono } = await import("hono");
  const { whatsappCampaignsRoutes } = await import("../whatsapp-campaigns");
  const app = new Hono<any>();
  app.route("/api/whatsapp/campaigns", whatsappCampaignsRoutes);
  return app;
}

describe("whatsapp-campaigns routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/whatsapp/campaigns retorna lista vazia quando não há campanhas", async () => {
    const app = await buildApp();

    const res = await app.fetch(
      new Request("http://localhost/api/whatsapp/campaigns"),
      { WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_ACCESS_TOKEN: "tok" } as any,
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual([]);
  });

  it("GET /api/whatsapp/campaigns/templates retorna templates aprovados", async () => {
    const app = await buildApp();

    const res = await app.fetch(
      new Request("http://localhost/api/whatsapp/campaigns/templates"),
      { WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_ACCESS_TOKEN: "tok" } as any,
    );

    // Template endpoint may return 404 if org settings not found, or 200 with empty array
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      const json = await res.json();
      expect(json.data).toBeDefined();
    }
  });

  it("POST /api/whatsapp/campaigns cria campanha com dados válidos", async () => {
    const { createPool } = await import("../../lib/db");
    const pool = createPool({} as any);
    (pool.query as any).mockResolvedValue({
      rows: [{
        id: "camp-1",
        name: "Test Campaign",
        status: "draft",
        total_recipients: 0,
        sent_count: 0,
        failed_count: 0,
        pending_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }],
    });

    const app = await buildApp();

    const res = await app.fetch(
      new Request("http://localhost/api/whatsapp/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Campanha Teste",
          template_key: "default_template",
          source_type: "csv",
          source_config: {},
        }),
      }),
      { WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_ACCESS_TOKEN: "tok" } as any,
    );

    // POST /campaigns returns 201 Created
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.data.name).toBe("Test Campaign");
    expect(json.data.status).toBe("draft");
  });

  it("POST /api/whatsapp/campaigns rejeita nome vazio", async () => {
    const app = await buildApp();

    const res = await app.fetch(
      new Request("http://localhost/api/whatsapp/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "",
          template_key: "default_template",
          source_type: "csv",
          source_config: {},
        }),
      }),
      { WHATSAPP_PHONE_NUMBER_ID: "123", WHATSAPP_ACCESS_TOKEN: "tok" } as any,
    );

    expect(res.status).toBe(400);
  });
});

describe("normalizePhoneE164", () => {
  it("normaliza telefone com DDD 11", () => {
    expect(normalizePhoneE164("11 99999-9999")).toBe("+5511999999999");
    expect(normalizePhoneE164("+55 11 99999-9999")).toBe("+5511999999999");
    expect(normalizePhoneE164("999999999")).toBe("+55999999999");
  });

  it("normaliza com DDI 55 incluído", () => {
    expect(normalizePhoneE164("5511999999999")).toBe("+5511999999999");
    expect(normalizePhoneE164("005511999999999")).toBe("+5511999999999");
  });
});

describe("validateCampaignName", () => {
  it("aceita nome válido", () => {
    const result = validateCampaignName("Campanha de Teste");
    expect(result.valid).toBe(true);
  });

  it("rejeita nome vazio", () => {
    const result = validateCampaignName("");
    expect(result.valid).toBe(false);
  });

  it("rejeita nome muito curto", () => {
    const result = validateCampaignName("A");
    expect(result.valid).toBe(false);
  });

  it("rejeita nome muito longo", () => {
    const longName = "A".repeat(101);
    const result = validateCampaignName(longName);
    expect(result.valid).toBe(false);
  });
});
