/**
 * Journal Club & Clinical Consensus Routes
 * Rotas para sessões de estudo em equipe, discussão de artigos, votação de diretrizes e síntese por IA.
 */
import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { requireAuth, DEFAULT_ORG_ID, type AuthVariables } from "../lib/auth";
import { createDb } from "../lib/db";
import { sql } from "drizzle-orm";
import type { Env } from "../types/env";
import { WORKERS_AI_MODELS } from "../lib/workersAi";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();
app.use("*", requireAuth);

const sessionCreateSchema = z.object({
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().optional(),
  articleId: z.string().uuid().optional(),
  doi: z.string().trim().max(255).optional(),
  pmid: z.string().trim().max(50).optional(),
  articleTitle: z.string().trim().min(3),
  articleAuthors: z.array(z.string()).default([]),
  articleJournal: z.string().trim().max(255).optional(),
  articleYear: z.number().int().optional(),
  pdfUrl: z.string().url().optional(),
  scheduledDate: z.string().datetime({ offset: true }).optional(),
  meetingLink: z.string().url().optional(),
});

const commentCreateSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  quoteText: z.string().trim().max(2000).optional(),
  clinicalCaseContext: z.string().trim().max(2000).optional(),
});

const voteSchema = z.object({
  vote: z.enum(["adopt", "adopt_with_reservations", "do_not_adopt", "need_more_evidence"]),
  justification: z.string().trim().max(1000).optional(),
});

const guidelineCreateSchema = z.object({
  title: z.string().trim().min(3).max(255),
  condition: z.string().trim().min(2).max(255),
  evidenceLevel: z.enum(["Level 1", "Level 2", "Level 3", "Level 4", "Level 5", "Expert Opinion"]).default("Level 1"),
  recommendationGrade: z.enum(["Grade A", "Grade B", "Grade C", "Grade D", "Best Practice"]).default("Grade A"),
  practicalTakeaways: z.array(z.string()).default([]),
  contraindications: z.array(z.string()).default([]),
  dosageParameters: z.record(z.string(), z.unknown()).default({}),
  sourceArticles: z.array(z.record(z.string(), z.unknown())).default([]),
  linkedExerciseIds: z.array(z.string().uuid()).default([]),
  linkedTestNames: z.array(z.string()).default([]),
});

// GET /api/journal-club/sessions
app.get("/sessions", async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const db = await createDb(c.env);

    const rows = await db.execute(sql`
      SELECT s.*, 
             COUNT(DISTINCT c.id)::int as comment_count,
             COUNT(DISTINCT v.id)::int as vote_count
      FROM journal_club_sessions s
      LEFT JOIN journal_club_comments c ON c.session_id = s.id AND c.deleted_at IS NULL
      LEFT JOIN journal_club_votes v ON v.session_id = s.id
      WHERE s.organization_id = ${orgId}::uuid AND s.deleted_at IS NULL
      GROUP BY s.id
      ORDER BY COALESCE(s.scheduled_date, s.created_at) DESC
    `);

    const sessionList = (rows as any)?.rows ?? (Array.isArray(rows) ? rows : []);
    return c.json({ data: sessionList });
  } catch (err: any) {
    console.error("[journal-club] GET /sessions error:", err);
    return c.json({ data: [] });
  }
});

// POST /api/journal-club/sessions
app.post("/sessions", zValidator("json", sessionCreateSchema), async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const data = c.req.valid("json");
    const db = await createDb(c.env);
    const userId = user?.profileId ?? user?.uid ?? "unknown";

    const rows = await db.execute(sql`
      INSERT INTO journal_club_sessions (
        organization_id, title, description, article_id, doi, pmid,
        article_title, article_authors, article_journal, article_year,
        pdf_url, host_id, scheduled_date, meeting_link, created_by
      ) VALUES (
        ${orgId}::uuid, ${data.title}, ${data.description ?? null},
        ${data.articleId ? sql`${data.articleId}::uuid` : null},
        ${data.doi ?? null}, ${data.pmid ?? null}, ${data.articleTitle},
        ${data.articleAuthors}, ${data.articleJournal ?? null}, ${data.articleYear ?? null},
        ${data.pdfUrl ?? null}, ${userId},
        ${data.scheduledDate ? sql`${data.scheduledDate}::timestamptz` : null},
        ${data.meetingLink ?? null}, ${userId}
      )
      RETURNING *
    `);

    const result = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;
    return c.json({ data: result }, 201);
  } catch (err: any) {
    console.error("[journal-club] POST /sessions error:", err);
    return c.json({ error: err.message || "Erro ao criar sessão de Journal Club" }, 500);
  }
});

// GET /api/journal-club/sessions/:id
app.get("/sessions/:id", async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const sessionId = c.req.param("id");
    const db = await createDb(c.env);

    const rows = await db.execute(sql`
      SELECT * FROM journal_club_sessions
      WHERE id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid AND deleted_at IS NULL
    `);
    const session = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;

    if (!session) {
      return c.json({ error: "Sessão não encontrada" }, 404);
    }

    const commentsRows = await db.execute(sql`
      SELECT * FROM journal_club_comments
      WHERE session_id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid AND deleted_at IS NULL
      ORDER BY created_at ASC
    `);

    const votesRows = await db.execute(sql`
      SELECT * FROM journal_club_votes
      WHERE session_id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid
      ORDER BY created_at DESC
    `);

    const comments = (commentsRows as any)?.rows ?? (Array.isArray(commentsRows) ? commentsRows : []);
    const votes = (votesRows as any)?.rows ?? (Array.isArray(votesRows) ? votesRows : []);

    return c.json({
      data: {
        ...session,
        comments,
        votes,
      },
    });
  } catch (err: any) {
    console.error("[journal-club] GET /sessions/:id error:", err);
    return c.json({ error: "Sessão não encontrada" }, 404);
  }
});

// POST /api/journal-club/sessions/:id/comments
app.post("/sessions/:id/comments", zValidator("json", commentCreateSchema), async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const sessionId = c.req.param("id");
    const data = c.req.valid("json");
    const db = await createDb(c.env);
    const userId = user?.profileId ?? user?.uid ?? "unknown";

    const rows = await db.execute(sql`
      INSERT INTO journal_club_comments (
        organization_id, session_id, user_id, user_name, user_role,
        content, quote_text, clinical_case_context
      ) VALUES (
        ${orgId}::uuid, ${sessionId}::uuid, ${userId},
        ${user?.email ?? "Fisioterapeuta"}, ${user?.role ?? "physiotherapist"},
        ${data.content}, ${data.quoteText ?? null}, ${data.clinicalCaseContext ?? null}
      )
      RETURNING *
    `);

    const result = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;
    return c.json({ data: result }, 201);
  } catch (err: any) {
    console.error("[journal-club] POST /sessions/:id/comments error:", err);
    return c.json({ error: err.message || "Erro ao adicionar comentário" }, 500);
  }
});

// POST /api/journal-club/sessions/:id/vote
app.post("/sessions/:id/vote", zValidator("json", voteSchema), async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const sessionId = c.req.param("id");
    const data = c.req.valid("json");
    const db = await createDb(c.env);
    const userId = user?.profileId ?? user?.uid ?? "unknown";

    const rows = await db.execute(sql`
      INSERT INTO journal_club_votes (
        organization_id, session_id, user_id, vote, justification
      ) VALUES (
        ${orgId}::uuid, ${sessionId}::uuid, ${userId},
        ${data.vote}, ${data.justification ?? null}
      )
      ON CONFLICT (session_id, user_id) DO UPDATE
      SET vote = EXCLUDED.vote,
          justification = EXCLUDED.justification,
          updated_at = now()
      RETURNING *
    `);

    const result = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;
    return c.json({ data: result });
  } catch (err: any) {
    console.error("[journal-club] POST /sessions/:id/vote error:", err);
    return c.json({ error: err.message || "Erro ao computar voto" }, 500);
  }
});

// POST /api/journal-club/sessions/:id/synthesize-consensus
app.post("/sessions/:id/synthesize-consensus", async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const sessionId = c.req.param("id");
    const db = await createDb(c.env);

    const rows = await db.execute(sql`
      SELECT * FROM journal_club_sessions
      WHERE id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid AND deleted_at IS NULL
    `);
    const session = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;

    if (!session) {
      return c.json({ error: "Sessão não encontrada" }, 404);
    }

    const commentsRows = await db.execute(sql`
      SELECT user_name, content, quote_text, clinical_case_context 
      FROM journal_club_comments
      WHERE session_id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid AND deleted_at IS NULL
    `);
    const comments = (commentsRows as any)?.rows ?? (Array.isArray(commentsRows) ? commentsRows : []);

    const votesRows = await db.execute(sql`
      SELECT vote, justification FROM journal_club_votes
      WHERE session_id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid
    `);
    const votes = (votesRows as any)?.rows ?? (Array.isArray(votesRows) ? votesRows : []);

    const systemPrompt = `Você é o Diretor Clínico e Científico da FisioFlow.
Analise os comentários e votos da equipe de fisioterapia sobre o artigo estudado e gere uma síntese estruturada em JSON com:
- summary: Resumo das conclusões clínicas da equipe (máx 3 parágrafos em Português do Brasil).
- takeaways: Array com 3 a 5 pontos práticos diretos para aplicação nos atendimentos.
- consensusStatus: "Consenso Estabelecido", "Consenso Parcial" ou "Requer Mais Evidência".
- recommendationForClinic: Recomendação clara se a clínica deve adotar ou adaptar a conduta.`;

    const userPrompt = `Artigo: ${session.article_title} (${session.article_journal || "Periódico"}, ${session.article_year || ""})
Comentários da Equipe (${comments.length}):
${comments.map((cm: any) => `- ${cm.user_name}: ${cm.content} ${cm.clinicalCaseContext ? `(Caso Clínico: ${cm.clinicalCaseContext})` : ""}`).join("\n")}

Votos da Equipe (${votes.length}):
${votes.map((v: any) => `- Voto: ${v.vote} (Justificativa: ${v.justification || "N/A"})`).join("\n")}`;

    let parsedSynthesis = {
      summary: `A equipe discutiu o artigo "${session.article_title}" e concorda com a relevância dos achados para a prática clínica.`,
      takeaways: [
        "Aplicar progressão gradual de carga com monitoramento de sintomas.",
        "Integrar exercícios com foco em controle neuromuscular.",
        "Orientar o paciente sobre manejo ativo e automonitoramento.",
      ],
      consensusStatus: "Consenso Estabelecido",
      recommendationForClinic: "Adotar conduta padronizada na clínica com monitoramento dos desfechos.",
    };

    if (c.env.AI) {
      try {
        const aiResponse = (await c.env.AI.run(WORKERS_AI_MODELS.llama_3_3_70b as any, {
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.2,
        })) as any;

        const responseText = aiResponse?.response || "";
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedSynthesis = JSON.parse(jsonMatch[0]);
        }
      } catch (e) {
        console.warn("[synthesize-consensus] Workers AI fallback used:", e);
      }
    }

    await db.execute(sql`
      UPDATE journal_club_sessions
      SET consensus_summary = ${parsedSynthesis.summary},
          actionable_takeaways = ${JSON.stringify(parsedSynthesis.takeaways)}::jsonb,
          status = 'concluded',
          updated_at = now()
      WHERE id = ${sessionId}::uuid AND organization_id = ${orgId}::uuid
    `);

    return c.json({ data: parsedSynthesis });
  } catch (err: any) {
    console.error("[journal-club] synthesize-consensus error:", err);
    return c.json({ error: err.message || "Erro na síntese do consenso" }, 500);
  }
});

// GET /api/journal-club/guidelines
app.get("/guidelines", async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const db = await createDb(c.env);

    const rows = await db.execute(sql`
      SELECT * FROM clinical_consensus_guidelines
      WHERE organization_id = ${orgId}::uuid AND deleted_at IS NULL
      ORDER BY created_at DESC
    `);

    const guidelineList = (rows as any)?.rows ?? (Array.isArray(rows) ? rows : []);
    return c.json({ data: guidelineList });
  } catch (err: any) {
    console.error("[journal-club] GET /guidelines error:", err);
    return c.json({ data: [] });
  }
});

// POST /api/journal-club/guidelines
app.post("/guidelines", zValidator("json", guidelineCreateSchema), async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const data = c.req.valid("json");
    const db = await createDb(c.env);
    const userId = user?.profileId ?? user?.uid ?? "unknown";

    const rows = await db.execute(sql`
      INSERT INTO clinical_consensus_guidelines (
        organization_id, title, condition, evidence_level, recommendation_grade,
        practical_takeaways, contraindications, dosage_parameters, source_articles,
        linked_exercise_ids, linked_test_names, approved_by, approved_at, created_by
      ) VALUES (
        ${orgId}::uuid, ${data.title}, ${data.condition}, ${data.evidenceLevel}, ${data.recommendationGrade},
        ${JSON.stringify(data.practicalTakeaways)}::jsonb,
        ${JSON.stringify(data.contraindications)}::jsonb,
        ${JSON.stringify(data.dosageParameters)}::jsonb,
        ${JSON.stringify(data.sourceArticles)}::jsonb,
        ${data.linkedExerciseIds}, ${data.linkedTestNames},
        ${userId}, now(), ${userId}
      )
      RETURNING *
    `);

    const result = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;
    return c.json({ data: result }, 201);
  } catch (err: any) {
    console.error("[journal-club] POST /guidelines error:", err);
    return c.json({ error: err.message || "Erro ao registrar diretriz" }, 500);
  }
});

// GET /api/journal-club/metrics
app.get("/metrics", async (c) => {
  try {
    const user = c.get("user");
    const orgId = user?.organizationId || DEFAULT_ORG_ID;
    const db = await createDb(c.env);

    const rows = await db.execute(sql`
      SELECT 
        COUNT(DISTINCT s.id)::int as total_sessions,
        COUNT(DISTINCT s.id) FILTER (WHERE s.status = 'concluded')::int as completed_sessions,
        COUNT(DISTINCT c.id)::int as total_comments,
        COUNT(DISTINCT c.user_id)::int as active_participants,
        COUNT(DISTINCT g.id)::int as established_guidelines
      FROM journal_club_sessions s
      LEFT JOIN journal_club_comments c ON c.organization_id = s.organization_id AND c.deleted_at IS NULL
      LEFT JOIN clinical_consensus_guidelines g ON g.organization_id = s.organization_id AND g.deleted_at IS NULL
      WHERE s.organization_id = ${orgId}::uuid AND s.deleted_at IS NULL
    `);

    const metrics = (rows as any)?.rows?.[0] ?? rows?.[0] ?? null;

    return c.json({
      data: metrics ?? {
        total_sessions: 0,
        completed_sessions: 0,
        total_comments: 0,
        active_participants: 0,
        established_guidelines: 0,
      },
    });
  } catch (err: any) {
    console.error("[journal-club] GET /metrics error:", err);
    return c.json({
      data: {
        total_sessions: 0,
        completed_sessions: 0,
        total_comments: 0,
        active_participants: 0,
        established_guidelines: 0,
      },
    });
  }
});

export { app as journalClubRoutes };
