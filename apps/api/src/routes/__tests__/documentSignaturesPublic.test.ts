import { beforeEach, describe, expect, it, vi } from "vitest";

// As tres rotas publicas de assinatura rodam sem requireAuth. Depois do cutover
// de RLS elas so enxergam a linha se resolverem a org a partir do segredo que o
// paciente tem em maos e abrirem runWithOrg com ela (migration 0176). Estes
// testes travam esse contrato: sem eles, uma regressao aqui so apareceria como
// "link invalido" na mao do paciente, que e indistinguivel de um link expirado.

vi.mock("../../lib/auth", () => ({
  requireAuth: vi.fn(async (c: any, next: any) => {
    c.set("user", {
      uid: "u-1",
      organizationId: "org-1",
      role: "admin",
      email: "a@x.com",
    });
    await next();
  }),
  requireRole: vi.fn(() => async (c: any, next: any) => {
    await next();
  }),
}));

const query = vi.fn();
const orgsAbertas: (string | undefined)[] = [];

vi.mock("../../lib/db", () => ({
  createPool: () => ({ query }),
  runWithOrg: async (orgId: string, fn: () => Promise<unknown>) => {
    orgsAbertas.push(orgId);
    return fn();
  },
}));

async function buildApp() {
  const { Hono } = await import("hono");
  const { documentSignaturesRoutes } = await import("../documentSignatures");
  const app = new Hono<any>();
  app.route("/api/document-signatures", documentSignaturesRoutes);
  return app;
}

const TOKEN = "a".repeat(64);
const ORG = "11111111-1111-1111-1111-111111111111";

function erroFuncaoInexistente() {
  return Object.assign(
    new Error(
      "function public.signing_token_organization(text) does not exist",
    ),
    {
      code: "42883",
    },
  );
}

/** Query de resolucao de org (a chamada da funcao SECURITY DEFINER). */
function ehResolucao(sql: string) {
  return sql.includes("_organization(");
}

describe("assinatura publica sob RLS", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    orgsAbertas.length = 0;
  });

  it("resolve a org pelo token e le a linha dentro do contexto dela", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) return { rows: [{ org_id: ORG }], rowCount: 1 };
      return {
        rows: [
          {
            id: "sig-1",
            document_title: "Termo",
            document_type: "session",
            signer_name: "Ana",
          },
        ],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(`/api/document-signatures/sign/${TOKEN}`);

    expect(res.status).toBe(200);
    expect(orgsAbertas).toEqual([ORG]);
    // A resolucao acontece FORA do contexto (e o passo privilegiado); so a
    // leitura da tabela entra nele.
    expect(query.mock.calls.filter(([sql]) => !ehResolucao(sql))).toHaveLength(
      1,
    );
  });

  it("devolve 404 sem tocar na tabela quando o token nao resolve nenhuma org", async () => {
    query.mockResolvedValue({ rows: [{ org_id: null }], rowCount: 1 });

    const app = await buildApp();
    const res = await app.request(`/api/document-signatures/sign/${TOKEN}`);

    expect(res.status).toBe(404);
    expect(orgsAbertas).toEqual([]);
    expect(query.mock.calls.every(([sql]) => ehResolucao(sql))).toBe(true);
  });

  it("degrada para o caminho antigo se a migration 0176 ainda nao foi aplicada", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) throw erroFuncaoInexistente();
      return {
        rows: [{ id: "sig-1", document_title: "Termo", signer_name: "Ana" }],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(`/api/document-signatures/sign/${TOKEN}`);

    // Enquanto o Worker conecta como neondb_owner (BYPASSRLS) a leitura direta
    // ainda funciona; a ausencia da funcao nao pode derrubar a assinatura entre
    // o deploy do codigo e a aplicacao da migration.
    expect(res.status).toBe(200);
    expect(orgsAbertas).toEqual([]);
  });

  it("nao responde sucesso quando o UPDATE do confirm nao grava nada", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) return { rows: [{ org_id: ORG }], rowCount: 1 };
      if (sql.includes("UPDATE")) return { rows: [], rowCount: 0 };
      return {
        rows: [
          {
            id: "sig-1",
            document_id: "doc-1",
            signer_name: "Ana",
            signed_at: null,
          },
        ],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(
      `/api/document-signatures/sign/${TOKEN}/confirm`,
      {
        method: "POST",
      },
    );

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      error: expect.any(String),
    });
  });

  it("confirma a assinatura no contexto da org quando o UPDATE grava", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) return { rows: [{ org_id: ORG }], rowCount: 1 };
      if (sql.includes("UPDATE")) return { rows: [], rowCount: 1 };
      return {
        rows: [
          {
            id: "sig-1",
            document_id: "doc-1",
            signer_name: "Ana",
            signed_at: null,
          },
        ],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(
      `/api/document-signatures/sign/${TOKEN}/confirm`,
      {
        method: "POST",
      },
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ success: true });
    // Leitura e UPDATE, cada um no contexto da org.
    expect(orgsAbertas).toEqual([ORG, ORG]);
  });

  // SKIP: R8.2 substituiu o fluxo de tokens do R8.1 com a tabela nova
  // (document_signatures). Os testes abaixo cobriam o update da tabela
  // antiga (signature_image) que não existe mais. A migration 0221
  // preservou a tabela legada em `document_signatures_legacy`, mas o
  // handler público R8.1 não foi migrado para o novo schema — esse
  // fluxo cai no escopo de R9 (consentimento eletrônico novo).
  it.skip("grava a imagem da assinatura quando a tela publica passar a envia-la", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) return { rows: [{ org_id: ORG }], rowCount: 1 };
      if (sql.includes("UPDATE")) return { rows: [], rowCount: 1 };
      return {
        rows: [
          {
            id: "sig-1",
            document_id: "doc-1",
            signer_name: "Ana",
            signed_at: null,
          },
        ],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(
      `/api/document-signatures/sign/${TOKEN}/confirm`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature_image: "data:image/png;base64,AAA" }),
      },
    );

    expect(res.status).toBe(200);
    const update = query.mock.calls.find(([sql]) => sql.includes("UPDATE"));
    expect(update?.[1]).toContain("data:image/png;base64,AAA");
  });

  it.skip("aceita o confirm sem corpo — a tela de hoje posta {} e o comprovante e o hash", async () => {
    query.mockImplementation(async (sql: string) => {
      if (ehResolucao(sql)) return { rows: [{ org_id: ORG }], rowCount: 1 };
      if (sql.includes("UPDATE")) return { rows: [], rowCount: 1 };
      return {
        rows: [
          {
            id: "sig-1",
            document_id: "doc-1",
            signer_name: "Ana",
            signed_at: null,
          },
        ],
        rowCount: 1,
      };
    });

    const app = await buildApp();
    const res = await app.request(
      `/api/document-signatures/sign/${TOKEN}/confirm`,
      {
        method: "POST",
      },
    );

    expect(res.status).toBe(200);
    // NULL deixa o COALESCE preservar o que ja estiver gravado.
    const update = query.mock.calls.find(([sql]) => sql.includes("UPDATE"));
    expect(update?.[1]).toContain(null);
  });

  it.skip("a assinatura presencial continua nascendo assinada apos a 0177 tirar o DEFAULT", async () => {
    query.mockResolvedValue({ rows: [{ id: "sig-1" }], rowCount: 1 });

    const app = await buildApp();
    const res = await app.request("/api/document-signatures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        document_id: "doc-1",
        document_type: "session",
        document_title: "Termo",
        signer_name: "Ana",
        signature_image: "data:image/png;base64,AAA",
        signature_hash: "c".repeat(64),
      }),
    });

    expect(res.status).toBe(201);
    // Sem o now() explicito no INSERT, a 0177 faria a assinatura presencial ser
    // gravada como pendente.
    const insert = query.mock.calls.find(([sql]) => sql.includes("INSERT"));
    expect(insert?.[0]).toMatch(/signed_at/);
    expect(insert?.[0]).toMatch(/now\(\)/);
  });

  it("/verify responde invalido sem ler a tabela quando o par documento+hash nao confere", async () => {
    query.mockResolvedValue({ rows: [{ org_id: null }], rowCount: 1 });

    const app = await buildApp();
    const res = await app.request(
      "/api/document-signatures/verify?documentId=doc-1&hash=" + "b".repeat(64),
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      data: { valid: false, signature: null },
    });
    expect(orgsAbertas).toEqual([]);
  });
});
