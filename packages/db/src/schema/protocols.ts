/**
 * Protocols Schema
 *
 * Protocolos clínicos de fisioterapia com:
 * - Fases de tratamento por semana
 * - Exercícios por fase
 * - Milestones e critérios de progressão
 * - Referências bibliográficas com nível de evidência
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  date,
  customType,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { patientPathologies } from './clinical';
import { patients } from './patients';
import { withOrganizationPolicy } from './rls_helper';

// ===== ENUMS =====
export const protocolTypeEnum = pgEnum('protocol_type', [
  'pos_operatorio',
  'patologia',
  'preventivo',
  'esportivo',
  'funcional',
  'neurologico',
  'respiratorio',
  'conservador',
  'geriatria',
]);

export const evidenceLevelEnum = pgEnum('evidence_level', ['A', 'B', 'C', 'D']);
export const patientProtocolStatusEnum = pgEnum('patient_protocol_status', [
  'active',
  'paused',
  'completed',
  'cancelled',
]);

// ===== EXERCISE PROTOCOLS =====
export const exerciseProtocols = pgTable(
  'exercise_protocols',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: varchar('slug', { length: 250 }).unique(),
    name: varchar('name', { length: 250 }).notNull(),
    conditionName: varchar('condition_name', { length: 250 }), // ex: "Reconstrução LCA"
    protocolType: protocolTypeEnum('protocol_type').default('patologia'),
    evidenceLevel: evidenceLevelEnum('evidence_level'),

    // Descrição geral
    description: text('description'),
    objectives: text('objectives'),
    contraindications: text('contraindications'),

    // Estrutura temporal
    weeksTotal: integer('weeks_total'),

    // Dados estruturados JSONB
    phases: jsonb('phases')
      .$type<
        Array<{
          name: string;
          weekStart: number;
          weekEnd: number;
          goals: string[];
          precautions: string[];
          exerciseIds?: string[];
        }>
      >()
      .default([]),

    milestones: jsonb('milestones')
      .$type<
        Array<{
          week: number;
          title: string;
          criteria: string[];
          notes?: string;
        }>
      >()
      .default([]),

    restrictions: jsonb('restrictions')
      .$type<
        Array<{
          weekStart: number;
          weekEnd?: number;
          description: string;
          type: 'weight_bearing' | 'range_of_motion' | 'activity' | 'general';
        }>
      >()
      .default([]),

    progressionCriteria: jsonb('progression_criteria')
      .$type<
        Array<{
          phase: string;
          criteria: string[];
        }>
      >()
      .default([]),

    references: jsonb('references')
      .$type<
        Array<{
          title: string;
          authors: string;
          year: number;
          journal?: string;
          doi?: string;
          url?: string;
        }>
      >()
      .default([]),

    // Classificação clínica
    icd10Codes: text('icd10_codes').array().default([]),
    tags: text('tags').array().default([]),
    clinicalTests: text('clinical_tests').array().default([]), // IDs de testes clínicos

    // Controle
    isActive: boolean('is_active').default(true).notNull(),
    isPublic: boolean('is_public').default(true).notNull(),
    organizationId: uuid('organization_id'),
    wikiPageId: uuid('wiki_page_id'),
    // Controle
    embedding: customType<{ data: number[] }>({
      dataType() {
        return 'vector(768)';
      },
    })('embedding'),
    embeddingSketch: text('embedding_sketch'),
    createdBy: text('created_by'),

    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    slugIdx: index('idx_exercise_protocols_slug').on(table.slug),
    organizationIdIdx: index('idx_exercise_protocols_organization_id').on(table.organizationId),
    protocolTypeIdx: index('idx_exercise_protocols_protocol_type').on(table.protocolType),
  })
);

export const exerciseProtocolsRelations = relations(exerciseProtocols, ({ many }) => ({
  protocolExercises: many(protocolExercises),
}));

// ===== PROTOCOL EXERCISES (pivot) =====
export const protocolExercises = pgTable(
  'protocol_exercises',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    protocolId: uuid('protocol_id')
      .notNull()
      .references(() => exerciseProtocols.id),
    exerciseId: uuid('exercise_id').notNull(), // referência lazy (evita circular no Drizzle)

    phaseWeekStart: integer('phase_week_start').notNull(),
    phaseWeekEnd: integer('phase_week_end'),

    setsRecommended: integer('sets_recommended'),
    repsRecommended: integer('reps_recommended'),
    durationSeconds: integer('duration_seconds'),
    frequencyPerWeek: integer('frequency_per_week'),
    progressionNotes: text('progression_notes'),
    orderIndex: integer('order_index').default(0),

    organizationId: uuid('organization_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdx: index('idx_protocol_exercises_org_id').on(table.organizationId),
    protocolIdIdx: index('idx_protocol_exercises_protocol_id').on(table.protocolId),
    exerciseIdIdx: index('idx_protocol_exercises_exercise_id').on(table.exerciseId),
  })
);

export const protocolExercisesRelations = relations(protocolExercises, ({ one }) => ({
  protocol: one(exerciseProtocols, {
    fields: [protocolExercises.protocolId],
    references: [exerciseProtocols.id],
  }),
}));

// ===== PATIENT PROTOCOL ASSIGNMENTS =====
// Vínculo clínico entre paciente e protocolo. Mantém o histórico separado do
// cadastro de patologias e permite medir fase, progresso e eficácia reais.
export const patientProtocols = pgTable(
  'patient_protocols',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id),
    protocolId: uuid('protocol_id')
      .notNull()
      .references(() => exerciseProtocols.id),
    // Qual patologia este protocolo trata. Opcional: atribuições anteriores à
    // 0200 não têm o vínculo, e o paciente pode ter várias patologias no
    // histórico enquanto trata só uma. Um trigger no banco rejeita apontar para
    // a patologia de outro paciente — a FK sozinha não garante isso.
    pathologyId: uuid('pathology_id').references(() => patientPathologies.id, {
      onDelete: 'set null',
    }),
    professionalId: text('professional_id').notNull(),
    startDate: date('start_date')
      .default(sql`CURRENT_DATE`)
      .notNull(),
    endDate: date('end_date'),
    status: patientProtocolStatusEnum('status').default('active').notNull(),
    progress: integer('progress').default(0).notNull(),
    currentPhase: varchar('current_phase', { length: 250 }),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (table) => [
    index('idx_patient_protocols_org_patient').on(table.organizationId, table.patientId),
    index('idx_patient_protocols_org_protocol').on(table.organizationId, table.protocolId),
    uniqueIndex('uq_patient_protocols_active')
      .on(table.organizationId, table.patientId, table.protocolId)
      .where(sql`${table.status} = 'active' AND ${table.deletedAt} IS NULL`),
    withOrganizationPolicy('patient_protocols', table.organizationId),
  ]
);

export const patientProtocolsRelations = relations(patientProtocols, ({ one }) => ({
  patient: one(patients, {
    fields: [patientProtocols.patientId],
    references: [patients.id],
  }),
  protocol: one(exerciseProtocols, {
    fields: [patientProtocols.protocolId],
    references: [exerciseProtocols.id],
  }),
}));
