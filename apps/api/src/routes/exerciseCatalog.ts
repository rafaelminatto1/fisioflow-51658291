/**
 * GET /api/exercise-catalog — Catálogo mestre de exercícios FisioFlow.
 *
 * Mesmo padrão de /api/procedures. Leitura-only, serve dropdowns e o parser.
 */
import { Hono } from "hono";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { withRls } from "../lib/db";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

app.get("/", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const q = (c.req.query("q") || "").trim();
  const group = c.req.query("group");
  const limit = Math.min(Number(c.req.query("limit") || 200), 500);

  const conditions: string[] = ["is_active = true"];
  const params: unknown[] = [];

  if (group) {
    params.push(group);
    conditions.push(`group_name = $${params.length}`);
  }

  if (q) {
    params.push(`%${q.toLowerCase()}%`);
    conditions.push(
      `(lower(name_pt) LIKE $${params.length} OR lower(name_en) LIKE $${params.length} OR lower(code) LIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(aliases_pt) a WHERE lower(a) LIKE $${params.length}) OR EXISTS (SELECT 1 FROM unnest(aliases_en) a WHERE lower(a) LIKE $${params.length}))`,
    );
  }

  const where = conditions.join(" AND ");
  const sql = `
    SELECT code, name_pt, name_en, group_name, muscles_primary, muscles_secondary,
           description_pt, aliases_pt, aliases_en, equipment, default_prescription,
           progression_level, is_active, version
    FROM exercise_catalog
    WHERE ${where}
    ORDER BY group_name, name_pt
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
    console.error("[exercise-catalog] list error", err);
    return c.json({ error: "Erro ao listar exercícios" }, 500);
  }
});

app.get("/groups", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(
        `SELECT group_name,
                json_agg(json_build_object('code', code, 'name_pt', name_pt, 'name_en', name_en))
                  FILTER (WHERE code IS NOT NULL) AS items
         FROM exercise_catalog
         WHERE is_active = true
         GROUP BY group_name
         ORDER BY group_name`,
        [],
      );
      return r.rows ?? r;
    });
    return c.json({ data: rows });
  } catch (err: any) {
    console.error("[exercise-catalog] groups error", err);
    return c.json({ error: "Erro ao listar grupos" }, 500);
  }
});

// Alias para o frontend (useExercises chama /categories)
app.get("/categories", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(
        `SELECT group_name AS id,
                group_name AS name,
                json_agg(json_build_object('code', code, 'name_pt', name_pt, 'name_en', name_en))
                  FILTER (WHERE code IS NOT NULL) AS items
         FROM exercise_catalog
         WHERE is_active = true
         GROUP BY group_name
         ORDER BY group_name`,
        [],
      );
      return r.rows ?? r;
    });
    return c.json({ data: rows });
  } catch (err: any) {
    console.error("[exercise-catalog] categories error", err);
    return c.json({ error: "Erro ao listar categorias" }, 500);
  }
});

app.get("/:code", requireAuth, async (c) => {
  const orgId = c.get("user").organizationId;
  const code = c.req.param("code");
  try {
    const rows = await withRls(c.env, orgId, async (sqlc) => {
      const r = await (sqlc as any).query(
        `SELECT code, name_pt, name_en, group_name, muscles_primary, muscles_secondary,
                description_pt, aliases_pt, aliases_en, equipment, default_prescription,
                progression_level, is_active, version
         FROM exercise_catalog WHERE code = $1 LIMIT 1`,
        [code],
      );
      return r.rows ?? r;
    });
    if (!rows.length) return c.json({ error: "Exercício não encontrado" }, 404);
    return c.json({ data: rows[0] });
  } catch (err: any) {
    console.error("[exercise-catalog] byCode error", err);
    return c.json({ error: "Erro ao buscar exercício" }, 500);
  }
});

export { app as exerciseCatalogRoutes };
