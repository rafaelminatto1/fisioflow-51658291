import { Hono } from "hono";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../types/env";

const mocks = vi.hoisted(() => ({
  jwtVerify: vi.fn(),
  // `auth.ts` busca o JWKS por fetch e monta um key set LOCAL, em vez de deixar
  // a jose buscar sozinha. O mock precisa espelhar isso: mockar apenas
  // `createRemoteJWKSet` deixava `createLocalJWKSet` indefinido, `getJwks`
  // lançava e `verifyToken` devolvia null em todo teste.
  createLocalJWKSet: vi.fn(() => ({ jwks: true })),
  query: vi.fn(),
  getCookie: vi.fn(() => undefined),
}));

vi.mock("jose", () => ({
  createLocalJWKSet: mocks.createLocalJWKSet,
  jwtVerify: mocks.jwtVerify,
}));

vi.mock("hono/cookie", () => ({
  getCookie: mocks.getCookie,
}));

vi.mock("../db", () => ({
  createPool: vi.fn(() => ({ query: mocks.query })),
  getRawSql: vi.fn(() => mocks.query),
  runWithOrg: vi.fn((_organizationId: string, fn: () => Promise<unknown>) => fn()),
}));

vi.mock("../dbWrapper", () => ({
  withTimeout: vi.fn((fn: any) => fn),
}));

const env = {
  NEON_AUTH_JWKS_URL: "https://auth.example.com/.well-known/jwks.json",
  NEON_AUTH_ISSUER: "https://auth.example.com",
  NEON_AUTH_AUDIENCE: "https://api.example.com",
  ENVIRONMENT: "development",
  ALLOWED_ORIGINS: "*",
  HYPERDRIVE: {} as any,
} as Env;

const JWKS_BODY = { keys: [{ kty: "OKP", crv: "Ed25519", x: "fake", kid: "fake" }] };

/** Resposta do endpoint de JWKS. `auth.ts` exige `res.ok` e um array `keys`. */
function stubJwksFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(JWKS_BODY), { status: 200 })),
  );
}

function makeFakeJwt(sub: string, email: string, extra: Record<string, unknown> = {}) {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub, email, ...extra })).toString("base64url");
  return `${header}.${payload}.fake-signature`;
}

function makeContext(token?: string): any {
  return {
    req: {
      header: (name: string) =>
        name === "Authorization"
          ? `Bearer ${token ?? makeFakeJwt("user-1", "test@example.com")}`
          : undefined,
      query: () => undefined,
      raw: { headers: new Headers() },
    },
  };
}

let verifyToken: (typeof import("../auth"))["verifyToken"];
let DEFAULT_ORG_ID: string;
let normalizeRole: (typeof import("../auth"))["normalizeRole"];
let userHasRole: (typeof import("../auth"))["userHasRole"];
let requireRole: (typeof import("../auth"))["requireRole"];

beforeAll(async () => {
  const auth = await import("../auth");
  verifyToken = auth.verifyToken;
  DEFAULT_ORG_ID = auth.DEFAULT_ORG_ID;
  normalizeRole = auth.normalizeRole;
  userHasRole = auth.userHasRole;
  requireRole = auth.requireRole;
});

describe("verifyToken", () => {
  // Sem restaurar o global, o fetch stubado vaza para os outros arquivos da
  // suite e quebra testes que dependem do fetch real.
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    stubJwksFetch();
    mocks.query.mockReset();
    mocks.getCookie.mockReturnValue(undefined);
  });

  it("valida issuer e audience e prefere membership do perfil", async () => {
    mocks.jwtVerify.mockResolvedValueOnce({
      payload: {
        sub: "user-1",
        email: "token@example.com",
        organizationId: "org-from-token",
        role: "viewer",
      },
    });
    mocks.query.mockResolvedValueOnce({
      rows: [
        {
          user_id: "user-1",
          email: "db@example.com",
          role: "admin",
          organization_id: "org-from-db",
        },
      ],
    });

    const user = await verifyToken(makeContext(), env);

    expect(mocks.jwtVerify).toHaveBeenCalledWith(
      expect.any(String),
      expect.anything(),
      expect.objectContaining({
        issuer: env.NEON_AUTH_ISSUER,
        audience: env.NEON_AUTH_AUDIENCE,
      }),
    );
    expect(user).toEqual({
      uid: "user-1",
      email: "db@example.com",
      organizationId: "org-from-db",
      role: "admin",
    });
  });

  it("permite token valido sem org explicita usando fallback padrão", async () => {
    mocks.jwtVerify.mockResolvedValueOnce({
      payload: {
        sub: "user-2",
        email: "missing-org@example.com",
      },
    });
    mocks.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });

    const user = await verifyToken(
      makeContext(makeFakeJwt("user-2", "missing-org@example.com")),
      env,
    );

    expect(user).toEqual({
      uid: "user-2",
      email: "missing-org@example.com",
      organizationId: DEFAULT_ORG_ID,
      role: "viewer",
    });
  });

  it("usa organizationId explicito do token quando a consulta de perfil falha", async () => {
    mocks.jwtVerify.mockResolvedValueOnce({
      payload: {
        sub: "user-3",
        email: "fallback@example.com",
        organizationId: "org-from-token",
        role: "fisioterapeuta",
      },
    });
    mocks.query.mockRejectedValueOnce(new Error("database unavailable"));

    const user = await verifyToken(
      makeContext(
        makeFakeJwt("user-3", "fallback@example.com", {
          organizationId: "org-from-token",
          role: "fisioterapeuta",
        }),
      ),
      env,
    );

    expect(user).toEqual({
      uid: "user-3",
      email: "fallback@example.com",
      organizationId: "org-from-token",
      role: "fisioterapeuta",
    });
  });
});

describe("role helpers", () => {
  it("normalizes role names consistently", () => {
    expect(normalizeRole(" admin ")).toBe("admin");
    expect(normalizeRole("Owner")).toBe("owner");
    expect(normalizeRole(undefined)).toBeNull();
    expect(normalizeRole(null)).toBeNull();
  });

  it("returns true when user has an allowed primary role", () => {
    expect(userHasRole({ uid: "u1", organizationId: "org-1", role: "Admin" }, "admin")).toBe(true);
    expect(
      userHasRole({ uid: "u1", organizationId: "org-1", role: "owner" }, ["admin", "owner"]),
    ).toBe(true);
  });

  it("returns true when user has an allowed extra role", () => {
    expect(
      userHasRole(
        { uid: "u1", organizationId: "org-1", role: "viewer", roles: ["admin", "reporter"] },
        "admin",
      ),
    ).toBe(true);
  });

  it("returns false for users without allowed roles", () => {
    expect(userHasRole({ uid: "u1", organizationId: "org-1", role: "viewer" }, "admin")).toBe(
      false,
    );
  });

  it("returns a 403 from requireRole when the user is not authorized", async () => {
    const app = new Hono<any>();
    app.use("/*", (c, next) => {
      c.set("user", { uid: "u1", organizationId: "org-1", role: "viewer" });
      return next();
    });
    app.use("/*", requireRole("admin"));
    app.get("/test", (c) => c.json({ ok: true }));

    const res = await app.fetch(new Request("http://localhost/test"), env as any);
    expect(res.status).toBe(403);
  });

  it("allows access when the user has an allowed role", async () => {
    const app = new Hono<any>();
    app.use("/*", (c, next) => {
      c.set("user", { uid: "u1", organizationId: "org-1", role: "admin" });
      return next();
    });
    app.use("/*", requireRole(["admin", "owner"]));
    app.get("/test", (c) => c.json({ ok: true }));

    const res = await app.fetch(new Request("http://localhost/test"), env as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

/**
 * Regressao: a troca de createRemoteJWKSet por um key set LOCAL fez o cache do
 * JWKS nunca se atualizar. Quando o provedor rotaciona a chave de assinatura, o
 * key set em memoria fica velho e toda verificacao passa a falhar — 401 para
 * todo mundo — ate a isolate do Worker reciclar. Nao e falha de seguranca
 * (assinatura, issuer e audience seguem verificados), e sim de disponibilidade.
 */
describe("rotacao da chave de assinatura (JWKS)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockReset();
    mocks.getCookie.mockReturnValue(undefined);
  });

  it("rebusca o JWKS e revalida quando a chave muda", async () => {
    const buscas = vi.fn(async () => new Response(JSON.stringify(JWKS_BODY), { status: 200 }));
    vi.stubGlobal("fetch", buscas);

    // Primeira verificacao falha como se a chave em cache fosse a antiga;
    // depois da rebusca, a mesma token valida.
    mocks.jwtVerify
      .mockRejectedValueOnce(new Error("no applicable key found in the JSON Web Key Set"))
      .mockResolvedValueOnce({ payload: { sub: "u-rot", email: "rot@x.com", orgId: "org-1" } });
    mocks.query.mockResolvedValue({ rows: [] });

    const user = await verifyToken(makeContext(makeFakeJwt("u-rot", "rot@x.com")) as any, env);

    expect(user?.uid).toBe("u-rot");
    expect(mocks.jwtVerify).toHaveBeenCalledTimes(2);
    // O cache do JWKS e de modulo e ja vem quente dos testes acima, entao a
    // primeira chamada nao busca; a rebusca forcada e que gera este fetch.
    expect(buscas).toHaveBeenCalled();
  });
});

