import { z } from "zod";
import { getRawSql } from "../lib/db";
import { runSearch } from "../routes/evidence";
import { searchAiSearch } from "../lib/cloudflareAiSearch";
import { runAi } from "../lib/ai-native";
import { WORKERS_AI_MODELS } from "../lib/workersAi";
import type { CopilotTool } from "../lib/copilot/types";
import type { Env } from "../types/env";
import { executeReadOnlySqlTool } from "./tools/executeReadOnlySql";

/**
 * PubMed e indexado em ingles. O modelo de chat frequentemente envia a query em
 * PT-BR (com ou sem acentos), retornando zero resultados. Normalizamos sempre para
 * keywords clinicas em ingles via um modelo rapido antes de consultar.
 */
async function toEnglishQuery(env: Env, q: string): Promise<string> {
  try {
    const res = (await runAi(env, WORKERS_AI_MODELS.llama_3_1_8b, {
      messages: [
        {
          role: "system",
          content:
            "You translate a medical search query into concise English keywords for a PubMed search. " +
            "If the input is already English, return it unchanged. Output ONLY the query text - no quotes, no explanation.",
        },
        { role: "user", content: q },
      ],
    })) as { response?: string; choices?: Array<{ message?: { content?: string } }> };
    const text = res.response ?? res.choices?.[0]?.message?.content ?? "";
    const translated = text.trim().replace(/^["']|["']$/g, "").split("\n")[0].trim();
    return translated.length >= 3 ? translated : q;
  } catch {
    return q;
  }
}

export function buildRegistry(): CopilotTool[] {
  return [
    {
      name: "search_evidence",
      description: "Busca evidencia cientifica (PubMed) por palavra-chave clinica.",
      parameters: z.object({
        q: z.string().min(3),
        limit: z.coerce.number().int().min(1).max(20).optional(),
      }),
      execute: async (ctx, args) => {
        const q = await toEnglishQuery(ctx.env, String(args.q));
        return runSearch(ctx.env, { ...args, q });
      },
    },
    {
      name: "search_clinical_knowledge",
      description:
        "Busca na base de conhecimento clinico da clinica (wiki e protocolos indexados). " +
        "Use para fundamentar condutas em protocolos internos. Retorna trechos com o titulo da fonte para citacao.",
      parameters: z.object({
        q: z.string().min(3),
        limit: z.coerce.number().int().min(1).max(10).optional(),
      }),
      execute: async (ctx, args) => {
        const queryTerm = String(args.q);
        const limit = Math.min(Number(args.limit ?? 6), 10);
        let sources: Array<{ title: string; source: string; score: number | null; content: string }> = [];

        if (ctx.env.AI_SEARCH) {
          try {
            const res = await searchAiSearch(ctx.env, {
              organizationId: ctx.user.organizationId,
              query: queryTerm,
              maxNumResults: limit,
            });
            sources = (res.sources || []).map((s) => ({
              title: (s.metadata?.title as string) ?? s.filename,
              source: (s.metadata?.source as string) ?? "kb",
              score: s.score ?? null,
              content: s.content ?? "",
            }));
          } catch (e) {
            console.error("[search_clinical_knowledge] AI_SEARCH RAG query failed:", e);
          }
        }

        // DB Fallback if AI_SEARCH returns no sources
        if (sources.length === 0) {
          try {
            const sql = getRawSql(ctx.env, "read");
            const dbRes = await sql(
              `SELECT id, name AS title, description AS content, 'exercise_protocols' AS source
                 FROM exercise_protocols
                WHERE (organization_id = $1 OR is_public = true)
                  AND (name ILIKE $2 OR description ILIKE $2)
                LIMIT $3`,
              [ctx.user.organizationId, `%${queryTerm}%`, limit],
            );
            const rows: Array<{ title: string; content: string | null; source: string }> = dbRes.rows ?? [];
            sources = rows.map((r) => ({
              title: r.title,
              source: r.source,
              score: 1.0,
              content: r.content ?? "",
            }));
          } catch (e) {
            console.error("[search_clinical_knowledge] DB protocol fallback query failed:", e);
          }
        }

        return { sources };
      },
    },
    {
      name: "search_exercises",
      description: "Busca exercicios na biblioteca da clinica.",
      parameters: z.object({
        q: z.string().min(2),
        limit: z.coerce.number().int().min(1).max(20).optional(),
      }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const limit = Math.min(Number(args.limit ?? 10), 20);
        const res = await sql(
          `SELECT id, name, difficulty, body_parts, equipment
             FROM exercises
            WHERE (organization_id = $1 OR is_public = true) AND is_active = true
              AND to_tsvector('portuguese', coalesce(name,'') || ' ' || coalesce(name_en,''))
                  @@ websearch_to_tsquery('portuguese', $2)
            LIMIT $3`,
          [ctx.user.organizationId, String(args.q), limit],
        );
        return (res as { rows?: unknown[] }).rows ?? [];
      },
    },
    {
      name: "get_patient_history",
      description: "Historico clinico de um paciente (dados + ultimas sessoes).",
      parameters: z.object({ patientId: z.string().uuid() }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const patient = await sql(`SELECT * FROM patients WHERE id = $1 AND organization_id = $2`, [
          args.patientId,
          ctx.user.organizationId,
        ]);
        const sessions = await sql(
          `SELECT id, date, observacao FROM sessions
            WHERE patient_id = $1 AND organization_id = $2
            ORDER BY date DESC LIMIT 10`,
          [args.patientId, ctx.user.organizationId],
        );
        return {
          patient: (patient as { rows?: unknown[] }).rows?.[0] ?? null,
          sessions: (sessions as { rows?: unknown[] }).rows ?? [],
        };
      },
    },
    {
      name: "get_daily_appointments",
      description:
        "Consulta agendamentos e consultas da clinica para uma data especifica ou para hoje (se data nao for informada). " +
        "Retorna a lista de consultas com horario, paciente, status e observacoes.",
      parameters: z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        status: z.string().optional(),
        patientId: z.string().uuid().optional(),
      }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const targetDate =
          args.date && /^\d{4}-\d{2}-\d{2}$/.test(String(args.date))
            ? String(args.date)
            : new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

        let query = `
          SELECT a.id,
                 to_char(a.date, 'YYYY-MM-DD') AS date,
                 substr(a.start_time::text, 1, 5) AS start_time,
                 substr(a.end_time::text, 1, 5) AS end_time,
                 a.status,
                 a.notes,
                 p.id AS patient_id,
                 p.full_name AS patient_name,
                 p.phone AS patient_phone
            FROM appointments a
            LEFT JOIN patients p ON p.id = a.patient_id
           WHERE a.organization_id = $1
             AND a.deleted_at IS NULL
             AND a.date = $2::date
        `;
        const params: unknown[] = [ctx.user.organizationId, targetDate];

        if (args.status) {
          params.push(args.status);
          query += ` AND a.status = $${params.length}`;
        }
        if (args.patientId) {
          params.push(args.patientId);
          query += ` AND a.patient_id = $${params.length}`;
        }
        query += ` ORDER BY a.start_time ASC NULLS LAST`;

        const res = await sql(query, params);
        return {
          date: targetDate,
          count: res.rows?.length ?? 0,
          appointments: res.rows ?? [],
        };
      },
    },
    {
      name: "search_patients",
      description: "Busca pacientes da clinica por nome ou telefone.",
      parameters: z.object({
        q: z.string().min(1),
        limit: z.coerce.number().int().min(1).max(20).optional(),
      }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const limit = Math.min(Number(args.limit ?? 10), 20);
        const res = await sql(
          `SELECT id, full_name, phone, main_condition, status
             FROM patients
            WHERE organization_id = $1
              AND (full_name ILIKE $2 OR phone ILIKE $2)
            LIMIT $3`,
          [ctx.user.organizationId, `%${args.q}%`, limit],
        );
        return (res as { rows?: unknown[] }).rows ?? [];
      },
    },
    {
      name: "schedule_session",
      description: "Agenda uma sessao/consulta para um paciente.",
      parameters: z.object({
        patientId: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        durationMinutes: z.coerce.number().int().min(5).max(480).optional(),
        notes: z.string().max(2000).optional(),
      }),
      execute: async (ctx, args) => {
        const res = await fetch(`${ctx.baseUrl}/api/appointments`, {
          method: "POST",
          headers: { Authorization: `Bearer ${ctx.token}`, "Content-Type": "application/json" },
          body: JSON.stringify(args),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { error: `Falha ao agendar: ${res.status}`, detail: data };
        return data;
      },
    },
    executeReadOnlySqlTool,
  ];
}