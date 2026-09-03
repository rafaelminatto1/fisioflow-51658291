import { beforeEach, describe, expect, it, vi } from "vitest";

// Portal público com magic-link: as rotas precisam rodar sem requireAuth,
// receber rate-limit por IP, e isolar mutações por magic-token. Aqui a gente
// trava o comportamento end-to-end: 401 sem token, 403 com token inválido,
// 200 happy path, 429 quando a quota estoura, e o ciclo de confirmar /
// cancelar um agendamento passando pelo token.
//
// Não tocamos em banco real nem em R2: tudo é stubado em `vi.mock`.

const mockAgent = {
  getPortalBySlug: vi.fn(),
  requestMagicLink: vi.fn(),
  consumeMagicLink: vi.fn(),
  uploadMediaPreSigned: vi.fn(),
};

vi.mock("../../agents/subagents/PatientPortalAgent", () => {
  function PatientPortalAgent() {
    return mockAgent;
  }
  return { PatientPortalAgent };
});

vi.mock("../../lib/analytics", () => ({
  writeEvent: vi.fn(),
}));

vi.mock("../../middleware/turnstile", () => ({
  turnstileVerify: vi.fn(async (_c: any, next: any) => next()),
}));

// Sem EDGE_CACHE a middleware de rate-limit faz noop — é o que queremos aqui
// na maioria dos testes. Para o teste do 429 usamos um EDGE_CACHE que devolve
// um count acima do limite.
const makeEdgeCache = (countFactory: () => Promise<number>) => ({
  prepare: () => ({
    bind: () => ({
      first: async () => ({ count: await countFactory() }),
    }),
  }),
});

const baseHeaders = {
  "Content-Type": "application/json",
  "CF-Connecting-IP": "203.0.113.42",
};

// No-op env (sem EDGE_CACHE → rate-limit vira noop).
const envNoEdge: any = {};

async function buildApp() {
  const { Hono } = await import("hono");
  const { patientPortalWebRoutes } = await import("../patientPortalWeb");
  const app = new Hono<any>();
  app.route("/portal", patientPortalWebRoutes);
  return app;
}

describe("patientPortalWebRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------- GET /:slug
  it("GET /:slug retorna o payload público do paciente", async () => {
    mockAgent.getPortalBySlug.mockResolvedValueOnce({
      requestId: "req-1",
      patient: { id: "pat-1", name: "João", photoUrl: null, organizationId: "org-1" },
      upcomingAppointments: [],
      recentEvolutions: [],
      pendingForms: [],
      media: [],
    });

    const app = await buildApp();
    const res = await app.request("/portal/joao-da-silva", { headers: baseHeaders }, envNoEdge);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { patient: { id: string }; requestId: string };
    expect(body.patient.id).toBe("pat-1");
    expect(body.requestId).toBe("req-1");
  });

  it("GET /:slug retorna 404 quando o slug não resolve", async () => {
    mockAgent.getPortalBySlug.mockResolvedValueOnce(null);

    const app = await buildApp();
    const res = await app.request("/portal/inexistente", { headers: baseHeaders }, envNoEdge);

    expect(res.status).toBe(404);
  });

  // ----------------------------------------------------- POST /:slug/magic-link
  it("POST /:slug/magic-link grava sessão mas NÃO expõe o token no response", async () => {
    // getPortalBySlug é chamado para validar o slug+patientId.
    mockAgent.getPortalBySlug.mockResolvedValueOnce({
      requestId: "req-1",
      patient: { id: "pat-1", name: "João", photoUrl: null, organizationId: "org-1" },
      upcomingAppointments: [],
      recentEvolutions: [],
      pendingForms: [],
      media: [],
    });
    mockAgent.requestMagicLink.mockResolvedValueOnce({
      token: "TOKENSECRETO",
      expiresAt: new Date(Date.now() + 15 * 60_000),
    });

    const app = await buildApp();
    const res = await app.request("/portal/joao-da-silva/magic-link", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({ patientId: "pat-1", purpose: "portal_access" }),
    }, envNoEdge);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body).toEqual({ ok: true });
    // Garantia de segurança: o token em claro nunca volta pelo HTTP.
    expect(JSON.stringify(body)).not.toContain("TOKENSECRETO");
  });

  // ----------------------------------------------------------- POST /mutate
  it("POST /portal/mutate retorna 401 quando o body não tem magic_token", async () => {
    const app = await buildApp();
    const res = await app.request("/portal/mutate", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({ operation: "confirmAppointment", appointmentId: "apt-1" }),
    }, envNoEdge);

    expect(res.status).toBe(401);
    expect(mockAgent.consumeMagicLink).not.toHaveBeenCalled();
  });

  it("POST /portal/mutate retorna 403 quando o magic_token é inválido", async () => {
    mockAgent.consumeMagicLink.mockResolvedValueOnce(null);

    const app = await buildApp();
    const res = await app.request("/portal/mutate", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({
        magic_token: "token-errado",
        operation: "confirmAppointment",
        appointmentId: "apt-1",
      }),
    }, envNoEdge);

    expect(res.status).toBe(403);
    expect(mockAgent.consumeMagicLink).toHaveBeenCalled();
  });

  it("POST /portal/mutate 200 confirma um agendamento quando o token é válido", async () => {
    mockAgent.consumeMagicLink.mockResolvedValueOnce({
      patientId: "pat-1",
      purpose: "portal_access",
      lastUsedAt: new Date(),
    });

    const app = await buildApp();
    const res = await app.request("/portal/mutate", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({
        magic_token: "token-valido",
        operation: "confirmAppointment",
        appointmentId: "apt-1",
      }),
    }, envNoEdge);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; operation: string; appointmentId: string };
    expect(body.ok).toBe(true);
    expect(body.operation).toBe("confirmAppointment");
    expect(body.appointmentId).toBe("apt-1");
  });

  it("POST /portal/mutate 200 cancela um agendamento quando o token é válido", async () => {
    mockAgent.consumeMagicLink.mockResolvedValueOnce({
      patientId: "pat-1",
      purpose: "portal_access",
      lastUsedAt: new Date(),
    });

    const app = await buildApp();
    const res = await app.request("/portal/mutate", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({
        magic_token: "token-valido",
        operation: "cancelAppointment",
        appointmentId: "apt-2",
      }),
    }, envNoEdge);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { operation: string };
    expect(body.operation).toBe("cancelAppointment");
  });

  // ------------------------------------------------------- rate-limit 429
  it("GET /:slug retorna 429 quando o IP estoura o limite de 30 req/min", async () => {
    // EDGE_CACHE que devolve count acima do limite. A primeira chamada já
    // entra como 32 (>30) e o middleware retorna 429.
    const overLimitEnv: any = {
      EDGE_CACHE: makeEdgeCache(async () => 32),
    };

    const app = await buildApp();
    const res = await app.request("/portal/joao-da-silva", {
      headers: baseHeaders,
    }, overLimitEnv);

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
  });

  // ------------------------------------------------------- magic-link expiry
  it("POST /portal/mutate retorna 403 quando o magic-token já expirou (consumeMagicLink devolve null)", async () => {
    mockAgent.consumeMagicLink.mockResolvedValueOnce(null);

    const app = await buildApp();
    const res = await app.request("/portal/mutate", {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({
        magic_token: "token-expirado",
        operation: "submitForm",
        formId: "form-1",
        payload: { foo: "bar" },
      }),
    }, envNoEdge);

    // Expirado == inválido == 403. A distinção entre "expirado" e "nunca
    // existiu" não vaza informação: o cliente recebe 403 nos dois casos.
    expect(res.status).toBe(403);
  });
});