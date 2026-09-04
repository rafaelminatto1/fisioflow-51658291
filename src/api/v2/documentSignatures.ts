/**
 * API client para /api/document-signatures (R8.2).
 *
 * Quatro endpoints:
 *   - create():    POST /api/document-signatures
 *   - listForDoc(): GET  /api/document-signatures/document/:documentId
 *   - verify():    POST /api/document-signatures/:id/verify
 *   - revoke():    POST /api/document-signatures/:id/revoke
 *
 * Mesma forma do resto de src/api/v2/*.ts — wrapper fino sobre
 * `request()` que adiciona o JWT e devolve `{ data: ... }`.
 */

import { request } from "./base";

export type SignerRole = "patient" | "therapist" | "supervisor" | "witness";

export type SignatureMethod = "canvas" | "typed" | "uploaded_image";

export interface CreateSignatureRequest {
  documentId: string;
  signerName: string;
  signerRole: SignerRole;
  signatureMethod: SignatureMethod;
  signatureDataUrl: string;
  documentHash: string;
  geolocation?: { lat: number; lng: number; accuracy_m?: number } | null;
}

export interface CreateSignatureResponse {
  signatureId: string;
  signedAt: string;
  signatureHash: string;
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
  geolocation: {
    lat: number;
    lng: number;
    accuracy_m?: number;
  } | null;
  signedAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  revokeReason: string | null;
}

export interface ListSignaturesResponse {
  items: DocumentSignatureRecord[];
  nextCursor: { signedAt: string; id: string } | null;
}

export interface VerifySignatureResponse {
  valid: boolean;
  signedAt: string | null;
  signerName: string | null;
  signatureHash: string | null;
  documentHashMismatch: boolean;
  revoked: boolean;
}

export const documentSignaturesApi = {
  create: (data: CreateSignatureRequest) =>
    request<{ data: CreateSignatureResponse }>("/api/document-signatures", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  listForDoc: (documentId: string, params?: { limit?: number; cursorSignedAt?: string; cursorId?: string }) => {
    const search = new URLSearchParams();
    if (params?.limit != null) search.set("limit", String(params.limit));
    if (params?.cursorSignedAt) search.set("cursorSignedAt", params.cursorSignedAt);
    if (params?.cursorId) search.set("cursorId", params.cursorId);
    const qs = search.toString();
    return request<{ data: ListSignaturesResponse }>(
      `/api/document-signatures/document/${encodeURIComponent(documentId)}${qs ? `?${qs}` : ""}`,
    );
  },

  verify: (signatureId: string, currentDocumentHash: string) =>
    request<{ data: VerifySignatureResponse }>(
      `/api/document-signatures/${encodeURIComponent(signatureId)}/verify`,
      {
        method: "POST",
        body: JSON.stringify({ currentDocumentHash }),
      },
    ),

  revoke: (signatureId: string, reason: string) =>
    request<{ data: { signatureId: string; revokedAt: string } }>(
      `/api/document-signatures/${encodeURIComponent(signatureId)}/revoke`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
    ),
};
