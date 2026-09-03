import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

export const externalPortals = pgTable(
  'external_portals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    url: text('url').notNull(),
    loginSelectors: jsonb('login_selectors').$type<Record<string, string>>().notNull(),
    formSelectors: jsonb('form_selectors').$type<Record<string, string>>().notNull(),
    sensitiveFields: text('sensitive_fields').array().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_external_portals_org').on(table.organizationId, table.createdAt),
    withOrganizationPolicy('external_portals', table.organizationId),
  ]
);

export const externalPortalHandoffs = pgTable(
  'external_portal_handoffs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    portalId: uuid('portal_id')
      .references(() => externalPortals.id, { onDelete: 'cascade' })
      .notNull(),
    runId: text('run_id'),
    liveViewUrl: text('live_view_url'),
    status: text('status').notNull().default('awaiting_handoff'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('idx_external_portal_handoffs_org').on(table.organizationId, table.createdAt),
    index('idx_external_portal_handoffs_portal').on(table.portalId),
    withOrganizationPolicy('external_portal_handoffs', table.organizationId),
  ]
);

export type ExternalPortal = typeof externalPortals.$inferSelect;
export type NewExternalPortal = typeof externalPortals.$inferInsert;
export type ExternalPortalHandoff = typeof externalPortalHandoffs.$inferSelect;
export type NewExternalPortalHandoff = typeof externalPortalHandoffs.$inferInsert;