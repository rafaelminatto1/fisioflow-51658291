export type ExerciseSafetyRecord = {
  id: string;
  pathologiesContraindicated?: string[] | null;
  icd10Codes?: string[] | null;
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Deterministic safety gate. Free-text model warnings remain advisory; this
 * gate only blocks an exercise when a structured contraindication matches the
 * patient's structured condition or ICD code.
 */
export function filterContraindicatedExercises(
  exercises: ExerciseSafetyRecord[],
  patientConditions: string[],
): { allowed: ExerciseSafetyRecord[]; blockedIds: string[] } {
  const conditions = patientConditions.map(normalize).filter(Boolean);
  const allowed: ExerciseSafetyRecord[] = [];
  const blockedIds: string[] = [];

  for (const exercise of exercises) {
    const contraindications = (exercise.pathologiesContraindicated ?? []).map(normalize);
    const codes = (exercise.icd10Codes ?? []).map(normalize);
    const blocked = [...contraindications, ...codes].some((item) =>
      conditions.some((condition) => condition === item || condition.includes(item) || item.includes(condition)),
    );
    if (blocked) blockedIds.push(exercise.id);
    else allowed.push(exercise);
  }

  return { allowed, blockedIds };
}
