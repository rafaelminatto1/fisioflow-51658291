/**
 * R8.4 — Offline-First Mobile: Sync API
 *
 * Dois endpoints complementares:
 *
 *   GET  /api/sync/diff?since=ISO_TIMESTAMP
 *        Retorna o delta de appointments/exercises/media desde `since`.
 *        Patient e therapist: veem apenas dados da própria org.
 *        Usado pelo patient-app ao reconectar para reconciliar estado.
 *
 *   POST /api/sync/upload-batch
 *        Recebe um batch de operações enfileiradas offline (até 50),
 *        executa sequencialmente e devolve o resultado por clientId.
 *        Usado pelo OfflineQueue.drain() no patient-app.
 *
 * Decisões de design:
 *   - RLS não nos protege aqui (chamadas server-side com createPool), então
 *     TODA query filtra explicitamente por organization_id.
 *   - `since` é obrigatório em /diff (sem "full sync" — o cliente pode usar
 *     '1970-01-01T00:00:00Z' se precisar).
 *   - /upload-batch executa cada op dentro do MESMO handler (sem
 *     transaction pool compartilhado) — falha de uma op não aborta o batch,
 *     cada resultado é independente. Limite 50 mantém o payload < 1MB.
 */

import { Hono } from "hono";
import { z } from "zod";
import type { Context } from "hono";
import type { Env } from "../types/env";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { createPool } from "../lib/db";
import { logEvent } from "../lib/logger";

/**
 * logEvent é silencioso em ambiente de teste (quando c.executionCtx
 * não existe no contexto do Hono) — evita 500 ao chamar logEvent em
 * app.fetch() direto. Em produção, logEvent roda normalmente.
 */
function safeLogEvent(
  c: Context<{ Bindings: Env; Variables: AuthVariables }>,
  data: { level: "info" | "warn" | "error" | "debug"; message: string; [k: string]: any },
): void {
  try {
    if (!(c.executionCtx as any)) return;
    logEvent(c.env, c.executionCtx, data);
  } catch {
    /* logging is best-effort */
  }
}

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// -----------------------------------------------------------------------
// Schemas Zod
// -----------------------------------------------------------------------

const diffQuerySchema = z.object({
  since: z
    .string()
    .min(1, "since é obrigatório")
    .refine((s) => !Number.isNaN(Date.parse(s)), "since deve ser ISO 8601"),
});

const uploadBatchSchema = z.object({
  operations: z
    .array(
      z.object({
        type: z.enum([
          "markAppointmentDone",
          "uploadMedia",
          "submitForm",
          "cancelAppointment",
        ]),
        payload: z.unknown(),
        clientId: z.string().min(1, "clientId é obrigatório"),
        timestamp: z.number().int().nonnegative(),
      }),
    )
    .min(1, "operations não pode ser vazio")
    .max(50, "batch excede o limite de 50 operações"),
});

// -----------------------------------------------------------------------
// GET /api/sync/diff?since=...
// -----------------------------------------------------------------------

app.get("/diff", requireAuth, async (c) => {
  const user = c.get("user");
  const userRole = String(user.role ?? "").toLowerCase();
  const allowedRoles = ["patient", "therapist", "fisioterapeuta", "paciente"];
  if (!allowedRoles.includes(userRole)) {
    return c.json(
      {
        error: "forbidden",
        message: "Perfil sem permissão para sincronizar dados offline.",
      },
      403,
    );
  }

  const parsed = diffQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      { error: "bad_request", details: parsed.error.flatten() },
      400,
    );
  }

  const since = parsed.data.since;
  const sinceDate = new Date(since);
  const organizationId = user.organizationId;
  const deviceId =
    c.req.header("X-Device-Id") ||
    c.req.header("x-device-id") ||
    "unknown";
  const serverNow = new Date().toISOString();

  const pool = createPool(c.env);

  // 1. Appointments — created/updated (updated_at > since) e deletados
  //    (deleted_at > since). Filtra por organization_id explicitamente.
  //    Para patient, restringe a patient_id = user.uid.
  //    Para therapist/fisioterapeuta, lista tudo da org (decisão MVP: o
  //    therapist que atende múltiplos pacientes quer ver todos).
  const apptParams: unknown[] = [sinceDate, organizationId];
  let apptPatientFilter = "";
  if (userRole === "patient" || userRole === "paciente") {
    apptPatientFilter = " AND patient_id = $3";
    apptParams.push(user.uid);
  }
  const apptsRes = await pool.query(
    `SELECT id, patient_id, therapist_id, date, start_time, end_time,
            duration_minutes, status, type, notes, organization_id,
            updated_at, deleted_at
     FROM appointments
     WHERE organization_id = $2
       AND (updated_at > $1 OR (deleted_at IS NOT NULL AND deleted_at > $1))
       ${apptPatientFilter}
     ORDER BY updated_at ASC
     LIMIT 500`,
    apptParams,
  );

  const created: unknown[] = [];
  const updated: unknown[] = [];
  const deletedIds: string[] = [];
  for (const row of apptsRes.rows) {
    if (row.deleted_at && new Date(row.deleted_at) > sinceDate) {
      deletedIds.push(String(row.id));
    } else if (new Date(row.updated_at).getTime() === new Date(row.date).getTime()) {
      // Heurística leve: se updated_at == date (não foi editado), é "created".
      // Não confiável 100%, mas suficiente para o MVP de diff client.
      created.push(row);
    } else {
      updated.push(row);
    }
  }

  // 2. Exercises — assignments visíveis para o user (mesma lógica de
  //    filtro: patient vê os próprios, therapist vê os da org).
  const exParams: unknown[] = [sinceDate, organizationId];
  let exPatientFilter = "";
  if (userRole === "patient" || userRole === "paciente") {
    exPatientFilter = " AND patient_id = $3";
    exParams.push(user.uid);
  }
  const exRes = await pool.query(
    `SELECT id, patient_id, exercise_id, sets, reps, frequency,
            status, organization_id, updated_at, deleted_at
     FROM exercise_assignments
     WHERE organization_id = $2
       AND (updated_at > $1 OR (deleted_at IS NOT NULL AND deleted_at > $1))
       ${exPatientFilter}
     ORDER BY updated_at ASC
     LIMIT 500`,
    exParams,
  );
  const exCreated: unknown[] = [];
  const exUpdated: unknown[] = [];
  for (const row of exRes.rows) {
    if (!row.deleted_at || new Date(row.deleted_at) <= sinceDate) {
      exCreated.push(row);
    } else {
      exUpdated.push(row);
    }
  }

  // 3. Media — o patient-app sobe fotos/vídeos de exercícios. Para o MVP
  //    retornamos apenas os metadados (a URL assinada é resolvida no
  //    client); o download do binário é lazy.
  const mediaRes = await pool.query(
    `SELECT id, patient_id, kind, mime_type, size_bytes,
            r2_key, created_at
     FROM patient_media
     WHERE organization_id = $1 AND created_at > $2
     ORDER BY created_at ASC
     LIMIT 200`,
    [organizationId, sinceDate],
  );

  // 4. Atualiza o cursor de sync para este (org, user, device).
  //    INSERT ... ON CONFLICT evita duplicar linhas a cada GET /diff.
  await pool.query(
    `INSERT INTO sync_deltas
       (organization_id, user_id, device_id, last_synced_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT DO NOTHING`,
    [organizationId, user.uid, deviceId],
  );

  // UPSERT no cursor — o índice idx_sync_deltas_org_user é sobre
  // (organization_id, user_id, last_synced_at), sem constraint unique,
  // então usamos uma subquery: apaga a linha anterior do mesmo (org,user,device)
  // e insere a nova. Mantém histórico curto (1 linha por device).
  await pool.query(
    `DELETE FROM sync_deltas
      WHERE organization_id = $1
        AND user_id = $2
        AND device_id = $3`,
    [organizationId, user.uid, deviceId],
  );
  await pool.query(
    `INSERT INTO sync_deltas
       (organization_id, user_id, device_id, last_synced_at)
     VALUES ($1, $2, $3, now())`,
    [organizationId, user.uid, deviceId],
  );

  safeLogEvent(c, {
    level: "info",
    message: "sync.diff",
    organizationId,
    userId: user.uid,
    deviceId,
    since,
    appointments: apptsRes.rows.length,
    exercises: exRes.rows.length,
    media: mediaRes.rows.length,
  });

  return c.json({
    appointments: { created, updated, deletedIds },
    exercises: { created: exCreated, updated: exUpdated },
    media: { created: mediaRes.rows, since, serverNow, deviceId },
  });
});

// -----------------------------------------------------------------------
// POST /api/sync/upload-batch
// -----------------------------------------------------------------------

type BatchResult = {
  clientId: string;
  success: boolean;
  serverId?: string;
  error?: string;
};

app.post("/upload-batch", requireAuth, async (c) => {
  const user = c.get("user");
  const raw = await c.req.json().catch(() => null);
  const parsed = uploadBatchSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json(
      { error: "bad_request", details: parsed.error.flatten() },
      400,
    );
  }

  const pool = createPool(c.env);
  const results: BatchResult[] = [];
  const organizationId = user.organizationId;

  for (const op of parsed.data.operations) {
    try {
      const serverId = await executeOperation(pool, organizationId, user, op);
      results.push({ clientId: op.clientId, success: true, serverId });
    } catch (err) {
      results.push({
        clientId: op.clientId,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const failed = results.filter((r) => !r.success).length;
  safeLogEvent(c, {
    level: "info",
    message: "sync.upload-batch",
    organizationId,
    userId: user.uid,
    total: results.length,
    failed,
  });

  return c.json({ results });
});

// -----------------------------------------------------------------------
// Executor de operação individual
// -----------------------------------------------------------------------

type OperationInput = z.infer<typeof uploadBatchSchema>["operations"][number];

async function executeOperation(
  pool: ReturnType<typeof createPool>,
  organizationId: string,
  user: AuthVariables["user"],
  op: OperationInput,
): Promise<string> {
  switch (op.type) {
    case "markAppointmentDone": {
      const p = op.payload as { appointmentId?: string };
      if (!p?.appointmentId) throw new Error("appointmentId ausente");
      const res = await pool.query(
        `UPDATE appointments
            SET status = 'atendido', updated_at = now()
          WHERE id = $1 AND organization_id = $2
          RETURNING id`,
        [p.appointmentId, organizationId],
      );
      if (!res.rows.length) throw new Error("appointment not found");
      return String(res.rows[0].id);
    }

    case "cancelAppointment": {
      const p = op.payload as { appointmentId?: string; reason?: string };
      if (!p?.appointmentId) throw new Error("appointmentId ausente");
      const res = await pool.query(
        `UPDATE appointments
            SET status = 'cancelado', notes = COALESCE(notes,'') || $3,
                updated_at = now()
          WHERE id = $1 AND organization_id = $2
          RETURNING id`,
        [p.appointmentId, organizationId, p.reason ? ` | cancel: ${p.reason}` : ""],
      );
      if (!res.rows.length) throw new Error("appointment not found");
      return String(res.rows[0].id);
    }

    case "uploadMedia": {
      const p = op.payload as {
        kind?: string;
        mimeType?: string;
        sizeBytes?: number;
        r2Key?: string;
      };
      if (!p?.r2Key) throw new Error("r2Key ausente");
      const res = await pool.query(
        `INSERT INTO patient_media
           (organization_id, patient_id, kind, mime_type, size_bytes, r2_key)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          organizationId,
          user.uid,
          p.kind ?? "photo",
          p.mimeType ?? "application/octet-stream",
          p.sizeBytes ?? 0,
          p.r2Key,
        ],
      );
      return String(res.rows[0].id);
    }

    case "submitForm": {
      const p = op.payload as { formId?: string; data?: unknown };
      if (!p?.formId) throw new Error("formId ausente");
      const res = await pool.query(
        `INSERT INTO form_submissions
           (organization_id, user_id, form_id, data, submitted_at)
         VALUES ($1, $2, $3, $4, now())
         RETURNING id`,
        [organizationId, user.uid, p.formId, JSON.stringify(p.data ?? {})],
      );
      return String(res.rows[0].id);
    }

    default: {
      // Exhaustiveness check — TS garante que caímos aqui só se o enum mudar.
      const _exhaustive: never = op.type;
      throw new Error(`unknown operation: ${String(_exhaustive)}`);
    }
  }
}

export { app as syncRoutes };
