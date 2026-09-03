import { index, inet, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

/**
 * Supervisor Audit Log — R5 (Fase 2).
 *
 * A tabela foi criada originalmente pela migration 0218 (Data API grants)
 * com um schema focado em auditoria da tool execute_read_only_sql. A
 * migration 0216 (Fase 2) adicionou, de forma aditiva e idempotente,
 * as colunas necessarias para o portal supervisor:
 *   - supervisor_id        (uid do supervisor)
 *   - action               (CHECK restrito a 7 valores)
 *   - target_resource_type / target_resource_id
 *   - ip (INET) / user_agent
 *   - payload (JSONB)
 *
 * O espelho Drizzle inclui todas as colunas para manter compatibilidade
 * com os dois caminhos (0218 + Fase 2), por isso colunas 0218 (actor_uid,
 * actor_role, tool_name, payload_hash, arguments, row_count, truncated,
 * approved_request_id) tambem sao declaradas aqui.
 */
export const supervisorAuditLog = pgTable(
  'supervisor_audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),

    // Colunas originais (migration 0218 — Data API supervisor tool audit).
    actorUid: text('actor_uid').notNull(),
    actorRole: text('actor_role').notNull(),
    toolName: text('tool_name').notNull(),
    payloadHash: text('payload_hash').notNull(),
    arguments: jsonb('arguments').$type<Record<string, unknown>>().notNull(),
    rowCount: text('row_count').$type<number | string>().default('0'),
    truncated: text('truncated').$type<boolean | string>().default('false'),
    approvedRequestId: uuid('approved_request_id'),

    // Colunas adicionadas pela migration 0216 (Fase 2 — portal supervisor).
    supervisorId: text('supervisor_id'),
    action: text('action'),
    targetResourceType: text('target_resource_type'),
    targetResourceId: text('target_resource_id'),
    ip: inet('ip'),
    userAgent: text('user_agent'),
    payload: jsonb('payload').$type<Record<string, unknown>>(),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_supervisor_audit_log_org_created').on(table.organizationId, table.createdAt),
    index('idx_supervisor_audit_supervisor').on(table.supervisorId, table.createdAt),
    index('idx_supervisor_audit_action').on(table.action, table.createdAt),
    withOrganizationPolicy('supervisor_audit_log', table.organizationId),
  ],
);

export type SupervisorAuditLog = typeof supervisorAuditLog.$inferSelect;
export type NewSupervisorAuditLog = typeof supervisorAuditLog.$inferInsert;

/**
 * Supervisor MFA Secrets — guarda o hash TOTP por supervisor.
 * Criada pela migration 0216. Usada por SupervisorAgent.verifyMfa e
 * pela rota POST /api/supervisor/mfa/setup + /mfa/verify.
 */
export const supervisorMfaSecrets = pgTable(
  'supervisor_mfa_secrets',
  {
    supervisorId: text('supervisor_id').primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    secretHash: text('secret_hash').notNull(),
    enabledAt: timestamp('enabled_at', { withTimezone: true }).notNull().defaultNow(),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_supervisor_mfa_secrets_org').on(table.organizationId),
    withOrganizationPolicy('supervisor_mfa_secrets', table.organizationId),
  ],
);

export type SupervisorMfaSecret = typeof supervisorMfaSecrets.$inferSelect;
export type NewSupervisorMfaSecret = typeof supervisorMfaSecrets.$inferInsert;