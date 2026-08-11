import { index, integer, jsonb, pgTable, text, timestamp, uuid, uniqueIndex } from "drizzle-orm/pg-core";
import { notes } from "./notes";
import { organizations } from "./organizations";
import { withOrganizationPolicy } from "./rls_helper";

export const noteSyncOperations = pgTable(
  "note_sync_operations",
  {
    id: text("id").primaryKey(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    noteId: uuid("note_id").notNull().references(() => notes.id, { onDelete: "cascade" }),
    actorId: text("actor_id").notNull(),
    deviceId: text("device_id").notNull(),
    clientSequence: integer("client_sequence").notNull(),
    baseRevision: integer("base_revision").notNull(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status").notNull().default("applied"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_note_sync_operations_org_id").on(table.organizationId, table.id),
    index("idx_note_sync_operations_note_sequence").on(table.organizationId, table.noteId, table.clientSequence),
    withOrganizationPolicy("note_sync_operations", table.organizationId),
  ],
);
