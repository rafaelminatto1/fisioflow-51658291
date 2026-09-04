/**
 * Testes do SignatureAgent (R8.2).
 *
 * Estratégia: mockar `getRawSql` e validar:
 *   1. requestSignature calcula SHA-256 do signatureDataUrl e
 *      persiste com INSERT; devolve { signatureId, signedAt,
 *      signatureHash }.
 *   2. getSignaturesForDocument executa SELECT com paginação por
 *      cursor e devolve `nextCursor` quando há mais resultados.
 *   3. verifySignature compara hashes e devolve valid=true somente
 *      quando `documentHash` bate E não está revogada; preenche
 *      `documentHashMismatch` quando diverge.
 *   4. revokeSignature executa UPDATE apenas em revoked_at /
 *      revoked_by / revoke_reason e devolve erro se já revogada.
 *
 * O mock de `getRawSql` recebe `strings` (TemplateStringsArray) +
 * `values` (parâmetros interpolados) — não `(text, params)`. O
 * helper `flattenSql` reconstrói a string concatenada.
 */

import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSql = vi.hoisted(() => vi.fn());

vi.mock("../../../lib/db", () => ({
  getRawSql: vi.fn(() => mockSql),
}));

import { SignatureAgent } from "../SignatureAgent";

const FAKE_ORG = "00000000-0000-4000-8000-000000000001";
const FAKE_DOC = "00000000-0000-4000-8000-000000000002";
const FAKE_SIGNER = "user-abc-123";

function makeEnv() {
  return {
    ENVIRONMENT: "test",
    AI: { run: vi.fn() },
  } as any;
}

/** Reconstroi a string SQL a partir do template literal. */
function flattenSql(args: unknown[]): { sql: string; values: unknown[] } {
  const strings = args[0] as readonly string[];
  const values = args.slice(1);
  let sql = "";
  for (let i = 0; i < strings.length; i++) {
    sql += strings[i];
    if (i < values.length) sql += `$${i + 1}`;
  }
  return { sql, values };
}

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

describe("SignatureAgent", () => {
  let agent: SignatureAgent;
  let env: any;

  beforeEach(() => {
    mockSql.mockReset();
    env = makeEnv();
    agent = new SignatureAgent();
  });

  // ----------------------------- 1. requestSignature (happy)
  it("requestSignature calcula SHA-256 do signatureDataUrl, persiste e devolve id/hash/signedAt", async () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABAQMAAAAl21bKAAAAA1BMVEUAAACnej3aAAAAAXRSTlMAQObYZgAAAApJREFUeJxjAAAAAgABz8g15QAAAABJRU5ErkJggg==";
    const docHash = sha256("documento-pdf-original");

    mockSql.mockResolvedValueOnce({
      rows: [{ id: "sig-001", signed_at: new Date("2026-09-03T12:00:00.000Z") }],
      rowCount: 1,
    });

    const result = await agent.requestSignature({
      documentId: FAKE_DOC,
      signerId: FAKE_SIGNER,
      signerName: "Maria Souza",
      signerRole: "patient",
      signatureDataUrl: dataUrl,
      signatureMethod: "canvas",
      documentHash: docHash,
      ip: "192.0.2.10",
      userAgent: "Mozilla/5.0",
      geolocation: { lat: -23.55, lng: -46.63, accuracy_m: 50 },
      organizationId: FAKE_ORG,
      env,
    });

    expect(result.signatureId).toBe("sig-001");
    expect(result.signedAt).toBe("2026-09-03T12:00:00.000Z");
    expect(result.signatureHash).toBe(sha256(dataUrl));

    // Verifica a query — INSERT com os hashes corretos.
    expect(mockSql).toHaveBeenCalledTimes(1);
    const call = flattenSql(mockSql.mock.calls[0]);
    expect(call.sql).toMatch(/INSERT INTO document_signatures/i);
    expect(call.sql).toMatch(/signature_hash/);
    expect(call.sql).toMatch(/document_hash/);

    // 11 valores: org, doc, signerId, signerName, signerRole,
    // signatureMethod, signatureHash, documentHash, ip, userAgent, geo.
    expect(call.values[0]).toBe(FAKE_ORG);
    expect(call.values[1]).toBe(FAKE_DOC);
    expect(call.values[2]).toBe(FAKE_SIGNER);
    expect(call.values[3]).toBe("Maria Souza");
    expect(call.values[4]).toBe("patient");
    expect(call.values[5]).toBe("canvas");
    expect(call.values[6]).toBe(sha256(dataUrl));
    expect(call.values[7]).toBe(docHash);
    expect(call.values[8]).toBe("192.0.2.10");
    expect(call.values[9]).toBe("Mozilla/5.0");
    expect(String(call.values[10])).toMatch(/-23\.55/);
  });

  // ----------------------------- 2. getSignaturesForDocument (paginated)
  it("getSignaturesForDocument devolve items + nextCursor quando há mais resultados", async () => {
    const isoNow = "2026-09-03T12:00:00.000Z";
    const isoPrev = "2026-09-02T12:00:00.000Z";

    // Pediu limit=2; o agent busca 3 (limit + 1) para detectar hasMore.
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "sig-1",
          document_id: FAKE_DOC,
          signer_id: FAKE_SIGNER,
          signer_name: "Maria",
          signer_role: "patient",
          signature_method: "canvas",
          signature_hash: "h1",
          document_hash: "d1",
          ip: "192.0.2.1",
          user_agent: "ua",
          geolocation: null,
          signed_at: new Date(isoNow),
          revoked_at: null,
          revoked_by: null,
          revoke_reason: null,
        },
        {
          id: "sig-2",
          document_id: FAKE_DOC,
          signer_id: FAKE_SIGNER,
          signer_name: "João",
          signer_role: "therapist",
          signature_method: "typed",
          signature_hash: "h2",
          document_hash: "d2",
          ip: null,
          user_agent: null,
          geolocation: null,
          signed_at: new Date(isoPrev),
          revoked_at: null,
          revoked_by: null,
          revoke_reason: null,
        },
        {
          id: "sig-3",
          document_id: FAKE_DOC,
          signer_id: FAKE_SIGNER,
          signer_name: "Ana",
          signer_role: "supervisor",
          signature_method: "canvas",
          signature_hash: "h3",
          document_hash: "d3",
          ip: null,
          user_agent: null,
          geolocation: null,
          signed_at: new Date("2026-09-01T12:00:00.000Z"),
          revoked_at: null,
          revoked_by: null,
          revoke_reason: null,
        },
      ],
      rowCount: 3,
    });

    const result = await agent.getSignaturesForDocument({
      documentId: FAKE_DOC,
      organizationId: FAKE_ORG,
      env,
      limit: 2,
    });

    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.id).toBe("sig-1");
    expect(result.items[0]?.signedAt).toBe(isoNow);
    expect(result.items[1]?.id).toBe("sig-2");
    expect(result.nextCursor).toEqual({ signedAt: isoPrev, id: "sig-2" });

    // Verifica que limit+1 (3) foi pedido e ordenação DESC.
    const call = flattenSql(mockSql.mock.calls[0]);
    expect(call.sql).toMatch(/SELECT/i);
    expect(call.sql).toMatch(/ORDER BY signed_at DESC/);
    // Placeholders, na ordem em que aparecem no template:
    //   $1=org $2=doc $3=cursorSignedAt $4=cursorSignedAt $5=cursorId $6=limit+1.
    expect(call.values[0]).toBe(FAKE_ORG);
    expect(call.values[1]).toBe(FAKE_DOC);
    expect(call.values[2]).toBeNull();
    expect(call.values[3]).toBeNull();
    expect(call.values[4]).toBeNull();
    expect(call.values[5]).toBe(3); // limit + 1
  });

  it("getSignaturesForDocument devolve nextCursor=null quando a página enche exatamente", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "sig-only",
          document_id: FAKE_DOC,
          signer_id: FAKE_SIGNER,
          signer_name: "Maria",
          signer_role: "patient",
          signature_method: "canvas",
          signature_hash: "h",
          document_hash: "d",
          ip: null,
          user_agent: null,
          geolocation: null,
          signed_at: new Date("2026-09-03T12:00:00.000Z"),
          revoked_at: null,
          revoked_by: null,
          revoke_reason: null,
        },
      ],
      rowCount: 1,
    });

    const result = await agent.getSignaturesForDocument({
      documentId: FAKE_DOC,
      organizationId: FAKE_ORG,
      env,
      limit: 1,
    });

    expect(result.items).toHaveLength(1);
    expect(result.nextCursor).toBeNull();
  });

  // ----------------------------- 3. verifySignature
  it("verifySignature devolve valid=true e documentHashMismatch=false quando o hash bate e não foi revogada", async () => {
    const docHash = sha256("doc");
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          signature_hash: sha256("sig"),
          document_hash: docHash,
          signer_name: "Maria",
          signed_at: new Date("2026-09-03T12:00:00.000Z"),
          revoked_at: null,
        },
      ],
      rowCount: 1,
    });

    const result = await agent.verifySignature({
      signatureId: "sig-001",
      organizationId: FAKE_ORG,
      currentDocumentHash: docHash,
      env,
    });

    expect(result.valid).toBe(true);
    expect(result.documentHashMismatch).toBe(false);
    expect(result.revoked).toBe(false);
    expect(result.signerName).toBe("Maria");
    expect(result.signatureHash).toBe(sha256("sig"));
    expect(result.signedAt).toBe("2026-09-03T12:00:00.000Z");
  });

  it("verifySignature devolve valid=false e documentHashMismatch=true quando o hash divergiu", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          signature_hash: sha256("sig"),
          document_hash: sha256("doc-original"),
          signer_name: "Maria",
          signed_at: new Date("2026-09-03T12:00:00.000Z"),
          revoked_at: null,
        },
      ],
      rowCount: 1,
    });

    const result = await agent.verifySignature({
      signatureId: "sig-001",
      organizationId: FAKE_ORG,
      currentDocumentHash: sha256("doc-MODIFICADO"),
      env,
    });

    expect(result.valid).toBe(false);
    expect(result.documentHashMismatch).toBe(true);
    expect(result.revoked).toBe(false);
  });

  it("verifySignature devolve valid=false e revoked=true quando a assinatura foi soft-revogada", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          signature_hash: sha256("sig"),
          document_hash: sha256("doc"),
          signer_name: "Maria",
          signed_at: new Date("2026-09-03T12:00:00.000Z"),
          revoked_at: new Date("2026-09-04T12:00:00.000Z"),
        },
      ],
      rowCount: 1,
    });

    const result = await agent.verifySignature({
      signatureId: "sig-001",
      organizationId: FAKE_ORG,
      currentDocumentHash: sha256("doc"),
      env,
    });

    expect(result.valid).toBe(false);
    expect(result.revoked).toBe(true);
    expect(result.documentHashMismatch).toBe(false);
  });

  it("verifySignature devolve valid=false (tudo null) quando a assinatura não existe", async () => {
    mockSql.mockResolvedValueOnce({ rows: [], rowCount: 0 });

    const result = await agent.verifySignature({
      signatureId: "sig-inexistente",
      organizationId: FAKE_ORG,
      currentDocumentHash: sha256("doc"),
      env,
    });

    expect(result.valid).toBe(false);
    expect(result.signedAt).toBeNull();
    expect(result.signerName).toBeNull();
    expect(result.signatureHash).toBeNull();
    expect(result.revoked).toBe(false);
    expect(result.documentHashMismatch).toBe(false);
  });

  // ----------------------------- 4. revokeSignature
  it("revokeSignature executa UPDATE apenas em revoked_at/revoked_by/revoke_reason e devolve id+timestamp", async () => {
    mockSql.mockResolvedValueOnce({
      rows: [
        {
          id: "sig-001",
          revoked_at: new Date("2026-09-04T10:00:00.000Z"),
        },
      ],
      rowCount: 1,
    });

    const result = await agent.revokeSignature({
      signatureId: "sig-001",
      organizationId: FAKE_ORG,
      revokedBy: "admin-1",
      reason: "Erro de identidade do signatário",
      env,
    });

    expect(result.signatureId).toBe("sig-001");
    expect(result.revokedAt).toBe("2026-09-04T10:00:00.000Z");

    const call = flattenSql(mockSql.mock.calls[0]);
    expect(call.sql).toMatch(/UPDATE document_signatures/i);
    // Imutabilidade LGPD: o UPDATE nunca toca signature_hash nem
    // document_hash. O SET lista apenas as 3 colunas de revoke.
    expect(call.sql).toMatch(/SET revoked_at = now\(\)/i);
    expect(call.sql).toMatch(/revoked_by/);
    expect(call.sql).toMatch(/revoke_reason/);
    expect(call.sql).not.toMatch(/SET signature_hash/i);
    expect(call.sql).not.toMatch(/SET document_hash/i);
    expect(call.sql).not.toMatch(/SET signed_at/i);
    // Filtro defensivo: só assina o revoke onde revoked_at IS NULL.
    expect(call.sql).toMatch(/revoked_at IS NULL/i);

    expect(call.values[0]).toBe("admin-1");
    expect(call.values[1]).toBe("Erro de identidade do signatário");
    expect(call.values[2]).toBe(FAKE_ORG);
    expect(call.values[3]).toBe("sig-001");
  });

  it("revokeSignature lança erro quando a assinatura não existe ou já foi revogada", async () => {
    mockSql.mockResolvedValueOnce({ rows: [], rowCount: 0 });

    await expect(
      agent.revokeSignature({
        signatureId: "sig-inexistente",
        organizationId: FAKE_ORG,
        revokedBy: "admin-1",
        reason: "teste",
        env,
      }),
    ).rejects.toThrow(/não encontrada ou já revogada/);
  });
});
