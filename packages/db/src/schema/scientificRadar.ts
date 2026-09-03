import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

/**
 * Radar Científico (Scientific Radar)
 *
 * Tópicos monitorados pelo agente de varredura de literatura científica.
 * Cada tópico representa um tema (ex: "Dry Needling", "Dor Lombar Crônica")
 * com palavras-chave e frequência de monitoramento.
 */

export const RADAR_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type RadarFrequency = (typeof RADAR_FREQUENCIES)[number];

export const radarTopics = pgTable(
  'radar_topics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keywords: text('keywords')
      .array()
      .notNull(),
    frequency: text('frequency').notNull().default('daily'),
    notifyEmail: text('notify_email'),
    lastRunAt: timestamp('last_run_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_radar_topics_org_frequency').on(
      table.organizationId,
      table.frequency,
      table.createdAt,
    ),
    check(
      'radar_topics_frequency_check',
      sql`${table.frequency} IN ('daily','weekly','monthly')`,
    ),
    withOrganizationPolicy('radar_topics', table.organizationId),
  ],
);

export type RadarTopic = typeof radarTopics.$inferSelect;
export type NewRadarTopic = typeof radarTopics.$inferInsert;