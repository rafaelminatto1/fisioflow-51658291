/**
 * Defensible Documentation Validator (Inspirado no WebPT / SimplePractice Note Checker)
 * 
 * Avalia em tempo real a completude da evolução clínica para respaldo jurídico
 * e conformidade de faturamento sem travar a rotina do fisioterapeuta.
 */

export interface DefensibleValidationResult {
  isDefensible: boolean;
  score: number; // 0 a 100
  warnings: DefensibleWarning[];
}

export interface DefensibleWarning {
  id: string;
  field: "eva" | "conduct" | "patient_response" | "objective_metrics" | "plan";
  title: string;
  message: string;
  severity: "suggestion" | "recommended";
}

export interface EvolutionDataToValidate {
  subjective?: string | null;
  objective?: string | null;
  assessment?: string | null;
  plan?: string | null;
  freeText?: string | null;
  painLevel?: number | string | null;
  conducts?: string[] | null;
}

export function validateDefensibleDocumentation(data: EvolutionDataToValidate): DefensibleValidationResult {
  const warnings: DefensibleWarning[] = [];
  let score = 100;

  const combinedText = [
    data.subjective,
    data.objective,
    data.assessment,
    data.plan,
    data.freeText,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // 1. Verificação de Escala Visual Analógica de Dor (EVA)
  const hasPainNumber = data.painLevel !== undefined && data.painLevel !== null && data.painLevel !== "";
  const mentionsPainInText = /eva\s*[:=]?\s*\d|dor\s*[:=]?\s*\d|\b\d{1,2}\/10\b/i.test(combinedText);

  if (!hasPainNumber && !mentionsPainInText) {
    warnings.push({
      id: "missing_pain_score",
      field: "eva",
      title: "Escala de Dor (EVA) não informada",
      message: "Recomenda-se registrar o nível de dor (0 a 10) para respaldar a evolução e o plano de alta.",
      severity: "recommended",
    });
    score -= 30;
  }

  // 2. Verificação de Condutas Clínicas
  const hasConducts =
    (data.conducts && data.conducts.length > 0) ||
    /cinesioterapia|terapia manual|alongamento|fortalecimento|libera[cç][aã]o|mobiliza[cç][aã]o|eletroterapia|crioterapia/i.test(
      combinedText
    );

  if (!hasConducts) {
    warnings.push({
      id: "missing_conduct",
      field: "conduct",
      title: "Conduta terapêutica não detalhada",
      message: "Especifique os procedimentos ou exercícios realizados nesta sessão.",
      severity: "recommended",
    });
    score -= 30;
  }

  // 3. Verificação de Resposta ao Tratamento
  const hasResponse =
    /tolerou bem|sem queixas|relata melhora|dor reduziu|fadiga|ganho de adm|dificuldade|resposta positiva/i.test(
      combinedText
    );

  if (!hasResponse) {
    warnings.push({
      id: "missing_response",
      field: "patient_response",
      title: "Resposta do paciente ausente",
      message: "Documentar como o paciente respondeu aos exercícios reforça a necessidade contínua do tratamento.",
      severity: "suggestion",
    });
    score -= 20;
  }

  // 4. Verificação de Plano / Próximos Passos
  const hasPlan =
    (data.plan && data.plan.trim().length > 5) ||
    /manter conduta|progredir carga|reavalia[cç][aã]o|pr[oó]xima sess[aã]o|alta prevista/i.test(combinedText);

  if (!hasPlan) {
    warnings.push({
      id: "missing_plan",
      field: "plan",
      title: "Plano para a próxima sessão",
      message: "Indique a progressão prevista ou manutenção da conduta para a próxima consulta.",
      severity: "suggestion",
    });
    score -= 20;
  }

  return {
    isDefensible: warnings.filter((w) => w.severity === "recommended").length === 0,
    score: Math.max(0, score),
    warnings,
  };
}
