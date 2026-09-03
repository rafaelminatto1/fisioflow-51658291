/**
 * Rotas do Neon Data API.
 *
 *   POST /api/data-api/provision  (admin)
 *     - chama `provisionOrGetDataApi` + `updateCors`
 *     - devolve {endpoint, jwt, dbId, corsAllowedOrigins}
 *
 *   POST /api/data-api/execute    (qualquer papel autenticado)
 *     - chama a tool `executeReadOnlySql`
 *     - se o ator é `supervisor`, grava em `supervisor_audit_log`
 *     - 4xx se a validação FAIL-CLOSED da tool rejeitar o payload
 *
 * Credenciais: nenhum segredo aceito via body. As credenciais do Data API
 * (endpoint, JWT) vivem em env (`NEON_DATA_API_ENDPOINT`, `NEON_DATA_API_JWT`)
 * e são populadas pelo `/provision` via wrangler secret ou bindings.
 */

import { Hono } from "hono";
import { z } from "zod";
import { executeReadOnlySql, ExecuteReadOnlySqlInputError } from "../agents/tools/executeReadOnlySql";
import {
  DEFAULT_DATA_API_ORIGINS,
  provisionOrGetDataApi,
  updateCors,
} from "../lib/dataApi/client";
import { requireAuth, requireRole } from "../lib/auth";
import { createPool } from "../lib/db";
import type { Env } from "../types/env";

type Variables = { user: { uid: string; email?: string; organizationId: string; role?: string } };

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

const ProvisionSchema = z.object({
  projectId: z.string().min(1).max(200),
  branchId: z.string().min(1).max(200),
  allowedOrigins: z.array(z.string().url()).min(1).max(20).optional(),
});

const ExecuteSchema = z.object({
  sql: z.string().min(1).max(20_000),
  params: z.array(z.unknown()).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

function getNeonCredentials(env: Env): { endpoint: string; jwt: string } | null {
  const endpoint = env.NEON_DATA_API_ENDPOINT;
  const jwt = env.NEON_DATA_API_JWT;
  return endpoint && jwt ? { endpoint, jwt } : null;
}

async function persistSupervisorAudit(input: {
  env: Env;
  organizationId: string;
  actorUid: string;
  actorRole: string;
  toolName: string;
  payloadHash: string;
  arguments: Record<string, unknown>;
  rowCount: number;
  truncated: boolean;
}): Promise<void> {
  const pool = createPool(input.env);
  await pool.query(
    `INSERT INTO supervisor_audit_log (
       organization_id, actor_uid, actor_role, tool_name, payload_hash,
       arguments, row_count, truncated
     ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`,
    [
      input.organizationId,
      input.actorUid,
      input.actorRole,
      input.toolName,
      input.payloadHash,
      JSON.stringify(input.arguments),
      input.rowCount,
      input.truncated,
    ],
  );
}

app.post("/provision", requireAuth, requireRole(["admin", "owner"]), async (c) => {
  const body = ProvisionSchema.parse(await c.req.json());
  const origins = body.allowedOrigins ?? [...DEFAULT_DATA_API_ORIGINS];

  const handle = await provisionOrGetDataApi({
    projectId: body.projectId,
    branchId: body.branchId,
  });
  await updateCors({
    projectId: body.projectId,
    branchId: body.branchId,
    dbId: handle.dbId,
    allowedOrigins: origins,
  });

  // O endpoint + JWT precisam ser injetados como `wrangler secret` fora desta
  // request (Cloudflare Workers: bindings são imutáveis no escopo da request).
  // Devolvemos o jwt para que o operador configure com `wrangler secret put
  // NEON_DATA_API_JWT`. A execução subsequente via /execute lê esses secrets.

  return c.json({
    endpoint: handle.endpoint,
    jwt: handle.jwt,
    dbId: handle.dbId,
    corsAllowedOrigins: origins,
    nextStep:
      "rode `wrangler secret put NEON_DATA_API_ENDPOINT` e `wrangler secret put NEON_DATA_API_JWT` (em production e staging) com os valores acima",
  });
});

app.post("/execute", requireAuth, async (c) => {
  const user = c.get("user");
  const body = ExecuteSchema.parse(await c.req.json());

  const credentials = getNeonCredentials(c.env);
  if (!credentials) {
    return c.json(
      { error: "DATA_API_NAO_PROVISIONADA", message: "execute POST /api/data-api/provision primeiro" },
      412,
    );
  }

  try {
    const result = await executeReadOnlySql(
      { env: c.env } as any,
      {
        sql: body.sql,
        params: body.params ?? [],
        limit: body.limit ?? 50,
      },
    );

    if ((user.role ?? "").toLowerCase() === "supervisor") {
      const crypto = await import("node:crypto");
      const payloadHash = crypto
        .createHash("sha256")
        .update(JSON.stringify({ toolName: "execute_read_only_sql", arguments: body }))
        .digest("hex");
      await persistSupervisorAudit({
        env: c.env,
        organizationId: user.organizationId,
        actorUid: user.uid,
        actorRole: user.role ?? "supervisor",
        toolName: "execute_read_only_sql",
        payloadHash,
        arguments: body as Record<string, unknown>,
        rowCount: result.rowCount,
        truncated: result.truncated,
      });
    }

    return c.json(result);
  } catch (error) {
    if (error instanceof ExecuteReadOnlySqlInputError) {
      return c.json({ error: error.code, message: error.message }, 400);
    }
    throw error;
  }
});

export const dataApiRoutes = app;