import { pgTable, uuid, text, boolean, timestamp, index } from "drizzle-orm/pg-core";

import { withOrganizationPolicy } from "./rls_helper";

/**
 * Registro de consentimento LGPD, append-only.
 *
 * Revogar é INSERIR uma linha nova com `granted = false` — nunca dar UPDATE na
 * anterior. O histórico completo é o que sustenta a prova; um registro mutável
 * não prova nada.
 *
 * Ver `apps/api/migrations/0204_consentimentos_eletronicos.sql` para a nota
 * sobre RLS (ENABLE sem FORCE, para a rota anônima de pré-cadastro continuar
 * gravando).
 */
export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),

    /** Nulo enquanto o titular ainda é um pré-cadastro. */
    patientId: uuid("patient_id"),
    preRegistrationId: uuid("pre_registration_id"),

    consentType: text("consent_type").notNull(),
    granted: boolean("granted").notNull(),

    /** Versão e texto exato exibidos, congelados no momento do aceite. */
    termsVersion: text("terms_version").notNull(),
    termsText: text("terms_text").notNull(),

    acceptedAt: timestamp("accepted_at", { withTimezone: true }).defaultNow().notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),

    /** Distingue quem consentiu de quem operou o aparelho. */
    captureContext: text("capture_context").notNull(),
    witnessedBy: text("witnessed_by"),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_consent_records_patient").on(
      table.organizationId,
      table.patientId,
      table.consentType,
      table.acceptedAt,
    ),
    index("idx_consent_records_pre_registration").on(
      table.organizationId,
      table.preRegistrationId,
    ),
    withOrganizationPolicy("consent_records", table.organizationId),
  ],
);
