/**
 * Patient Search Schema (R8.1) — embeddings por paciente.
 *
 * Uma linha = um vetor semântico do contexto clínico de um paciente.
 * `source_kind` segmenta a origem do vetor:
 *   - composite: agregado "mestre" do paciente (anamnese + últimas evoluções)
 *   - evolution: vetor de UMA evolução específica (id em source_id)
 *   - anamnesis: vetor da anamnese (id em source_id)
 *   - note:      vetor de uma nota clínica livre (id em source_id)
 *
 * O índice vetorial (IVFFlat + cosine_ops) e o UNIQUE composto
 * (organization_id, patient_id, source_kind, source_id) garantem:
 *   - busca por similaridade com latência O(log N);
 *   - idempotência do upsert (re-rodar para o mesmo par substitui o vetor).
 *
 * Mesma dimensão 1024 que `clinical_embeddings` — alinhado com
 * `@cf/baai/bge-m3` (ver CLINICAL_EMBEDDING_DIM em apps/api/src/lib/workersAi.ts).
 */

import {
  customType,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations";
import { patients } from "./patients";
import { withOrganizationPolicy } from "./rls_helper";

/** Tipo pgvector 1024 (compatível com `@cf/baai/bge-m3`). */
const vector = customType<{ data: number[] }>({
  dataType() {
    return "vector(1024)";
  },
});

export const patientEmbeddings = pgTable(
  "patient_embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    embedding: vector("embedding").notNull(),
    sourceText: text("source_text").notNull(),
    sourceKind: text("source_kind")
      .notNull()
      .default("composite"),
    sourceId: uuid("source_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_patient_embeddings_org_patient").on(
      table.organizationId,
      table.patientId,
    ),
    withOrganizationPolicy("patient_embeddings", table.organizationId),
  ],
);

export type PatientEmbedding = typeof patientEmbeddings.$inferSelect;
export type NewPatientEmbedding = typeof patientEmbeddings.$inferInsert;
export type PatientEmbeddingSourceKind =
  | "composite"
  | "evolution"
  | "anamnesis"
  | "note";

export const PATIENT_EMBEDDING_SOURCE_KINDS = [
  "composite",
  "evolution",
  "anamnesis",
  "note",
] as const satisfies readonly PatientEmbeddingSourceKind[];