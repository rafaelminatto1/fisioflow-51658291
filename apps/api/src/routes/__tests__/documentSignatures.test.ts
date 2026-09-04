/**
 * Testes da rota /api/document-signatures (R8.2).
 *
 * Cobre os 4 endpoints + a guarda de role do /:id/revoke:
 *   1. POST / cria assinatura, devolve 201 + { signatureId, signedAt,
 *      signatureHash }.
 *   2. POST / devolve 400 quando payload é inválido (signatureDataUrl
 *      vazio).
 *   3. GET /document/:documentId devolve 200 com lista paginada e
 *      nextCursor.
 *   4. POST /:id/verify devolve 200 com valid=true quando o hash bate.
 *   5. POST /:id/revoke devolve 403 quando o usuário NÃO é admin nem
 *      supervisor; devolve 200 quando é admin.
 *
 * O `SignatureAgent` é mockado inteiro — não passa por `getRawSql` real
 * nem pelo node:crypto.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

const FAKE_ORG = "00000000-0000-4000-8000-000000000099";
const FAKE_DOC = "00000000-0000-4000-8000-000000000010";
const FAKE_SIG = "00000000-0000-4000-8000-000000000011";

let userRoles: string[] = ["therapist"];

vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    c.set("user", {
      uid: "user-1",
      organizationId: FAKE_ORG,
      email: "test@test.com",
      role: userRoles[0] ?? "therapist",
      roles: userRoles,
    });
    await next();
  },
  requireRole: (allowed: string | string[]) => async (c: any, next: any) => {
    const allowedList = Array.isArray(allowed) ? allowed : [allowed];
    const allowedNorm = allowedList.map((r) => String(r).toLowerCase());
    const has = userRoles.some((r) => allowedNorm.includes(String(r).toLowerCase()));
    if (!has) return c.json({ error: "admin_only" }, 403);
    await next();
  },
}));

const mockAgent = {
  requestSignature: vi.fn(),
  getSignaturesForDocument: vi.fn(),
  verifySignature: vi.fn(),
  revokeSignature: vi.fn(),
};

vi.mock("../../agents/subagents/SignatureAgent", () => ({
  SignatureAgent: vi.fn(function () {
    return mockAgent;
  }),
}));

const env: any = { AI: { run: vi.fn() } };

async function buildApp() {
  const { documentSignaturesRoutes } = await import("../documentSignatures");
  const app = new Hono<any>();
  // Sem trailing slash para casar com a forma como o index.ts monta
  // (`["/api/document-signatures", documentSignaturesRoutes]`).
  app.route("/document-signatures", documentSignaturesRoutes);
  return app;
}

const baseHeaders = { "Content-Type": "application/json" };

describe("documentSignaturesRoutes (R8.2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userRoles = ["therapist"];
  });

  // ------------------------------ POST / (happy)
  it("POST / cria assinatura e devolve 201 com signatureId/signedAt/signatureHash", async () => {
    mockAgent.requestSignature.mockResolvedValueOnce({
      signatureId: FAKE_SIG,
      signedAt: "2026-09-03T12:00:00.000Z",
      signatureHash:
        "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
    });

    const app = await buildApp();
    const res = await app.request(
      "/document-signatures",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          documentId: FAKE_DOC,
          signerName: "Maria Souza",
          signerRole: "patient",
          signatureMethod: "canvas",
          signatureDataUrl: "data:image/png;base64,AAA",
          documentHash:
            "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        }),
      },
      env,
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      data: { signatureId: string; signedAt: string; signatureHash: string };
    };
    expect(body.data.signatureId).toBe(FAKE_SIG);
    expect(body.data.signedAt).toBe("2026-09-03T12:00:00.000Z");
    expect(body.data.signatureHash).toMatch(/^[0-9a-f]{64}$/);

    // O agent recebeu o organizationId do JWT e os dados do payload.
    expect(mockAgent.requestSignature).toHaveBeenCalledTimes(1);
    const args = mockAgent.requestSignature.mock.calls[0][0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.documentId).toBe(FAKE_DOC);
    expect(args.signerName).toBe("Maria Souza");
    expect(args.signerRole).toBe("patient");
    expect(args.signatureMethod).toBe("canvas");
    expect(args.documentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  // ------------------------------ POST / (validation)
  it("POST / devolve 400 quando signatureDataUrl é vazio", async () => {
    const app = await buildApp();
    const res = await app.request(
      "/document-signatures",
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          documentId: FAKE_DOC,
          signerName: "Maria",
          signerRole: "patient",
          signatureMethod: "canvas",
          signatureDataUrl: "",
          documentHash: "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        }),
      },
      env,
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/signatureDataUrl/);
    expect(mockAgent.requestSignature).not.toHaveBeenCalled();
  });

  // ------------------------------ GET /document/:documentId (list paginada)
  it("GET /document/:documentId devolve 200 com lista e nextCursor", async () => {
    mockAgent.getSignaturesForDocument.mockResolvedValueOnce({
      items: [
        {
          id: FAKE_SIG,
          documentId: FAKE_DOC,
          signerId: "user-1",
          signerName: "Maria",
          signerRole: "patient",
          signatureMethod: "canvas",
          signatureHash: "h1",
          documentHash: "d1",
          ip: "192.0.2.1",
          userAgent: "ua",
          geolocation: null,
          signedAt: "2026-09-03T12:00:00.000Z",
          revokedAt: null,
          revokedBy: null,
          revokeReason: null,
        },
      ],
      nextCursor: { signedAt: "2026-09-02T12:00:00.000Z", id: "sig-prev" },
    });

    const app = await buildApp();
    const res = await app.request(
      `/document-signatures/document/${FAKE_DOC}?limit=10&cursorSignedAt=2026-09-01T00:00:00.000Z&cursorId=00000000-0000-4000-8000-000000000aaa`,
      { method: "GET", headers: baseHeaders },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: {
        items: Array<{ id: string; documentId: string }>;
        nextCursor: { signedAt: string; id: string } | null;
      };
    };
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0]?.id).toBe(FAKE_SIG);
    expect(body.data.nextCursor).toEqual({
      signedAt: "2026-09-02T12:00:00.000Z",
      id: "sig-prev",
    });

    // O agent recebeu os params do cursor e o limit.
    const args = mockAgent.getSignaturesForDocument.mock.calls[0][0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.documentId).toBe(FAKE_DOC);
    expect(args.limit).toBe(10);
    expect(args.cursorSignedAt).toBe("2026-09-01T00:00:00.000Z");
    expect(args.cursorId).toBe("00000000-0000-4000-8000-000000000aaa");
  });

  // ------------------------------ POST /:id/verify (valid)
  it("POST /:id/verify devolve 200 com valid=true quando o hash bate e a assinatura não foi revogada", async () => {
    mockAgent.verifySignature.mockResolvedValueOnce({
      valid: true,
      signedAt: "2026-09-03T12:00:00.000Z",
      signerName: "Maria",
      signatureHash: "abc",
      documentHashMismatch: false,
      revoked: false,
    });

    const app = await buildApp();
    const res = await app.request(
      `/document-signatures/${FAKE_SIG}/verify`,
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({
          currentDocumentHash:
            "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
        }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { valid: boolean; documentHashMismatch: boolean; revoked: boolean };
    };
    expect(body.data.valid).toBe(true);
    expect(body.data.documentHashMismatch).toBe(false);
    expect(body.data.revoked).toBe(false);

    const args = mockAgent.verifySignature.mock.calls[0][0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.signatureId).toBe(FAKE_SIG);
    expect(args.currentDocumentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  // ------------------------------ POST /:id/revoke (sem permissão)
  it("POST /:id/revoke devolve 403 quando o usuário NÃO é admin nem supervisor", async () => {
    userRoles = ["therapist"]; // explicit

    const app = await buildApp();
    const res = await app.request(
      `/document-signatures/${FAKE_SIG}/revoke`,
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ reason: "Erro de identidade" }),
      },
      env,
    );

    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("admin_only");
    // requireRole bloqueia antes do agent.
    expect(mockAgent.revokeSignature).not.toHaveBeenCalled();
  });

  // ------------------------------ POST /:id/revoke (admin ok)
  it("POST /:id/revoke devolve 200 quando admin dispara o revoke", async () => {
    userRoles = ["admin"];
    mockAgent.revokeSignature.mockResolvedValueOnce({
      signatureId: FAKE_SIG,
      revokedAt: "2026-09-04T10:00:00.000Z",
    });

    const app = await buildApp();
    const res = await app.request(
      `/document-signatures/${FAKE_SIG}/revoke`,
      {
        method: "POST",
        headers: baseHeaders,
        body: JSON.stringify({ reason: "Erro de identidade do signatário" }),
      },
      env,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { signatureId: string; revokedAt: string };
    };
    expect(body.data.signatureId).toBe(FAKE_SIG);
    expect(body.data.revokedAt).toBe("2026-09-04T10:00:00.000Z");

    const args = mockAgent.revokeSignature.mock.calls[0][0];
    expect(args.organizationId).toBe(FAKE_ORG);
    expect(args.signatureId).toBe(FAKE_SIG);
    expect(args.revokedBy).toBe("user-1"); // uid do mock requireAuth
    expect(args.reason).toBe("Erro de identidade do signatário");
  });
});
