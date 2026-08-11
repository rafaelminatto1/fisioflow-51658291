import { index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { organizations } from "./organizations";
import { withOrganizationPolicy } from "./rls_helper";

export const trustedDeviceLeases = pgTable(
  "trusted_device_leases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    deviceId: varchar("device_id", { length: 128 }).notNull(),
    capabilities: text("capabilities").array().notNull().default([]),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastAuthenticatedAt: timestamp("last_authenticated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_trusted_device_leases_org_user").on(table.organizationId, table.userId),
    index("idx_trusted_device_leases_device").on(table.organizationId, table.deviceId),
    uniqueIndex("uq_trusted_device_leases_org_user_device").on(
      table.organizationId,
      table.userId,
      table.deviceId,
    ),
    withOrganizationPolicy("trusted_device_leases", table.organizationId),
  ],
);
