import { z } from "zod";

export const SoapSchema = z.object({
  subjective: z.string().describe("Queixa principal, histórico, relato do paciente"),
  objective: z.string().describe("Achados de exame físico, testes, mensurações objetivas"),
  assessment: z.string().describe("Diagnóstico fisioterapêutico, raciocínio clínico"),
  plan: z.string().describe("Conduta, exercícios prescritos, próximos passos"),
});
export type Soap = z.infer<typeof SoapSchema>;

/**
 * Schema único do modelo pós-migração SOAP → observação livre (PR #71).
 * O LLM devolve a observação clínica como texto narrativo e, opcionalmente,
 * a EVA extraída do relato.
 */
export const EvolutionObservacaoSchema = z.object({
  observacao: z
    .string()
    .describe(
      "Texto narrativo único da evolução clínica: relato do paciente, achados do exame, " +
        "análise e conduta integrados em prosa fisioterápica concisa em português brasileiro.",
    ),
  painScale: z
    .number()
    .int()
    .min(0)
    .max(10)
    .nullable()
    .optional()
    .describe("EVA 0–10 extraída do relato quando mencionada. Null se ausente."),
});
export type EvolutionObservacao = z.infer<typeof EvolutionObservacaoSchema>;

export const ExerciseSuggestionSchema = z.object({
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().uuid().optional().describe("ID do exercício recuperado da biblioteca"),
        name: z.string().describe("Nome do exercício em português"),
        rationale: z.string().describe("Justificativa clínica do exercício"),
        targetArea: z.string().describe("Área/articulação alvo (ex: ombro, lombar)"),
        sets: z.number().int().min(1).max(10).optional(),
        reps: z.number().int().min(1).max(50).optional(),
        loadKg: z.number().min(0).optional(),
        duration: z.number().int().min(1).max(3600).optional(),
        frequency: z.string().max(120).optional(),
        precautions: z.array(z.string().max(240)).max(8).optional(),
      }),
    )
    .max(10),
  answer: z.string().max(4000).optional(),
  programRationale: z.string().max(2000).optional(),
  expectedOutcomes: z.array(z.string().max(300)).max(8).optional(),
  progressionCriteria: z.array(z.string().max(300)).max(8).optional(),
  redFlags: z.array(z.string().max(300)).max(8).optional(),
});
export type ExerciseSuggestion = z.infer<typeof ExerciseSuggestionSchema>;

export const ReceiptOcrSchema = z.object({
  valor: z.number().describe("Valor numérico em reais, sem símbolo (ex: 150.00)"),
  nome: z.string().nullable().describe("Nome do pagador/titular"),
  cardLastDigits: z
    .string()
    .regex(/^\d{4}$/)
    .nullable()
    .describe("Últimos 4 dígitos do cartão"),
  isFirstPayment: z
    .boolean()
    .describe("Se o comprovante indica primeira parcela/pagamento inicial"),
  pixKey: z.string().nullable().describe("Chave PIX se visível"),
  dataTransacao: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .describe("Data da transação em formato YYYY-MM-DD"),
});
export type ReceiptOcr = z.infer<typeof ReceiptOcrSchema>;

export const ClinicalReportSchema = z.object({
  summary: z.string().describe("Resumo executivo da análise clínica"),
  trend: z.enum(["positive", "neutral", "negative"]).describe("Tendência evolutiva do paciente"),
  keyFindings: z.array(z.string()).min(1).describe("Principais achados clínicos objetivos"),
  clinicalReasoning: z.string().describe("Raciocínio clínico estruturado baseado nas métricas"),
  recommendations: z.array(z.string()).min(1).describe("Recomendações de conduta, próximos passos"),
  riskFactors: z.array(z.string()).describe("Fatores de risco identificados (vazio se nenhum)"),
});
export type ClinicalReport = z.infer<typeof ClinicalReportSchema>;

export const SoapSummarySchema = z.object({
  subjective: z
    .string()
    .describe("Resumo subjetivo com queixas, evolução percebida e resposta relatada pelo paciente."),
  objective: z
    .string()
    .describe("Resumo objetivo com achados observáveis, medições, testes e resposta ao tratamento."),
  assessment: z
    .string()
    .describe("Síntese do raciocínio clínico, progressão e hipóteses funcionais mais prováveis."),
  plan: z
    .string()
    .describe("Próximos passos clínicos, condutas sugeridas, monitoramento e orientações."),
});
export type SoapSummary = z.infer<typeof SoapSummarySchema>;

export const FormSuggestionSchema = z.object({
  suggestions: z
    .array(
      z.object({
        label: z.string().describe("Nome do campo/teste sugerido"),
        reason: z.string().describe("Por que este campo/teste é relevante para o contexto"),
        category: z.enum([
          "escala_dor",
          "amplitude_movimento",
          "forca_muscular",
          "teste_especial",
          "funcional",
          "outro",
        ]),
      }),
    )
    .min(1)
    .max(15),
});
export type FormSuggestion = z.infer<typeof FormSuggestionSchema>;

export const TreatmentAdherenceSchema = z.object({
  riskLevel: z.enum(["low", "medium", "high"]).describe("Nível de risco de não-aderência"),
  confidenceScore: z.number().min(0).max(1).describe("Confiança da predição (0-1)"),
  primaryFactors: z
    .array(z.string())
    .min(1)
    .describe("Fatores principais que influenciam a aderência"),
  suggestion: z.string().describe("Conduta sugerida em português"),
  nextActions: z
    .array(
      z.object({
        action: z.string(),
        priority: z.enum(["high", "medium", "low"]),
      }),
    )
    .describe("Ações concretas recomendadas"),
});
export type TreatmentAdherence = z.infer<typeof TreatmentAdherenceSchema>;

export const FastProcessingSchema = z.object({
  result: z.string().describe("O texto processado ou corrigido"),
});
export type FastProcessing = z.infer<typeof FastProcessingSchema>;
