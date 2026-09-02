import { index, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

export const agentSessions = pgTable(
  'agent_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    title: text('title').notNull().default('Nova conversa'),
    subAgentId: text('sub_agent_id'),
    model: text('model'),
    metadata: jsonb('metadata').default('{}').notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_agent_sessions_org_user_active').on(
      table.organizationId,
      table.userId,
      table.updatedAt,
    ),
    index('idx_agent_sessions_org_subagent').on(
      table.organizationId,
      table.subAgentId,
      table.createdAt,
    ),
    withOrganizationPolicy('agent_sessions', table.organizationId),
  ],
);

export const agentMessages = pgTable(
  'agent_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => agentSessions.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['user', 'assistant', 'tool', 'system'] }).notNull(),
    content: text('content').notNull(),
    toolCallId: text('tool_call_id'),
    toolName: text('tool_name'),
    toolArguments: jsonb('tool_arguments'),
    toolResult: jsonb('tool_result'),
    toolApprovedBy: text('tool_approved_by'),
    toolApprovedAt: timestamp('tool_approved_at', { withTimezone: true }),
    metadata: jsonb('metadata').default('{}').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_agent_messages_session').on(
      table.organizationId,
      table.sessionId,
      table.createdAt,
    ),
    index('idx_agent_messages_tool_pending').on(
      table.organizationId,
      table.createdAt,
    ),
    withOrganizationPolicy('agent_messages', table.organizationId),
  ],
);

export const agentToolCalls = pgTable(
  'agent_tool_calls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => agentSessions.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id')
      .notNull()
      .references(() => agentMessages.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    toolName: text('tool_name').notNull(),
    arguments: jsonb('arguments').$type<Record<string, unknown>>().notNull(),
    argumentsHash: text('arguments_hash').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    status: text('status', {
      enum: [
        'pending',
        'approved',
        'rejected',
        'executing',
        'executed',
        'execution_failed',
        'expired',
      ],
    })
      .notNull()
      .default('pending'),
    result: jsonb('result'),
    error: text('error'),
    approvedBy: text('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    executedAt: timestamp('executed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_agent_tool_calls_session').on(
      table.sessionId,
      table.createdAt,
    ),
    index('idx_agent_tool_calls_org_pending').on(
      table.organizationId,
      table.createdAt,
    ),
    index('idx_agent_tool_calls_org_expiry').on(
      table.organizationId,
      table.expiresAt,
    ),
    unique('agent_tool_calls_idempotency_unique').on(
      table.organizationId,
      table.idempotencyKey,
    ),
    withOrganizationPolicy('agent_tool_calls', table.organizationId),
  ],
);

export type AgentSession = typeof agentSessions.$inferSelect;
export type NewAgentSession = typeof agentSessions.$inferInsert;
export type AgentMessage = typeof agentMessages.$inferSelect;
export type NewAgentMessage = typeof agentMessages.$inferInsert;
export type AgentToolCall = typeof agentToolCalls.$inferSelect;
export type NewAgentToolCall = typeof agentToolCalls.$inferInsert;