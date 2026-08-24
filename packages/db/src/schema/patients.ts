/**
 * Patients Schema - RF01.2 Prontuário Eletrônico do Paciente (PEP)
 *
 * Comprehensive patient management on Neon/Postgres with:
 * - Basic patient data with photo support
 * - Structured clinical and contact metadata
 * - Medical records (anamnese)
 * - Surgeries with elapsed time tracking
 * - Treatment goals with countdown
 * - Pathologies with status tracking
 */

// ===== ENUMS =====

import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  boolean,
  timestamp,
  jsonb,
  pgEnum,
  integer,
  numeric,
  index,
  doublePrecision,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { withOrganizationPolicy } from "./rls_helper";
import { appointments } from "./appointments";
import { sessions } from "./sessions";
import { patientPackages } from "./financial";

export const genderEnum = pgEnum("gender", ["M", "F", "O"]);
export const pathologyStatusEnum = pgEnum("pathology_status", ["active", "treated", "monitoring"]);
export const goalStatusEnum = pgEnum("goal_status", [
  "pending",
  "in_progress",
  "achieved",
  "abandoned",
]);

// ===== PATIENTS =====
export const patients = pgTable(
  "patients",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Basic Info
    fullName: varchar("full_name", { length: 150 }).notNull(),
    socialName: varchar("social_name", { length: 150 }), // Nome social
    nickname: varchar("nickname", { length: 100 }), // Apelido / Alias clínico
    cpf: varchar("cpf", { length: 14 }).unique(), // With mask: 000.000.000-00
    rg: varchar("rg", { length: 20 }),
    gender: genderEnum("gender"),

    // Contact
    phone: varchar("phone", { length: 20 }),
    phoneSecondary: varchar("phone_secondary", { length: 20 }),
    email: varchar("email", { length: 255 }),

    // Profile
    photoUrl: text("photo_url"),
    faceDescriptor: jsonb("face_descriptor").$type<number[]>(), // Vetor numérico 128D (Face-API)
    profession: varchar("profession", { length: 100 }),

    // Address stored in Neon/Postgres JSONB for flexible UI payloads
    address: jsonb("address").$type<{
      cep?: string;
      street?: string;
      number?: string;
      complement?: string;
      neighborhood?: string;
      city?: string;
      state?: string;
    }>(),

    // Emergency Contact
    emergencyContact: jsonb("emergency_contact").$type<{
      name?: string;
      phone?: string;
      relationship?: string;
    }>(),

    // Insurance/Health Plan
    insurance: jsonb("insurance").$type<{
      provider?: string;
      plan?: string;
      cardNumber?: string;
      validUntil?: string;
    }>(),

    // Organization & Origin
    organizationId: uuid("organization_id"),
    contactId: uuid("contact_id"),
    profileId: uuid("profile_id"),
    userId: text("user_id"),
    origin: varchar("origin", { length: 100 }), // How patient found the clinic
    referredBy: varchar("referred_by", { length: 150 }), // Referral source
    professionalId: uuid("professional_id"),
    professionalName: varchar("professional_name", { length: 150 }),
    primaryProfessionalId: uuid("primary_professional_id"), // Responsável direto pelo paciente

    // Inteligência Artificial & Preferências
    aiPreferences: jsonb("ai_preferences")
      .$type<{
        communicationTone?: "formal" | "friendly" | "empathetic";
        preferredContactMethod?: "whatsapp" | "email" | "push";
        aiSummaryEnabled?: boolean;
      }>()
      .default({}),

    careProfiles: text("care_profiles").array().default([]),
    sportsPracticed: text("sports_practiced").array().default([]),
    therapyFocuses: text("therapy_focuses").array().default([]),
    payerModel: varchar("payer_model", { length: 50 }),
    partnerCompanyName: varchar("partner_company_name", { length: 150 }),
    partnershipId: uuid("partnership_id"),
    partnershipRole: varchar("partnership_role", { length: 50 }), // 'professor' | 'aluno_cliente'

    // Status & Notes
    isActive: boolean("is_active").default(true).notNull(),
    alerts: jsonb("alerts").$type<string[]>().default([]), // Important alerts for dashboard
    observations: text("observations"),
    notes: text("notes"),

    // Extended patient profile stored in Neon/Postgres
    incompleteRegistration: boolean("incomplete_registration").default(false).notNull(),
    consentData: boolean("consent_data").default(true),
    consentImage: boolean("consent_image").default(false),
    bloodType: varchar("blood_type", { length: 10 }),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }),
    heightCm: numeric("height_cm", { precision: 6, scale: 2 }),
    maritalStatus: varchar("marital_status", { length: 50 }),
    educationLevel: varchar("education_level", { length: 100 }),

    // Clinical metadata tags for medications, allergies and pathologies
    allergiesGeneral: text("allergies_general").array().default([]).notNull(),
    allergiesMedicines: text("allergies_medicines").array().default([]).notNull(),
    medicationsInUse: text("medications_in_use").array().default([]).notNull(),
    pathologiesActive: text("pathologies_active").array().default([]).notNull(),

    // Compatibility fields kept while the domain is standardized
    weight: doublePrecision("weight"),
    progress: integer("progress"),
    legacyDateOfBirth: date("date_of_birth"),
    archived: boolean("archived"),
    mainCondition: text("main_condition"),
    status: varchar("status", { length: 100 }),
    sessionValue: numeric("session_value", { precision: 10, scale: 2 }),

    // Caching/Summary fields for performance
    sessionsCompleted: integer("sessions_completed").default(0),
    totalAppointments: integer("total_appointments").default(0),
    openBalance: numeric("open_balance", { precision: 10, scale: 2 }).default("0"),
    lastAppointmentDate: date("last_appointment_date"),
    nextAppointmentDate: date("next_appointment_date"),

    version: integer("version").default(1).notNull(),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_patients_organization_id").on(table.organizationId),
    index("idx_patients_org_status").on(table.organizationId, table.status),
    index("idx_patients_org_active").on(table.organizationId, table.isActive),
    index("idx_patients_org_profile").on(table.organizationId, table.profileId),
    index("idx_patients_org_user").on(table.organizationId, table.userId),
    index("idx_patients_cpf").on(table.cpf),
    index("idx_patients_org_full_name").on(table.organizationId, table.fullName),
    index("idx_patients_org_active_created").on(table.organizationId, table.isActive, table.createdAt),
    index("idx_patients_org_created").on(table.organizationId, table.createdAt),
    withOrganizationPolicy("patients", table.organizationId),
  ],
);

export const patientsRelations = relations(patients, ({ many }) => ({
  medicalRecords: many(medicalRecords),
  appointments: many(appointments),
  sessions: many(sessions),
  packages: many(patientPackages),
}));

// ===== MEDICAL RECORDS (Prontuário/Anamnese) =====
export const medicalRecords = pgTable(
  "medical_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id),

    organizationId: uuid("organization_id"),

    // Anamnese - RF01.2
    recordDate: date("record_date"),
    chiefComplaint: text("chief_complaint"), // Queixa Principal
    medicalHistory: text("medical_history"),
    currentMedications: text("current_medications"),
    previousSurgeries: text("previous_surgeries"),
    lifestyleHabits: text("lifestyle_habits"),
    currentHistory: text("current_history"), // História da Doença Atual (HDA)
    pastHistory: text("past_history"), // Histórico Médico Pregresso
    familyHistory: text("family_history"),
    createdBy: text("created_by"),

    // Medications & Allergies
    medications: jsonb("medications")
      .$type<
        Array<{
          name: string;
          dosage?: string;
          frequency?: string;
          startDate?: string;
        }>
      >()
      .default([]),

    allergies: jsonb("allergies")
      .$type<
        Array<{
          allergen: string;
          reaction?: string;
          severity?: "mild" | "moderate" | "severe";
        }>
      >()
      .default([]),

    // Lifestyle
    physicalActivity: text("physical_activity"), // Atividade física habitual
    lifestyle: jsonb("lifestyle").$type<{
      smoking?: boolean;
      alcohol?: boolean;
      sleepQuality?: string;
      stressLevel?: "low" | "medium" | "high";
    }>(),

    // Physical Exam - RF01.2
    physicalExam: jsonb("physical_exam").$type<{
      inspection?: string;
      palpation?: string;
      posture?: string;
      gait?: string;
      // Range of Motion (ADM) - degrees
      rangeOfMotion?: Record<
        string,
        {
          active?: number;
          passive?: number;
          normal?: number;
        }
      >;
      // Muscle Strength (0-5 scale)
      muscleStrength?: Record<string, number>;
      // Special Tests
      specialTests?: Array<{
        name: string;
        result: "positive" | "negative";
        notes?: string;
      }>;
    }>(),

    // Diagnosis
    diagnosis: text("diagnosis"),
    icd10Codes: jsonb("icd10_codes").$type<string[]>().default([]),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_medical_records_patient_id").on(table.patientId),
    withOrganizationPolicy("medical_records", table.organizationId),
  ],
);

export const medicalRecordsRelations = relations(medicalRecords, ({ one, many }) => ({
  patient: one(patients, {
    fields: [medicalRecords.patientId],
    references: [patients.id],
  }),
  pathologies: many(pathologies),
  surgeries: many(surgeries),
  goals: many(goals),
}));

// ===== PATHOLOGIES =====
export const pathologies = pgTable(
  "pathologies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalRecordId: uuid("medical_record_id")
      .notNull()
      .references(() => medicalRecords.id),

    organizationId: uuid("organization_id"),
    name: varchar("name", { length: 200 }).notNull(),
    icdCode: varchar("icd_code", { length: 20 }),
    status: pathologyStatusEnum("status").default("active"),
    diagnosedAt: date("diagnosed_at"),
    treatedAt: date("treated_at"),
    notes: text("notes"),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orgIdx: index("idx_pathologies_org_id").on(table.organizationId),
    medicalRecordIdIdx: index("idx_pathologies_medical_record_id").on(table.medicalRecordId),
    statusIdx: index("idx_pathologies_status").on(table.status),
  }),
);

export const pathologiesRelations = relations(pathologies, ({ one }) => ({
  medicalRecord: one(medicalRecords, {
    fields: [pathologies.medicalRecordId],
    references: [medicalRecords.id],
  }),
}));

// ===== SURGERIES =====
export const surgeries = pgTable(
  "surgeries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalRecordId: uuid("medical_record_id")
      .notNull()
      .references(() => medicalRecords.id),

    organizationId: uuid("organization_id"),
    name: varchar("name", { length: 200 }).notNull(),
    surgeryDate: date("surgery_date"),
    surgeon: varchar("surgeon", { length: 150 }),
    hospital: varchar("hospital", { length: 150 }),
    postOpProtocol: text("post_op_protocol"),
    notes: text("notes"),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orgIdx: index("idx_surgeries_org_id").on(table.organizationId),
    medicalRecordIdIdx: index("idx_surgeries_medical_record_id").on(table.medicalRecordId),
  }),
);

export const surgeriesRelations = relations(surgeries, ({ one }) => ({
  medicalRecord: one(medicalRecords, {
    fields: [surgeries.medicalRecordId],
    references: [medicalRecords.id],
  }),
}));

// ===== TREATMENT GOALS =====
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalRecordId: uuid("medical_record_id")
      .notNull()
      .references(() => medicalRecords.id),

    organizationId: uuid("organization_id"),
    description: text("description").notNull(),
    targetDate: date("target_date"), // For countdown feature
    priority: integer("priority").default(0), // Higher = more important
    status: goalStatusEnum("status").default("pending"),
    achievedAt: timestamp("achieved_at"),
    notes: text("notes"),

    deletedAt: timestamp("deleted_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    orgIdx: index("idx_goals_org_id").on(table.organizationId),
    medicalRecordIdIdx: index("idx_goals_medical_record_id").on(table.medicalRecordId),
    statusIdx: index("idx_goals_status").on(table.status),
  }),
);

export const goalsRelations = relations(goals, ({ one }) => ({
  medicalRecord: one(medicalRecords, {
    fields: [goals.medicalRecordId],
    references: [medicalRecords.id],
  }),
}));

// Moved to financial.ts to centralize financial entities
