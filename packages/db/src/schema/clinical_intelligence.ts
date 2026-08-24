import {
  pgTable,
  uuid,
  text,
  timestamp,
  numeric,
  jsonb,
  integer,
  index,
  customType,
  boolean,
} from "drizzle-orm/pg-core";
import { patients } from "./patients";
import { sessions } from "./sessions";
import { withOrganizationPolicy } from "./rls_helper";

/**
 * Tipo pgvector do índice clínico.
 *
 * 1024 = dimensão do @cf/baai/bge-m3, o modelo usado por
 * `apps/api/src/lib/ai/embeddings.ts` (ver CLINICAL_EMBEDDING_DIM em
 * `apps/api/src/lib/workersAi.ts`). Já esteve como 1536 por engano, o que fazia
 * todo INSERT falhar silenciosamente — não alterar sem trocar o modelo junto.
 */
const vector = customType<{ data: number[] }>({
  dataType() {
    return "vector(1024)";
  },
});

/**
 * Clinical Embeddings (Semantic Search)
 * Armazena a representação vetorial das evoluções clínicas.
 */
export const clinicalEmbeddings = pgTable(
  "clinical_embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id),
    evolutionId: uuid("evolution_id")
      .notNull()
      .references(() => sessions.id)
      .unique(),

    embedding: vector("embedding"),
    contentSummary: text("content_summary"), // Texto resumido usado para o embedding

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_clinical_embedding_patient").on(table.patientId),
    withOrganizationPolicy("clinical_embeddings", table.organizationId),
  ],
);

/**
 * Patient Longitudinal Summary (Digital Twin)
 * Armazena a trajetória preditiva e atual do paciente para IA.
 */
export const patientLongitudinalSummary = pgTable(
  "patient_longitudinal_summary",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id),

    // Segmentação por IA
    clusterId: text("cluster_id"), // LCA, Dor Lombar Crônica, etc.
    aiRiskLevel: text("ai_risk_level", { enum: ["low", "medium", "high"] }).default("low"),

    // Predições
    predictedRecoveryWeeks: integer("predicted_recovery_weeks"),
    confidenceScore: numeric("confidence_score", { precision: 5, scale: 2 }),

    // Métricas de Engajamento
    adherenceScore: numeric("adherence_score", { precision: 5, scale: 2 }),
    lastAiAssessmentAt: timestamp("last_ai_assessment_at"),

    metadata: jsonb("metadata").$type<{
      similarCasesCount?: number;
      keyRecoveryFactors?: string[];
    }>(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_longitudinal_patient").on(table.patientId),
    withOrganizationPolicy("patient_longitudinal_summary", table.organizationId),
  ],
);

/**
 * Clinical Reasoning Logs (Deep Reasoning)
 * Registra o "pensamento" da IA por trás de cada conduta sugerida.
 */
export const clinicalReasoningLogs = pgTable(
  "clinical_reasoning_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id),
    evolutionId: uuid("evolution_id").references(() => sessions.id),

    // O "Pensamento"
    rationale: text("rationale").notNull(),
    suggestedDiagnosis: text("suggested_diagnosis"),
    evidenceReferences: jsonb("evidence_references").$type<
      Array<{
        title: string;
        url?: string;
        relevance: string;
      }>
    >(),

    confidenceScore: numeric("confidence_score", { precision: 5, scale: 2 }),
    therapistFeedback: text("therapist_feedback", { enum: ["accepted", "rejected", "modified"] }),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_reasoning_patient").on(table.patientId),
    index("idx_reasoning_evolution").on(table.evolutionId),
    withOrganizationPolicy("clinical_reasoning_logs", table.organizationId),
  ],
);

/**
 * Clinical Resource Suggestions
 * Sugestões de exercícios, testes ou protocolos criados pela IA
 * (ex: via busca externa) que aguardam curadoria para entrar no sistema.
 */
export const clinicalResourceSuggestions = pgTable(
  "clinical_resource_suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    userId: uuid("user_id"),
    query: text("query").notNull(),
    suggestedType: text("suggested_type", {
      enum: ["test", "exercise", "protocol", "wiki"],
    }).notNull(),
    suggestedTitle: text("suggested_title").notNull(),
    externalSource: text("external_source"), // ex: URL do YouTube
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .default("pending")
      .notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [withOrganizationPolicy("clinical_resource_suggestions", table.organizationId)],
);

/**
 * Session AI Insights (Wiki-Guardião)
 * Alertas e sugestões gerados pela IA cruzando o prontuário com a Wiki.
 */
export const sessionAiInsights = pgTable(
  "session_ai_insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),

    type: text("type", { enum: ["warning", "suggestion", "praise"] }).notNull(),
    message: text("message").notNull(),
    referenceTitle: text("reference_title"), // Ex: "Protocolo LCA - Semana 2"
    
    dismissed: boolean("dismissed").default(false).notNull(),
    
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_session_ai_insights_session").on(table.sessionId),
    withOrganizationPolicy("session_ai_insights", table.organizationId),
  ],
);

/**
 * AI Research Missions (O Bibliotecário Fantasma)
 * Fila de pesquisa assíncrona. Quando uma nova patologia ou CID é detectada,
 * o backend insere um gap de conhecimento aqui. Um agente externo (Python MCP)
 * consome esta fila, pesquisa literatura (PubMed) e resolve a missão.
 */
export const aiResearchMissions = pgTable(
  "ai_research_missions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull(),
    patientId: uuid("patient_id").references(() => patients.id, { onDelete: "set null" }),
    
    // O que precisa ser pesquisado (ex: "Tendinopatia Calcárea AND E11 Diabetes")
    searchQuery: text("search_query").notNull(),
    
    // Contexto original que gerou o gap (ex: CID M75.3, Avaliação Inicial)
    triggerContext: text("trigger_context").notNull(),
    
    status: text("status", { enum: ["pending", "processing", "completed", "failed"] })
      .default("pending")
      .notNull(),
    
    // Resultado (ex: ID da página da Wiki criada)
    resultWikiPageId: uuid("result_wiki_page_id"),
    
    errorMessage: text("error_message"),
    
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_ai_research_missions_status").on(table.status),
    index("idx_ai_research_missions_org").on(table.organizationId),
    withOrganizationPolicy("ai_research_missions", table.organizationId),
  ],
);

