/**
 * Produtividade e carga horária de estágio.
 *
 * Relatório INTERNO de gestão. Não confundir com os documentos entregues a
 * paciente ou médico: naqueles o estagiário nunca aparece, porque quem assina
 * registro clínico é o profissional inscrito no conselho. Aqui o objetivo é o
 * oposto — acompanhar quanto cada estagiário executou.
 *
 * A fonte é `sessions.intern_id` (evolução efetivamente registrada), não
 * `appointments.intern_id` (o que foi designado). Designar não é atender: contar
 * pela agenda daria crédito por atendimento que nunca gerou evolução.
 */

import { Hono } from "hono";
import type { Env } from "../../types/env";
import type { AuthVariables } from "../../lib/auth";
import { requireAuth } from "../../lib/auth";
import { getRawSql } from "../../lib/db";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * Duração assumida quando a sessão não está vinculada a um agendamento.
 *
 * A duração NÃO vem de `sessions.duration`: essa coluna está zerada nas 11.734
 * linhas de produção, nunca foi populada, e somá-la daria 0 hora para todo mundo.
 * A fonte real é `appointments.duration_minutes`, preenchida em 100% dos 15.082
 * agendamentos. Só 132 sessões não têm agendamento vinculado — essas caem aqui.
 */
const DURACAO_PADRAO_MIN = 60;

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/analytics/interns?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Sem `from`/`to`, cobre os últimos 90 dias.
 */
app.get("/interns", requireAuth, async (c) => {
  const user = c.get("user");
  const org = user.organizationId;

  const from = c.req.query("from");
  const to = c.req.query("to");
  if (from && !DATA_RE.test(from)) {
    return c.json({ error: "from deve estar no formato YYYY-MM-DD" }, 400);
  }
  if (to && !DATA_RE.test(to)) {
    return c.json({ error: "to deve estar no formato YYYY-MM-DD" }, 400);
  }

  const sql = getRawSql(c.env, "read");

  try {
    const result = await sql`
      SELECT p.id AS "internId",
             COALESCE(NULLIF(p.full_name,''), NULLIF(p.name,''), 'Sem nome') AS "internName",
             p.is_active AS "isActive",
             count(s.id)::int AS "sessions",
             count(DISTINCT s.patient_id)::int AS "patients",
             round((sum(COALESCE(a.duration_minutes, ${DURACAO_PADRAO_MIN})) / 60.0)::numeric, 1) AS "hours",
             min(s.date) AS "firstSession",
             max(s.date) AS "lastSession"
      FROM sessions s
      JOIN profiles p ON p.id = s.intern_id
      LEFT JOIN appointments a ON a.id = s.appointment_id
      WHERE s.organization_id = ${org}::uuid
        AND s.intern_id IS NOT NULL
        AND s.deleted_at IS NULL
        AND s.date >= COALESCE(${from ?? null}::date, CURRENT_DATE - 90)
        AND s.date < COALESCE(${to ?? null}::date, CURRENT_DATE) + 1
      GROUP BY p.id, p.full_name, p.name, p.is_active
      ORDER BY count(s.id) DESC, "internName" ASC
    `;

    const data = (result.rows ?? []).map((r: any) => ({
      internId: String(r.internId),
      internName: String(r.internName),
      isActive: r.isActive !== false,
      sessions: Number(r.sessions ?? 0),
      patients: Number(r.patients ?? 0),
      hours: Number(r.hours ?? 0),
      firstSession: r.firstSession ? new Date(r.firstSession).toISOString() : null,
      lastSession: r.lastSession ? new Date(r.lastSession).toISOString() : null,
    }));

    return c.json({
      data,
      totals: {
        sessions: data.reduce((acc: number, i: { sessions: number }) => acc + i.sessions, 0),
        hours:
          Math.round(data.reduce((acc: number, i: { hours: number }) => acc + i.hours, 0) * 10) / 10,
        interns: data.length,
      },
    });
  } catch (error) {
    console.error("[Analytics/Interns] error:", error);
    return c.json({ error: "Não foi possível carregar a produtividade dos estagiários" }, 500);
  }
});

export default app;
