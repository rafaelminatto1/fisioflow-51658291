/**
 * Document Digital Signatures Schema (R8.2)
 *
 * Tabela `document_signatures` — espelho Drizzle da migration 0221.
 * A migração 0221 RENOMEIA a tabela legada do R8.1 (consentimento
 * eletrônico) para `document_signatures_legacy` e cria esta do zero.
 *
 * Decisões:
 *   - `signer_id` é TEXT, não UUID. No R8.1 o `signer_id` do paciente
 *     é o uid do Neon Auth (TEXT). Manter TEXT para que therapists e
 *     witnesses (que também são usuários do Neon Auth) usem o mesmo
 *     tipo de coluna.
 *   - `organization_id` e `document_id` são UUID NOT NULL mas SEM
 *     REFERENCES no schema. As FKs ficam a cargo do banco (migration
 *     0221 não as declara para não brigar com o RLS via BYPASSRLS do
 *     runtime). Mesmo padrão da tabela `patient_embeddings` (R8.1).
 *   - `geolocation` JSONB — tipada como `unknown` no Drizzle; a rota
 *     valida shape com Zod antes de gravar.
 *   - `ip` INET — Drizzle ainda não tem `inet` nativo; usamos
 *     `customType` com `text` por baixo e cast no SQL. Em runtime
 *     a coluna aceita tanto IPv4 quanto IPv6.
 *   - `signature_hash` e `document_hash` IMUTÁVEIS após a criação —
 *     a rota NUNCA faz UPDATE dessas colunas; só o soft-revoke
 *     (revoked_at/revoked_by/revoke_reason) é gravado por cima.
 *     Vê `SignatureAgent.requestSignature` e `revokeSignature`.
 */

import { sql } from "drizzle-orm";
import {
  customType,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { withOrganizationPolicy } from "./rls_helper";

/** inet nativo do Postgres — Drizzle ainda não tem tipo built-in. */
const inet = customType<{ data: string }>({
  dataType() {
    return "inet";
  },
});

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

export const documentSignatures = pgTable(
  "document_signatures",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id").notNull(),
    documentId: uuid("document_id").notNull(),

    signerId: text("signer_id").notNull(),
    signerName: text("signer_name").notNull(),
    signerRole: text("signer_role", { enum: SIGNER_ROLES }).notNull(),

    signatureMethod: text("signature_method", { enum: SIGNATURE_METHODS }).notNull(),

    /**
     * SHA-256 do signature_data_url (PNG base64 do canvas, ou texto do
     * typed). Calculado pelo servidor; IMUTÁVEL.
     */
    signatureHash: text("signature_hash").notNull(),

    /**
     * SHA-256 do documento original no momento da assinatura. Fornecido
     * pelo cliente; o servidor NÃO recalcula. IMUTÁVEL.
     */
    documentHash: text("document_hash").notNull(),

    ip: inet("ip"),
    userAgent: text("user_agent"),
    /** JSONB: { lat:number, lng:number, accuracy_m?:number } */
    geolocation: jsonb("geolocation").$type<{
      lat: number;
      lng: number;
      accuracy_m?: number;
    }>(),

    signedAt: timestamp("signed_at", { withTimezone: true })
      .notNull()
      .default(sql`now()`),

    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: text("revoked_by"),
    revokeReason: text("revoke_reason"),
  },
  (table) => [
    index("idx_doc_sig_org_doc").on(
      table.organizationId,
      table.documentId,
      table.signedAt,
    ),
    index("idx_doc_sig_org_signer").on(
      table.organizationId,
      table.signerId,
      table.signedAt,
    ),
    withOrganizationPolicy("document_signatures", table.organizationId),
  ],
);

export type DocumentSignature = typeof documentSignatures.$inferSelect;
export type NewDocumentSignature = typeof documentSignatures.$inferInsert;
