import { Hono } from "hono";
import { sql } from "drizzle-orm";
import { createDb } from "../lib/db";
import { requireAuth, DEFAULT_ORG_ID, type AuthVariables } from "../lib/auth";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

type RiskLevel = "high" | "medium";

interface ChurnSignal {
  patient_id: string;
  full_name: string;
  phone: string | null;
  whatsapp: string | null;
  signal_type: "increasing_noshow" | "scheduling_gap";
  risk_level: RiskLevel;
  noshow_count: number | null;
  days_since_last: number | null;
}

function toText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function toNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

function extractRows(result: unknown): any[] {
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object" && "rows" in result && Array.isArray((result as any).rows)) {
    return (result as any).rows;
  }
  return [];
}

const RISK_PRIORITY: Record<RiskLevel, number> = {
  high: 2,
  medium: 1,
};

// GET /api/churn-prediction/at-risk-signals
app.get("/at-risk-signals", requireAuth, async (c) => {
  const user = c.get("user");
  const organizationId = user?.organizationId || DEFAULT_ORG_ID;
  const db = createDb(c.env);

  try {
    const [noshowRaw, gapRaw] = await Promise.all([
      // Sinal 1: Frequência de faltas aumentando (3+ faltas nos últimos 60 dias)
      db.execute(
        sql`SELECT p.id, p.full_name, p.phone, p.phone AS whatsapp,
                COUNT(*)::integer AS noshow_count,
                'increasing_noshow' AS signal_type,
                'high' AS risk_level
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         WHERE a.organization_id = ${organizationId}
           AND a.status::text IN ('faltou', 'faltou_com_aviso', 'faltou_sem_aviso')
           AND a.date::date >= CURRENT_DATE - 60
         GROUP BY p.id, p.full_name, p.phone
         HAVING COUNT(*) >= 3`
      ),

      // Sinal 2: Paciente ativo sem agendamento há 21+ dias (mas com sessão nos últimos 90)
      db.execute(
        sql`SELECT p.id, p.full_name, p.phone, p.phone AS whatsapp,
                (CURRENT_DATE - MAX(a.date::date))::integer AS days_since_last,
                'scheduling_gap' AS signal_type,
                'medium' AS risk_level
         FROM patients p
         JOIN appointments a ON a.patient_id = p.id
         WHERE p.organization_id = ${organizationId}
           AND a.date::date >= CURRENT_DATE - 90
         GROUP BY p.id, p.full_name, p.phone
         HAVING MAX(a.date::date) < CURRENT_DATE - 21
            AND MAX(a.date::date) >= CURRENT_DATE - 90`
      ),
    ]);



    const noshowRows = extractRows(noshowRaw);
    const gapRows = extractRows(gapRaw);

    // Mapear resultados para tipo uniforme
    const noshowSignals: ChurnSignal[] = noshowRows.map((row) => ({
      patient_id: toText(row.id),
      full_name: toText(row.full_name, "Paciente sem nome"),
      phone: toNullableString(row.phone),
      whatsapp: toNullableString(row.whatsapp),
      signal_type: "increasing_noshow",
      risk_level: "high",
      noshow_count: toNullableNumber(row.noshow_count),
      days_since_last: null,
    }));

    const gapSignals: ChurnSignal[] = gapRows.map((row) => ({
      patient_id: toText(row.id),
      full_name: toText(row.full_name, "Paciente sem nome"),
      phone: toNullableString(row.phone),
      whatsapp: toNullableString(row.whatsapp),
      signal_type: "scheduling_gap",
      risk_level: "medium",
      noshow_count: null,
      days_since_last: toNullableNumber(row.days_since_last),
    }));

    // Combinar e deduplicar por patient_id — manter o de maior risco
    const byPatient = new Map<string, ChurnSignal>();

    for (const signal of [...noshowSignals, ...gapSignals]) {
      const existing = byPatient.get(signal.patient_id);
      if (!existing) {
        byPatient.set(signal.patient_id, signal);
      } else {
        const currentPriority = RISK_PRIORITY[signal.risk_level] ?? 0;
        const existingPriority = RISK_PRIORITY[existing.risk_level] ?? 0;
        if (currentPriority > existingPriority) {
          byPatient.set(signal.patient_id, signal);
        }
      }
    }

    const data = Array.from(byPatient.values());

    const highRisk = data.filter((s) => s.risk_level === "high").length;
    const mediumRisk = data.filter((s) => s.risk_level === "medium").length;

    return c.json({
      data,
      total: data.length,
      high_risk: highRisk,
      medium_risk: mediumRisk,
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[churnPrediction] Error:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

export { app as churnPredictionRoutes };




