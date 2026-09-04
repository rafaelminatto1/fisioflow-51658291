/**
 * SignatureAgent (R8.2) — assinaturas digitais de documentos.
 *
 * Camada de domínio sobre a tabela `document_signatures` (migration 0221).
 * Quatro métodos públicos:
 *
 *   1. requestSignature
 *      Persiste uma assinatura. Calcula SHA-256 do signatureDataUrl com
 *      `node:crypto` (Workers expõe o módulo), grava e devolve
 *      { signatureId, signedAt, signatureHash }. O `documentHash` chega
 *      pronto do cliente (o cliente já tem o documento) e é gravado
 *      sem alteração.
 *
 *   2. getSignaturesForDocument
 *      Lista paginada das assinaturas de um documento, ordem
 *      `signed_at DESC`. Cursor por `signedAt` + `id` (tiebreaker).
 *
 *   3. verifySignature
 *      Compara o hash do documento atual (passado pelo cliente) com o
 *      `document_hash` gravado no momento da assinatura. Devolve:
 *        - `valid: true`  se a linha existe, não foi revogada e
 *                        `documentHash === currentDocumentHash`;
 *        - `valid: false` em qualquer outra situação, com
 *          `documentHashMismatch: true` quando o hash divergiu.
 *
 *   4. revokeSignature
 *      Soft-revoke. UPDATE apenas em `revoked_at`, `revoked_by`,
 *      `revoke_reason`. NUNCA toca em `signature_hash`,
 *      `document_hash`, `signed_at` ou nos metadados forenses (LGPD).
 *
 * Imutabilidade: o agente não expõe método de update dos hashes; o
 * único UPDATE é o soft-revoke. Vê a migration 0221 (sem TRIGGER de
 * imutabilidade hoje, mas o agente é o ÚNICO caminho de escrita).
 *
 * RLS: toda query usa `getRawSql(env, "write")` (escopo RLS via
 * `app.org_id`). As policies em `document_signatures` filtram por
 * `organization_id`, e o `organizationId` é passado em todas as queries
 * como segundo cinto + suspensório.
 */

import { createHash } from "node:crypto";
import { getRawSql } from "../../lib/db";
import type { Env } from "../../types/env";

export const SIGNER_ROLES = [
  "patient",
  "therapist",
  "supervisor",
  "witness",
] as const;
export type SignerRole = (typeof SIGNER_ROLES)[number];

export const SIGNATURE_METHODS = [
  "canvas",
  "typed",
  "uploaded_image",
] as const;
export type SignatureMethod = (typeof SIGNATURE_METHODS)[number];

export interface RequestSignatureArgs {
  documentId: string;
  signerId: string;
  signerName: string;
  signerRole: SignerRole;
  /** PNG base64 (canvas) ou texto (typed) — o que entra no SHA-256. */
  signatureDataUrl: string;
  signatureMethod: SignatureMethod;
  /** SHA-256 do documento no momento da assinatura (cliente calcula). */
  documentHash: string;
  ip?: string | null;
  userAgent?: string | null;
  geolocation?: { lat: number; lng: number; accuracy_m?: number } | null;
  organizationId: string;
  env: Env;
}

export interface RequestSignatureResult {
  signatureId: string;
  signedAt: string;
  signatureHash: string;
}

export interface GetSignaturesArgs {
  documentId: string;
  organizationId: string;
  env: Env;
  limit?: number;
  /** Cursor: ISO string do signed_at do último item devolvido. */
  cursorSignedAt?: string;
  cursorId?: string;
}

export interface DocumentSignatureRecord {
  id: string;
  documentId: string;
  signerId: string;
  signerName: string;
  signerRole: SignerRole;
  signatureMethod: SignatureMethod;
  signatureHash: string;
  documentHash: string;
  ip: string | null;
  userAgent: string | null;
  geolocation: { lat: number; lng: number; accuracy_m?: number } | null;
  signedAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  revokeReason: string | null;
}

export interface GetSignaturesResult {
  items: DocumentSignatureRecord[];
  /** Próximo cursor ou null quando acabou. */
  nextCursor: { signedAt: string; id: string } | null;
}

export interface VerifySignatureArgs {
  signatureId: string;
  organizationId: string;
  /** Hash atual do documento, calculado pelo cliente. */
  currentDocumentHash: string;
  env: Env;
}

export interface VerifySignatureResult {
  valid: boolean;
  signedAt: string | null;
  signerName: string | null;
  signatureHash: string | null;
  documentHashMismatch: boolean;
  revoked: boolean;
}

export interface RevokeSignatureArgs {
  signatureId: string;
  organizationId: string;
  revokedBy: string;
  reason: string;
  env: Env;
}

export interface RevokeSignatureResult {
  signatureId: string;
  revokedAt: string;
}

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function toIsoString(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export class SignatureAgent {
  /**
   * Persiste uma nova assinatura. Calcula o `signature_hash` a partir
   * do `signatureDataUrl` e devolve o ID gerado.
   *
   * O `organizationId` é obrigatório e gravado na linha — é o tenant
   * sob o qual a RLS vai enxergar a assinatura depois.
   */
  async requestSignature(args: RequestSignatureArgs): Promise<RequestSignatureResult> {
    const {
      documentId,
      signerId,
      signerName,
      signerRole,
      signatureDataUrl,
      signatureMethod,
      documentHash,
      ip,
      userAgent,
      geolocation,
      organizationId,
      env,
    } = args;

    if (!signatureDataUrl) {
      throw new Error("signatureDataUrl é obrigatório");
    }
    if (!documentHash) {
      throw new Error("documentHash é obrigatório");
    }

    const signatureHash = sha256Hex(signatureDataUrl);

    const sql = getRawSql(env, "write");
    const result = await sql<{ id: string; signed_at: string }>`
      INSERT INTO document_signatures (
        organization_id, document_id,
        signer_id, signer_name, signer_role,
        signature_method,
        signature_hash, document_hash,
        ip, user_agent, geolocation
      )
      VALUES (
        ${organizationId}::uuid,
        ${documentId}::uuid,
        ${signerId},
        ${signerName},
        ${signerRole},
        ${signatureMethod},
        ${signatureHash},
        ${documentHash},
        ${ip ?? null}::inet,
        ${userAgent ?? null},
        ${geolocation ? JSON.stringify(geolocation) : null}::jsonb
      )
      RETURNING id, signed_at
    `;

    const row = result.rows[0];
    if (!row) {
      throw new Error("Falha ao persistir assinatura (nenhuma linha retornada)");
    }
    return {
      signatureId: row.id,
      signedAt:
        toIsoString(row.signed_at),
      signatureHash,
    };
  }

  /**
   * Lista as assinaturas de um documento, ordem `signed_at DESC, id DESC`.
   * Paginação por cursor (mais robusta contra inserções concorrentes
   * do que OFFSET).
   */
  async getSignaturesForDocument(args: GetSignaturesArgs): Promise<GetSignaturesResult> {
    const {
      documentId,
      organizationId,
      env,
      limit = DEFAULT_PAGE_SIZE,
      cursorSignedAt,
      cursorId,
    } = args;

    const clampedLimit = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
    const sql = getRawSql(env, "read");

    const result = await sql<{
      id: string;
      document_id: string;
      signer_id: string;
      signer_name: string;
      signer_role: SignerRole;
      signature_method: SignatureMethod;
      signature_hash: string;
      document_hash: string;
      ip: string | null;
      user_agent: string | null;
      geolocation: { lat: number; lng: number; accuracy_m?: number } | null;
      signed_at: string;
      revoked_at: string | null;
      revoked_by: string | null;
      revoke_reason: string | null;
    }>`
      SELECT
        id, document_id, signer_id, signer_name, signer_role, signature_method,
        signature_hash, document_hash, ip::text AS ip, user_agent, geolocation,
        signed_at, revoked_at, revoked_by, revoke_reason
      FROM document_signatures
      WHERE organization_id = ${organizationId}::uuid
        AND document_id = ${documentId}::uuid
        AND (
          ${cursorSignedAt ?? null}::timestamptz IS NULL
          OR (signed_at, id) < (${cursorSignedAt ?? null}::timestamptz, ${cursorId ?? null}::uuid)
        )
      ORDER BY signed_at DESC, id DESC
      LIMIT ${clampedLimit + 1}
    `;

    const rows = result.rows ?? [];
    const hasMore = rows.length > clampedLimit;
    const page = hasMore ? rows.slice(0, clampedLimit) : rows;

    const items: DocumentSignatureRecord[] = page.map((r) => ({
      id: r.id,
      documentId: r.document_id,
      signerId: r.signer_id,
      signerName: r.signer_name,
      signerRole: r.signer_role,
      signatureMethod: r.signature_method,
      signatureHash: r.signature_hash,
      documentHash: r.document_hash,
      ip: r.ip,
      userAgent: r.user_agent,
      geolocation: r.geolocation ?? null,
      signedAt:
        toIsoString(r.signed_at),
      revokedAt:
        toIsoString(r.revoked_at),
      revokedBy: r.revoked_by,
      revokeReason: r.revoke_reason,
    }));

    const last = items[items.length - 1];
    const nextCursor = hasMore && last
      ? { signedAt: last.signedAt, id: last.id }
      : null;

    return { items, nextCursor };
  }

  /**
   * Compara o hash atual do documento com o gravado na assinatura.
   *
   * A regra:
   *   - `valid: true`  ⇔ a linha existe, não foi revogada, e
   *     `documentHash === currentDocumentHash`.
   *   - `documentHashMismatch: true` quando o hash divergiu (a
   *     assinatura existe mas o documento mudou).
   *   - `revoked: true` quando a assinatura foi soft-revogada.
   */
  async verifySignature(args: VerifySignatureArgs): Promise<VerifySignatureResult> {
    const { signatureId, organizationId, currentDocumentHash, env } = args;
    const sql = getRawSql(env, "read");

    const result = await sql<{
      signature_hash: string;
      document_hash: string;
      signer_name: string;
      signed_at: string;
      revoked_at: string | null;
    }>`
      SELECT signature_hash, document_hash, signer_name, signed_at, revoked_at
      FROM document_signatures
      WHERE organization_id = ${organizationId}::uuid
        AND id = ${signatureId}::uuid
      LIMIT 1
    `;

    const row = result.rows[0];
    if (!row) {
      return {
        valid: false,
        signedAt: null,
        signerName: null,
        signatureHash: null,
        documentHashMismatch: false,
        revoked: false,
      };
    }

    const revoked = row.revoked_at !== null;
    const documentHashMismatch = row.document_hash !== currentDocumentHash;
    const valid = !revoked && !documentHashMismatch;

    return {
      valid,
      signedAt: toIsoString(row.signed_at),
      signerName: row.signer_name,
      signatureHash: row.signature_hash,
      documentHashMismatch,
      revoked,
    };
  }

  /**
   * Soft-revoke. Grava `revoked_at`, `revoked_by`, `revoke_reason`.
   * NUNCA toca em `signature_hash`, `document_hash` ou `signed_at`
   * (LGPD: valor probatório precisa sobreviver ao revoke).
   *
   * Devolve erro se a linha já estava revogada — a idempotência é
   * responsabilidade de quem chama (rota, em geral 409).
   */
  async revokeSignature(args: RevokeSignatureArgs): Promise<RevokeSignatureResult> {
    const { signatureId, organizationId, revokedBy, reason, env } = args;
    const sql = getRawSql(env, "write");

    const result = await sql<{ id: string; revoked_at: string }>`
      UPDATE document_signatures
      SET revoked_at = now(),
          revoked_by = ${revokedBy},
          revoke_reason = ${reason}
      WHERE organization_id = ${organizationId}::uuid
        AND id = ${signatureId}::uuid
        AND revoked_at IS NULL
      RETURNING id, revoked_at
    `;

    const row = result.rows[0];
    if (!row) {
      // Dois motivos possíveis: (a) linha não existe / outra org, ou
      // (b) já estava revogada. Para o agente o erro é o mesmo — a
      // rota decide a resposta HTTP.
      throw new Error("Assinatura não encontrada ou já revogada");
    }

    return {
      signatureId: row.id,
      revokedAt: toIsoString(row.revoked_at),
    };
  }
}
