import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

export const copilotConversations = pgTable(
  'copilot_conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    title: text('title').notNull(),
    model: text('model'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_copilot_conversations_owner_active').on(
      table.organizationId,
      table.ownerId,
      table.updatedAt
    ),
    withOrganizationPolicy('copilot_conversations', table.organizationId),
  ]
);

export const copilotMessages = pgTable(
  'copilot_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .references(() => copilotConversations.id, { onDelete: 'cascade' })
      .notNull(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    content: text('content').notNull(),
    toolMetadata: jsonb('tool_metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_copilot_messages_conversation').on(
      table.organizationId,
      table.conversationId,
      table.createdAt
    ),
    withOrganizationPolicy('copilot_messages', table.organizationId),
  ]
);

export type CopilotConversation = typeof copilotConversations.$inferSelect;
export type NewCopilotConversation = typeof copilotConversations.$inferInsert;
export type CopilotMessage = typeof copilotMessages.$inferSelect;
export type NewCopilotMessage = typeof copilotMessages.$inferInsert;
