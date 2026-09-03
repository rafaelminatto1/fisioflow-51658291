import { customType, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { patients } from './patients';
import { withOrganizationPolicy } from './rls_helper';

// PostgreSQL INET não tem equivalente direto no Drizzle — manter como text
// é o suficiente porque nunca consultamos por faixa de IP, só auditamos.
const inet = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'inet';
  },
});

// Sessão de magic-link do Patient Portal Web. Cada linha é um pedido de
// magic-link que o paciente fez pelo portal público; o token em claro nunca
// é gravado — só `magic_token_hash` (SHA-256 hex).
//
// O propósito (`purpose`) distingue os usos: hoje só temos `portal_access`,
// mas a coluna já existe porque (a) o ciclo de vida do token pode variar por
// propósito e (b) o agente / rota precisa saber o que está autorizando.
export const patientPortalSessions = pgTable(
  'patient_portal_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    patientId: uuid('patient_id')
      .references(() => patients.id, { onDelete: 'cascade' })
      .notNull(),
    magicTokenHash: text('magic_token_hash').notNull(),
    purpose: text('purpose').notNull().default('portal_access'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Lookup do token — o WHERE revoked_at IS NULL está na migration (índice
    // parcial) porque hashes revogados não devem ser encontrados pelo auth.
    index('idx_portal_sessions_token_hash').on(table.magicTokenHash),
    // Histórico por paciente ("última sessão") — painel interno.
    index('idx_portal_sessions_patient').on(table.patientId, table.createdAt),
    withOrganizationPolicy('patient_portal_sessions', table.organizationId),
  ]
);

export type PatientPortalSession = typeof patientPortalSessions.$inferSelect;
export type NewPatientPortalSession = typeof patientPortalSessions.$inferInsert;