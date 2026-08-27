/**
 * Appointments Schema - RF02 Agendamento & Calendário
 *
 * Features:
 * - Day/Week/Month views with time slots
 * - Group appointments support
 * - Conflict detection fields
 * - WhatsApp confirmation tracking
 * - Payment status
 */

// ===== ENUMS =====

import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  time,
  boolean,
  timestamp,
  integer,
  pgEnum,
  numeric,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { withOrganizationPolicy } from "./rls_helper";
import { patients } from "./patients";
import { sessions } from "./sessions";

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "agendado",
  "atendido",
  "avaliacao",
  "cancelado",
  "faltou",
  "faltou_com_aviso",
  "faltou_sem_aviso",
  "nao_atendido",
  "nao_atendido_sem_cobranca",
  "presenca_confirmada",
  "remarcar",
]);

export const appointmentTypeEnum = pgEnum("appointment_type", [
  "evaluation", // Initial assessment
  "session", // Regular treatment session
  "reassessment", // Follow-up assessment
  "group", // Group therapy
  "return", // Quick return visit
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "partial",
  "refunded",
]);

// ===== APPOINTMENTS =====
export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Patient & Therapist
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    therapistId: uuid("therapist_id").notNull(), // FK to auth.users or therapists table
    // Estagiario que executa o atendimento; therapistId segue como responsavel.
    internId: uuid("intern_id"),

    // Organization (multi-tenant)
    organizationId: uuid("organization_id"),
    contactId: uuid("contact_id"),

    // Scheduling - RF02.1
    date: date("date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    durationMinutes: integer("duration_minutes").default(60).notNull(), // 30, 60, 90

    // Status & Type
    status: varchar("status", { length: 80 }).default("agendado").notNull(),
    type: appointmentTypeEnum("type").default("session").notNull(),

    // Group Appointments - RF02.2
    isGroup: boolean("is_group").default(false),
    maxParticipants: integer("max_participants").default(1),
    currentParticipants: integer("current_participants").default(1),
    groupId: uuid("group_id"), // Links multiple appointments as a group
    additionalNames: text("additional_names"),
    isUnlimited: boolean("is_unlimited").default(false),

    // Room/Resource (for conflict detection)
    roomId: uuid("room_id"),

    // Confirmation - RF02.3
    confirmedAt: timestamp("confirmed_at"),
    confirmedVia: varchar("confirmed_via", { length: 50 }), // 'whatsapp', 'phone', 'app'
    reminderSentAt: timestamp("reminder_sent_at"),

    // Payment - RF02.3
    paymentStatus: paymentStatusEnum("payment_status").default("pending"),
    paymentAmount: numeric("payment_amount", { precision: 10, scale: 2 }),
    paymentMethod: varchar("payment_method", { length: 30 }), // 'pix' | 'dinheiro' | 'debito' | 'credito' | 'package'
    installments: integer("installments").default(1), // Parcelas do crédito (1..6)
    // Migrado de sistema que nao registrava pagamento: ausencia de registro,
    // nao cobranca pendente.
    paymentLegacy: boolean("payment_legacy").default(false),
    paidAt: timestamp("paid_at"),
    packageId: uuid("package_id"), // If using session package

    // Billing & Fiscal - RF02.3
    billingStatus: varchar("billing_status", { length: 50 }).default("pending"), // 'pending', 'ready_for_invoice', 'invoiced'
    invoiceId: uuid("invoice_id"), // Reference to NFS-e table when integrated

    // Notes & Cancellation
    notes: text("notes"),
    cancellationReason: text("cancellation_reason"),
    cancelledAt: timestamp("cancelled_at"),
    cancelledBy: uuid("cancelled_by"),

    // Rescheduling
    rescheduledFrom: uuid("rescheduled_from"), // Original appointment ID
    rescheduledTo: uuid("rescheduled_to"), // New appointment ID

    // Recurrence (for repeating appointments)
    isRecurring: boolean("is_recurring").default(false),
    recurrencePattern: varchar("recurrence_pattern", { length: 50 }), // 'weekly', 'biweekly'
    recurrenceGroupId: uuid("recurrence_group_id"),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("idx_appointments_organization_id").on(table.organizationId),
    index("idx_appointments_org_patient").on(table.organizationId, table.patientId),
    index("idx_appointments_org_date").on(table.organizationId, table.date),
    index("idx_appointments_org_therapist_date").on(table.organizationId, table.therapistId, table.date),
    index("idx_appointments_org_intern_date").on(table.organizationId, table.internId, table.date),
    index("idx_appointments_org_status").on(table.organizationId, table.status),
    index("idx_appointments_org_room").on(table.organizationId, table.roomId),
    index("idx_appointments_org_patient_date_time").on(
      table.organizationId,
      table.patientId,
      table.date,
      table.startTime,
    ),
    index("idx_appointments_org_date_time").on(
      table.organizationId,
      table.date,
      table.startTime,
    ),
    withOrganizationPolicy("appointments", table.organizationId),
  ],
);

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  patient: one(patients, {
    fields: [appointments.patientId],
    references: [patients.id],
  }),
  session: one(sessions, {
    fields: [appointments.id],
    references: [sessions.appointmentId],
  }),
}));

export const appointmentStatusSettings = pgTable(
  "appointment_status_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    key: varchar("key", { length: 80 }).notNull(),
    label: varchar("label", { length: 120 }).notNull(),
    color: varchar("color", { length: 20 }).default("#3b82f6").notNull(),
    bgColor: varchar("bg_color", { length: 20 }).default("#dbeafe").notNull(),
    borderColor: varchar("border_color", { length: 20 }).default("#3b82f6").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    allowedActions: jsonb("allowed_actions").$type<string[]>().default([]).notNull(),
    countsTowardCapacity: boolean("counts_toward_capacity").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_appointment_status_settings_org").on(table.organizationId),
    index("idx_appointment_status_settings_org_active_sort").on(
      table.organizationId,
      table.isActive,
      table.sortOrder,
    ),
    withOrganizationPolicy("appointment_status_settings", table.organizationId),
  ],
);

// ===== ROOMS/RESOURCES =====
export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id"),

    name: varchar("name", { length: 100 }).notNull(),
    capacity: integer("capacity").default(1),
    isActive: boolean("is_active").default(true),

    // Working hours
    workingHours: text("working_hours").$type<{
      monday?: { start: string; end: string };
      tuesday?: { start: string; end: string };
      wednesday?: { start: string; end: string };
      thursday?: { start: string; end: string };
      friday?: { start: string; end: string };
      saturday?: { start: string; end: string };
      sunday?: { start: string; end: string };
    }>(),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_rooms_organization_id").on(table.organizationId),
    index("idx_rooms_is_active").on(table.isActive),
    withOrganizationPolicy("rooms", table.organizationId),
  ],
);

// ===== BLOCKED TIME SLOTS =====
export const blockedSlots = pgTable(
  "blocked_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    therapistId: uuid("therapist_id"),
    roomId: uuid("room_id"),
    organizationId: uuid("organization_id"),

    date: date("date").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),

    reason: varchar("reason", { length: 200 }),
    isAllDay: boolean("is_all_day").default(false),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_blocked_slots_organization_id").on(table.organizationId),
    index("idx_blocked_slots_therapist_date").on(table.therapistId, table.date),
    index("idx_blocked_slots_room_date").on(table.roomId, table.date),
    withOrganizationPolicy("blocked_slots", table.organizationId),
  ],
);
