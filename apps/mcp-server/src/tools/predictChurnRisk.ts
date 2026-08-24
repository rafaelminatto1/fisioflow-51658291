import { z } from "zod";
import { fetchApi } from "../apiClient";

export const predictChurnRiskSchema = z.object({
  patientId: z.string().uuid("patientId deve ser UUID"),
});
export type PredictChurnRiskArgs = z.infer<typeof predictChurnRiskSchema>;

interface PatientData {
  id: string;
  lastSessionDate?: string;
  totalSessions?: number;
  missedSessions?: number;
  treatmentPlanSessions?: number;
  createdAt?: string;
}

interface SessionData {
  data?: Array<{ date: string; status: string }>;
}

function calculateChurnScore(patient: PatientData, sessions: SessionData): {
  score: number;
  risk: "low" | "moderate" | "high" | "critical";
  factors: string[];
} {
  const factors: string[] = [];
  let score = 0;

  // Factor 1: Days since last session (strongest predictor per gym/fitness ML research)
  if (patient.lastSessionDate) {
    const daysSince = Math.floor(
      (Date.now() - new Date(patient.lastSessionDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSince > 30) { score += 40; factors.push(`${daysSince} dias sem sessão (>30d = alto risco)`); }
    else if (daysSince > 14) { score += 25; factors.push(`${daysSince} dias sem sessão (>14d = moderado)`); }
    else if (daysSince > 7) { score += 10; factors.push(`${daysSince} dias sem sessão`); }
  } else {
    score += 30;
    factors.push("Sem data de última sessão registrada");
  }

  // Factor 2: Missed/cancelled sessions ratio
  const total = patient.totalSessions ?? 0;
  const missed = patient.missedSessions ?? 0;
  if (total > 0) {
    const missRate = missed / total;
    if (missRate > 0.3) { score += 25; factors.push(`Taxa de faltas: ${Math.round(missRate * 100)}% (>30%)`); }
    else if (missRate > 0.15) { score += 15; factors.push(`Taxa de faltas: ${Math.round(missRate * 100)}% (>15%)`); }
  }

  // Factor 3: First 90 days critical period
  if (patient.createdAt) {
    const daysSinceCreation = Math.floor(
      (Date.now() - new Date(patient.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSinceCreation <= 90) {
      score += 10;
      factors.push(`Período crítico: primeiros 90 dias (dia ${daysSinceCreation})`);
    }
  }

  // Factor 4: Treatment plan completion
  const planned = patient.treatmentPlanSessions ?? 0;
  if (planned > 0 && total > 0) {
    const completion = total / planned;
    if (completion < 0.3) { score += 15; factors.push(`Apenas ${Math.round(completion * 100)}% do plano concluído`); }
  }

  // Factor 5: Session frequency decline
  const sessionDates = (sessions.data ?? [])
    .filter((s) => s.status !== "cancelled")
    .map((s) => new Date(s.date).getTime())
    .sort((a, b) => a - b);
  if (sessionDates.length >= 4) {
    const recentGap = sessionDates.length >= 2
      ? (sessionDates[sessionDates.length - 1] - sessionDates[sessionDates.length - 2]) / (1000 * 60 * 60 * 24)
      : 0;
    const earlyGap = sessionDates.length >= 3
      ? (sessionDates[2] - sessionDates[1]) / (1000 * 60 * 60 * 24)
      : 0;
    if (earlyGap > 0 && recentGap > earlyGap * 2) {
      score += 10;
      factors.push("Frequência de sessões em declínio");
    }
  }

  const clampedScore = Math.min(100, score);
  const risk = clampedScore >= 70 ? "critical" : clampedScore >= 50 ? "high" : clampedScore >= 25 ? "moderate" : "low";

  return { score: clampedScore, risk, factors };
}

export async function predictChurnRisk(apiUrl: string, token: string, args: PredictChurnRiskArgs) {
  const patient = await fetchApi<PatientData>(apiUrl, token, `/api/patients/${args.patientId}`);
  const sessions = await fetchApi<SessionData>(apiUrl, token, `/api/sessions?patientId=$\{args.patientId}`);
  const prediction = calculateChurnScore(patient, sessions);

  return {
    patientId: args.patientId,
    churnPrediction: prediction,
    recommendations: prediction.risk === "critical"
      ? ["Contato imediato via WhatsApp", "Oferecer reagendamento flexível", "Revisar plano terapêutico"]
      : prediction.risk === "high"
      ? ["Ligar para o paciente em 48h", "Enviar lembrete de exercícios domiciliares"]
      : prediction.risk === "moderate"
      ? ["Monitorar próximas 2 semanas", "Enviar mensagem motivacional"]
      : ["Manter acompanhamento regular"],
  };
}
