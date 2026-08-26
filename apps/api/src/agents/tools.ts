import { z } from "zod";
import { getRawSql } from "../lib/db";
import { runSearch } from "../routes/evidence";
import { searchAiSearch } from "../lib/cloudflareAiSearch";
import { runAi } from "../lib/ai-native";
import { WORKERS_AI_MODELS } from "../lib/workersAi";
import type { CopilotTool } from "../lib/copilot/types";
import type { Env } from "../types/env";

/**
 * PubMed é indexado em inglês. O modelo de chat frequentemente envia a query em
 * PT-BR (com ou sem acentos), retornando zero resultados. Normalizamos sempre para
 * keywords clínicas em inglês via um modelo rápido antes de consultar.
 */
async function toEnglishQuery(env: Env, q: string): Promise<string> {
  try {
    const cleanQ = q.replace(/^\[Filtro:[^\]]+\]\s*/i, "").trim();
    const res = (await runAi(
      env,
      WORKERS_AI_MODELS.llama_3_1_8b,
      {
        messages: [
          {
            role: "system",
            content:
              "You translate a medical search query into concise English keywords for a PubMed search. " +
              "If the input is already English, return it unchanged. Output ONLY the query text — no quotes, no explanation.",
          },
          { role: "user", content: cleanQ },
        ],
        temperature: 0.1,
        max_tokens: 60,
      },
      { cache: true, cacheTtl: 86400 },
    )) as { response?: string; choices?: Array<{ message?: { content?: string } }> };
    const text = res.response ?? res.choices?.[0]?.message?.content ?? "";
    const translated = text.trim().replace(/^["']|["']$/g, "").split("\n")[0].trim();
    return translated.length >= 3 ? translated : cleanQ;
  } catch {
    return q.replace(/^\[Filtro:[^\]]+\]\s*/i, "").trim();
  }
}

export function buildRegistry(): CopilotTool[] {
  return [
    {
      name: "search_evidence",
      description: "Busca evidência científica (PubMed) por palavra-chave clínica.",
      parameters: z.object({
        q: z.string().min(3),
        limit: z.coerce.number().int().min(1).max(20).optional(),
      }),
      execute: async (ctx, args) => {
        const q = await toEnglishQuery(ctx.env, String(args.q));
        const res = (await runSearch(ctx.env, { ...args, q })) as {
          count?: number;
          data?: Array<{
            pmid: string;
            title: string;
            journal?: string | null;
            pubDate?: string | null;
            pub_date?: string | null;
            evidenceLevel?: string | null;
            evidence_level?: string | null;
            abstract?: string | null;
          }>;
        };
        // Compact articles to prevent context bloat and FP8 token degeneration
        const rawArticles = res.data ?? [];
        const articles = rawArticles.slice(0, 6).map((a) => ({
          pmid: a.pmid,
          title: a.title,
          journal: a.journal ?? null,
          pub_date: a.pubDate ?? a.pub_date ?? null,
          evidence_level: a.evidenceLevel ?? a.evidence_level ?? null,
          summary: a.abstract ? (a.abstract.length > 350 ? `${a.abstract.slice(0, 350)}...` : a.abstract) : null,
        }));
        return {
          count: res.count ?? rawArticles.length,
          articles,
          query_used: q,
        };
      },
    },
    {
      name: "search_clinical_knowledge",
      description:
        "Busca na base de conhecimento clínico da clínica (páginas da Wiki, trilhas de evidência e protocolos de reabilitação com fases e semanas). " +
        "Use para fundamentar condutas, patologias e protocolos internos. Retorna trechos estruturados com título, fases/semanas e fonte para citação.",
      parameters: z.object({
        q: z.string().trim().min(3),
        limit: z.coerce.number().int().min(1).max(10).optional(),
      }),
      execute: async (ctx, args) => {
        const rawQuery = String(args.q);
        const limit = Math.min(Number(args.limit ?? 6), 10);
        const cleanQ = rawQuery
          .replace(/^\[Filtro:[^\]]+\]\s*/i, "")
          .replace(/[()[\]{}*]/g, " ")
          .trim();

        // Extrai tokens e termos clínicos para busca resiliente
        const termSet = new Set<string>();
        if (cleanQ.length >= 2) termSet.add(cleanQ.toLowerCase());

        const words = cleanQ
          .toLowerCase()
          .split(/\s+/)
          .map((w) => w.replace(/^[^\wáéíóúâêîôûãõç]+|[^\wáéíóúâêîôûãõç]+$/g, ""))
          .filter((w) => w.length >= 2);

        const stopWords = new Set([
          "protocolo", "protocolos", "semana", "semanas", "fase", "fases", "guia", "trilha",
          "para", "com", "dos", "das", "uma", "uns", "sobre", "qual", "como", "quais", "pos", "pós",
          "op", "operatório", "operatorio", "reabilitação", "reabilitacao"
        ]);

        for (const w of words) {
          if (!stopWords.has(w)) {
            termSet.add(w);
          }
        }

        // Expansões clínicas de sinônimos/termos correlacionados
        if (/lca|cruzado/i.test(cleanQ)) {
          termSet.add("lca");
          termSet.add("cruzado");
        }
        if (/manguito|supraespinhal|rotador/i.test(cleanQ)) {
          termSet.add("manguito");
          termSet.add("rotador");
        }
        if (/hernia|lombar|l4|l5|s1|discal/i.test(cleanQ)) {
          termSet.add("hernia");
          termSet.add("lombar");
        }
        if (/tornozelo|aquiles|entorse/i.test(cleanQ)) {
          termSet.add("tornozelo");
          termSet.add("aquiles");
        }
        if (/menisco|meniscal|patelar/i.test(cleanQ)) {
          termSet.add("menisco");
          termSet.add("patelar");
        }

        const keywords = Array.from(termSet).filter((t) => t.length >= 2);
        const searchPatterns = keywords.map((k) => `%${k}%`);

        let sources: Array<{ title: string; source: string; score: number | null; content: string }> = [];

        // 1. Cloudflare AI Search RAG (Vector / Hybrid Search)
        if (ctx.env.AI_SEARCH) {
          try {
            const res = await searchAiSearch(ctx.env, {
              query: cleanQ,
              maxNumResults: limit,
            });
            const ragSources = (res.sources || []).map((s) => ({
              title: (s.metadata?.title as string) ?? s.filename,
              source: (s.metadata?.source as string) ?? "ai_search",
              score: s.score ?? null,
              content: s.content ?? "",
            }));
            sources.push(...ragSources);
          } catch (e) {
            console.error("[search_clinical_knowledge] AI_SEARCH RAG query failed:", e);
          }
        }

        // 2. Database Multi-Source Search (Wiki Pages + Exercise Protocols)
        try {
          const sql = getRawSql(ctx.env, "read");

          // Busca em wiki_pages
          const wikiRes = await sql(
            `SELECT id, title, 'wiki_pages' AS source, LEFT(content, 2000) AS content,
                    CASE
                      WHEN title ILIKE $2 THEN 100
                      WHEN title ILIKE ANY($3) THEN 80
                      WHEN content ILIKE ANY($3) THEN 35
                      ELSE 10
                    END AS rank
               FROM wiki_pages
              WHERE (organization_id = $1 OR is_public = true OR organization_id IS NULL)
                AND (
                  title ILIKE $2
                  OR title ILIKE ANY($3)
                  OR content ILIKE ANY($3)
                  OR slug ILIKE ANY($3)
                )
              ORDER BY rank DESC
              LIMIT $4`,
            [ctx.user.organizationId, `%${cleanQ}%`, searchPatterns, limit],
          );

          // Busca em exercise_protocols (com fases, metas e marcos)
          const protoRes = await sql(
            `SELECT id, name AS title, condition_name, description, objectives,
                    phases, milestones, progression_criteria, contraindications,
                    'exercise_protocols' AS source,
                    CASE
                      WHEN name ILIKE $2 THEN 100
                      WHEN name ILIKE ANY($3) THEN 85
                      WHEN condition_name ILIKE ANY($3) THEN 65
                      WHEN description ILIKE ANY($3) OR objectives ILIKE ANY($3) THEN 45
                      WHEN phases::text ILIKE ANY($3) THEN 40
                      ELSE 10
                    END AS rank
               FROM exercise_protocols
              WHERE (organization_id = $1 OR is_public = true)
                AND (is_active = true OR is_active IS NULL)
                AND (
                  name ILIKE $2
                  OR name ILIKE ANY($3)
                  OR condition_name ILIKE ANY($3)
                  OR description ILIKE ANY($3)
                  OR objectives ILIKE ANY($3)
                  OR phases::text ILIKE ANY($3)
                )
              ORDER BY rank DESC
              LIMIT $4`,
            [ctx.user.organizationId, `%${cleanQ}%`, searchPatterns, limit],
          );

          const wikiRows = (wikiRes.rows ?? []) as Array<{
            id: string;
            title: string;
            source: string;
            content: string | null;
            rank: number;
          }>;

          for (const w of wikiRows) {
            sources.push({
              title: w.title,
              source: "Wiki Clínica",
              score: (w.rank ?? 50) / 100,
              content: w.content ?? "",
            });
          }

          const protoRows = (protoRes.rows ?? []) as Array<{
            id: string;
            title: string;
            condition_name: string | null;
            description: string | null;
            objectives: string | null;
            phases: unknown;
            milestones: unknown;
            progression_criteria: unknown;
            contraindications: string | null;
            source: string;
            rank: number;
          }>;

          for (const p of protoRows) {
            const parts: string[] = [];
            if (p.condition_name) parts.push(`Condição: ${p.condition_name}`);
            if (p.description) parts.push(`Descrição: ${p.description}`);
            if (p.objectives) parts.push(`Objetivos: ${p.objectives}`);

            try {
              const phases = typeof p.phases === "string" ? JSON.parse(p.phases) : p.phases;
              if (Array.isArray(phases) && phases.length > 0) {
                parts.push("Fases Clínicas e Prazos:");
                for (const ph of phases) {
                  const weeks = ph.weekStart && ph.weekEnd ? ` [Semanas ${ph.weekStart} a ${ph.weekEnd}]` : "";
                  const goals = Array.isArray(ph.goals) && ph.goals.length ? ` | Metas: ${ph.goals.slice(0, 4).join("; ")}` : "";
                  const precautions = Array.isArray(ph.precautions) && ph.precautions.length ? ` | Cuidados: ${ph.precautions.slice(0, 4).join("; ")}` : "";
                  parts.push(`- ${ph.name || "Fase"}${weeks}${goals}${precautions}`);
                }
              }
            } catch {}

            try {
              const milestones = typeof p.milestones === "string" ? JSON.parse(p.milestones) : p.milestones;
              if (Array.isArray(milestones) && milestones.length > 0) {
                parts.push("Marcos de Evolução:");
                for (const m of milestones.slice(0, 4)) {
                  const wk = m.week ? ` (Semana ${m.week})` : "";
                  const crit = Array.isArray(m.criteria) ? `: ${m.criteria.slice(0, 3).join(", ")}` : "";
                  parts.push(`- ${m.title || "Marco"}${wk}${crit}`);
                }
              }
            } catch {}

            try {
              const prog = typeof p.progression_criteria === "string" ? JSON.parse(p.progression_criteria) : p.progression_criteria;
              if (Array.isArray(prog) && prog.length > 0) {
                parts.push("Critérios de Progressão:");
                for (const pr of prog.slice(0, 3)) {
                  const crit = Array.isArray(pr.criteria) ? pr.criteria.slice(0, 3).join(", ") : String(pr.criteria || "");
                  parts.push(`- ${pr.phase || "Transição"}: ${crit}`);
                }
              }
            } catch {}

            if (p.contraindications) parts.push(`Contraindicações: ${p.contraindications}`);

            sources.push({
              title: p.title,
              source: "Protocolo Clínico",
              score: (p.rank ?? 50) / 100,
              content: parts.join("\n"),
            });
          }
        } catch (e) {
          console.error("[search_clinical_knowledge] DB query failed:", e);
        }

        // Deduplica e ordena por relevância/score
        const seenTitles = new Set<string>();
        const uniqueSources: typeof sources = [];
        for (const s of sources) {
          const key = s.title.toLowerCase().trim();
          if (!seenTitles.has(key)) {
            seenTitles.add(key);
            uniqueSources.push(s);
          }
        }

        uniqueSources.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

        return {
          count: uniqueSources.length,
          query_used: cleanQ,
          sources: uniqueSources.slice(0, limit).map((s) => ({
            title: s.title,
            source: s.source,
            score: s.score,
            content: s.content && s.content.length > 1200 ? `${s.content.slice(0, 1200)}...` : s.content,
          })),
        };
      },
    },
    {
      name: "search_exercises",
      description: "Busca exercícios na biblioteca da clínica.",
      parameters: z.object({
        q: z.string().min(2),
        limit: z.coerce.number().int().min(1).max(20).optional(),
      }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const limit = Math.min(Number(args.limit ?? 10), 15);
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
      description: "Histórico clínico de um paciente (dados + últimas sessões).",
      parameters: z.object({ patientId: z.string().uuid() }),
      execute: async (ctx, args) => {
        const sql = getRawSql(ctx.env, "read");
        const patient = await sql(
          `SELECT id, full_name, birth_date, gender, main_condition, clinical_notes, status
             FROM patients WHERE id = $1 AND organization_id = $2`,
          [args.patientId, ctx.user.organizationId],
        );
        const sessions = await sql(
          `SELECT id, date, observacao FROM sessions
            WHERE patient_id = $1 AND organization_id = $2
            ORDER BY date DESC LIMIT 6`,
          [args.patientId, ctx.user.organizationId],
        );
        const pRow = (patient as { rows?: Array<Record<string, unknown>> }).rows?.[0] ?? null;
        const sRows = ((sessions as { rows?: Array<Record<string, unknown>> }).rows ?? []).map((s) => ({
          id: s.id,
          date: s.date,
          observacao: typeof s.observacao === "string" && s.observacao.length > 250 ? `${s.observacao.slice(0, 250)}...` : s.observacao,
        }));
        return {
          patient: pRow,
          sessions: sRows,
        };
      },
    },
    {
      name: "get_daily_appointments",
      description:
        "Consulta agendamentos e consultas da clínica para uma data específica ou para hoje (se data não for informada). " +
        "Retorna a lista de consultas com horário, paciente, status e observações.",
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
      description: "Busca pacientes da clínica por nome ou telefone.",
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
      description: "Agenda uma sessão/consulta para um paciente.",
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
  ];
}
