/**
 * Rotas: Patient Search (R8.1)
 *
 * Endpoints:
 *   POST /api/patient-search/index     — indexa (gera embedding + grava)
 *                                        um composite do paciente.
 *   POST /api/patient-search/search    — busca semântica: dado um texto
 *                                        livre, retorna os N pacientes
 *                                        cujo composite mais se aproxima.
 *   POST /api/patient-search/admin/reindex
 *                                      — bulk reindex de todos os pacientes
 *                                        da org (admin-only; cursor-based).
 *
 * Auth: `requireAuth` em todos os endpoints; o `/admin/reindex` exige
 * adicionalmente `requireRole('admin')` (apenas administradores podem
 * disparar jobs pesados de reindexação).
 *
 * RLS: o agente conversa com `getRawSql(env)`, que carrega o
 * `app.org_id` da request — a policy `org_isolation_patient_embeddings`
 * filtra tudo no banco. Mesmo que a policy falhe, todo SQL aqui passa o
 * `organization_id` explicitamente (defense in depth).
 */

import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../types/env";
import type { AuthVariables } from "../lib/auth";
import { requireAuth, requireRole } from "../lib/auth";
import { PatientSearchAgent } from "../agents/subagents/PatientSearchAgent";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const patientSearchAgent = new PatientSearchAgent();

// --------- POST /index ---------

const indexSchema = z.object({
  patient_id: z.string().uuid("patient_id deve ser UUID"),
  /** Texto composite a indexar (anamnese + evoluções + notas concatenadas). */
  source_text: z.string().min(10, "source_text muito curto (mínimo 10 chars)"),
  source_kind: z
    .enum(["composite", "evolution", "anamnesis", "note"])
    .optional()
    .default("composite"),
  source_id: z.string().uuid().optional().nullable(),
});

app.post("/index", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => ({}));
  const parsed = indexSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "payload inválido" }, 400);
  }

  try {
    const vector = await patientSearchAgent.embedPatientContext(
      c.env,
      parsed.data.source_text,
    );
    const result = await patientSearchAgent.indexPatient({
      env: c.env,
      organizationId: user.organizationId,
      patientId: parsed.data.patient_id,
      vector,
      sourceText: parsed.data.source_text,
      sourceKind: parsed.data.source_kind,
      sourceId: parsed.data.source_id ?? null,
    });
    return c.json({ data: result }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ error: "Falha ao indexar paciente", details: message }, 500);
  }
});

// --------- POST /search ---------

const searchSchema = z.object({
  query: z.string().min(3, "query muito curta (mínimo 3 chars)"),
  limit: z.number().int().positive().max(50).optional(),
});

app.post("/search", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => ({}));
  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "payload inválido" }, 400);
  }

  try {
    const result = await patientSearchAgent.searchByQuery({
      env: c.env,
      organizationId: user.organizationId,
      query: parsed.data.query,
      limit: parsed.data.limit,
    });
    return c.json({ data: result }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return c.json({ error: "Falha na busca semântica", details: message }, 500);
  }
});

// --------- POST /admin/reindex ---------

const reindexSchema = z.object({
  batch_size: z.number().int().positive().max(200).optional(),
  cursor: z.string().uuid().optional().nullable(),
  force: z.boolean().optional(),
});

app.post(
  "/admin/reindex",
  requireAuth,
  requireRole("admin"),
  async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => ({}));
    const parsed = reindexSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "payload inválido" },
        400,
      );
    }

    try {
      const result = await patientSearchAgent.bulkReindex({
        env: c.env,
        organizationId: user.organizationId,
        batchSize: parsed.data.batch_size,
        cursor: parsed.data.cursor ?? null,
        force: parsed.data.force ?? false,
      });
      return c.json({ data: result }, 200);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return c.json({ error: "Falha no reindex", details: message }, 500);
    }
  },
);

export { app as patientSearchRoutes };