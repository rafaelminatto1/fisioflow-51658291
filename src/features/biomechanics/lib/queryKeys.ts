/**
 * TanStack Query v5 — centralised query key factory for the biomechanics feature.
 *
 * Using the factory pattern ensures that fine-grained cache invalidation
 * ("invalidate every query related to workbench X") is safe and consistent.
 */

export const biomechanicsKeys = {
  /** Root key — matches all biomechanics queries */
  all: ["biomechanics"] as const,

  /** Single workbench (assessment + media + landmarks + metrics + events) */
  workbench: (id: string) => ["biomechanics", "workbench", id] as const,

  /** Job status for a given assessment */
  job: (id: string) => ["biomechanics", "job", id] as const,

  /** List of assessments belonging to a patient */
  patientList: (patientId: string) =>
    ["biomechanics", "patient", patientId] as const,

  /** Biomechanics protocols (optionally filtered by category) */
  protocols: (category?: string) =>
    ["biomechanics", "protocols", category ?? "all"] as const,
} as const;
