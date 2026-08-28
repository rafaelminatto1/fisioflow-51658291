/**
 * GET /api/procedures — Catálogo mestre de procedures clínicas (condutas).
 *
 * Leitura-only: o catálogo é versionado e populado por migration/seed
 * (apps/api/migrations/0202_*.sql). Estes endpoints servem dropdowns do
 * formulário de sessão e o parser de notas clínicas.
 *
 * RLS: a policy de procedure_catalog/exercise_catalog é USING (true), então a
 * leitura é pública dentro da org. Usamos withRls para setar o GUC de org
 * conforme o padrão do repo.
 */
import { Hono } from "hono";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { withRls } from "../lib/db";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/** Listar procedures com busca fuzzy (PT + EN + aliases) e filtro por categoria. */
app.get("/", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const q = (c.req.query("q") || "").trim();
  const category = c.req.query("category");
  const limit = Math.min(Number(c.req.query("limit") || 200), 500);

  const conditions: string[] = ["is_active = true"];
  const params: unknown[] = [];

  if (category) {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }

  if (q) {
    params.push(`%${q.toLowerCase()}%`);
    conditions.push(
      `(lower(name_pt) LIKE $${params.length} OR lower(name_en) LIKE $${params.length} OR lower(code) LIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(aliases_pt) a WHERE lower(a) LIKE $${params.length}) OR EXISTS (SELECT 1 FROM unnest(aliases_en) a WHERE lower(a) LIKE $${params.length}))`,
    );
  }

  const where = conditions.join(" AND ");
  const sql = `
    SELECT code, name_pt, name_en, category, subcategory, description_pt,
           aliases_pt, aliases_en, equipment, default_duration_minutes, is_active, version
    FROM procedure_catalog
    WHERE ${where}
    ORDER BY category, name_pt
    LIMIT $${params.length + 1}
  `;
  params.push(limit);

  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(sql, params);
      return r.rows ?? r;
    });
    return c.json({ data: rows, meta: { total: rows.length } });
  } catch (err: any) {
    console.error("[procedures] list error", err);
    return c.json({ error: "Erro ao listar procedures" }, 500);
  }
});

/** Categorias disponíveis (para agrupar o dropdown). */
app.get("/categories", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(
        `SELECT category,
                json_agg(json_build_object('code', code, 'name_pt', name_pt, 'name_en', name_en))
                  FILTER (WHERE code IS NOT NULL) AS items
         FROM procedure_catalog
         WHERE is_active = true
         GROUP BY category
         ORDER BY category`,
        [],
      );
      return r.rows ?? r;
    });
    return c.json({ data: rows });
  } catch (err: any) {
    console.error("[procedures] categories error", err);
    return c.json({ error: "Erro ao listar categorias", detail: err?.message || String(err) }, 500);
  }
});

/** Buscar um procedure específico por código. */
app.get("/:code", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const code = c.req.param("code");
  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(
        `SELECT code, name_pt, name_en, category, subcategory, description_pt,
                aliases_pt, aliases_en, equipment, default_duration_minutes, is_active, version
         FROM procedure_catalog WHERE code = $1 LIMIT 1`,
        [code],
      );
      return r.rows ?? r;
    });
    if (!rows.length) return c.json({ error: "Procedure não encontrado" }, 404);
    return c.json({ data: rows[0] });
  } catch (err: any) {
    console.error("[procedures] byCode error", err);
    return c.json({ error: "Erro ao buscar procedure" }, 500);
  }
});

export { app as proceduresRoutes };
