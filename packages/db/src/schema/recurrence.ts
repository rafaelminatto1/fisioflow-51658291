/**
 * Recurrence Schema (R7) — RRULE-based recurring appointment series.
 *
 * A tabela `recurring_series` existe no banco desde o MVP, mas a versão
 * pré-R7 só guardava regras simples (recurrence_type + interval +
 * recurrence_days_of_week[]). Para pacotes clínicos complexos (ex:
 * "toda terça e quinta por 12 semanas, exceto carnaval") o padrão é RRULE
 * (RFC 5545) e ele agora convive com os campos legados.
 *
 * Convenção:
 *   - `rrule` (TEXT) é a fonte da verdade quando preenchido. Agent
 *     (`RecurrenceAgent.expandRRULE`) usa-o para materializar ocorrências.
 *   - `series_end_at` (TIMESTAMPTZ) é materialização do UNTIL do RRULE
 *     para queries de painel ("séries que precisam atenção").
 *   - `is_active` (BOOLEAN) é soft-delete. Série desativada não gera
 *     novas ocorrências mas mantém histórico.
 *   - Os campos legados (recurrence_type, recurrence_interval,
 *     recurrence_days_of_week) continuam NOT NULL no banco (não foram
 *     dropados na 0219 para não quebrar dados existentes). No Drizzle
 *     marcamos como opcionais porque séries novas podem usar só RRULE.
 */

import { boolean, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { organizations } from "./organizations";
import { withOrganizationPolicy } from "./rls_helper";

export const recurringSeries = pgTable(
  "recurring_series",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .references(() => organizations.id, { onDelete: "cascade" })
      .notNull(),
    // Campos legados — opcionais aqui; séries novas podem usar só rrule.
    recurrenceType: text("recurrence_type"),
    recurrenceInterval: text("recurrence_interval"),
    recurrenceDaysOfWeek: text("recurrence_days_of_week"),
    appointmentDate: text("appointment_date"),
    appointmentTime: text("appointment_time"),
    // Campos R7.
    rrule: text("rrule"),
    seriesEndAt: timestamp("series_end_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_recurring_series_org_active_end").on(
      table.organizationId,
      table.isActive,
      table.seriesEndAt,
    ),
    withOrganizationPolicy("recurring_series", table.organizationId),
  ],
);

export type RecurringSeries = typeof recurringSeries.$inferSelect;
export type NewRecurringSeries = typeof recurringSeries.$inferInsert;