import { getRawSql } from '../db';
import type { Env } from '../../types/env';

export type ExternalPortalRecord = {
  id: string;
  organization_id: string;
  name: string;
  url: string;
  login_selectors: Record<string, string>;
  form_selectors: Record<string, string>;
  sensitive_fields: string[];
  created_at: string;
};

export type ListArgs = {
  organizationId: string;
  limit: number;
  offset: number;
};

export type CreatePayload = {
  organizationId: string;
  actorUid: string;
  name: string;
  url: string;
  loginSelectors: Record<string, string>;
  formSelectors: Record<string, string>;
  sensitiveFields: string[];
};

export type UpdatePayload = {
  name?: string;
  url?: string;
  loginSelectors?: Record<string, string>;
  formSelectors?: Record<string, string>;
  sensitiveFields?: string[];
};

export async function listExternalPortals(
  env: Env,
  args: ListArgs
): Promise<{ items: ExternalPortalRecord[]; total: number }> {
  const db = await getRawSql(env);
  const rowsResult = await db(
    `SELECT id, organization_id, name, url, login_selectors, form_selectors,
            sensitive_fields, created_at
       FROM external_portals
      WHERE organization_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3`,
    [args.organizationId, args.limit, args.offset]
  );
  const totalResult = await db(
    `SELECT COUNT(*)::int AS total FROM external_portals WHERE organization_id = $1`,
    [args.organizationId]
  );
  return {
    items: (rowsResult.rows ?? []) as ExternalPortalRecord[],
    total: Number(totalResult.rows?.[0]?.total ?? 0),
  };
}

export async function getExternalPortalById(
  env: Env,
  id: string,
  organizationId: string
): Promise<ExternalPortalRecord | null> {
  const db = await getRawSql(env);
  const result = await db(
    `SELECT id, organization_id, name, url, login_selectors, form_selectors,
            sensitive_fields, created_at
       FROM external_portals
      WHERE id = $1 AND organization_id = $2`,
    [id, organizationId]
  );
  const row = result.rows?.[0];
  return (row as ExternalPortalRecord) ?? null;
}

export async function createExternalPortal(
  env: Env,
  payload: CreatePayload
): Promise<ExternalPortalRecord> {
  const db = await getRawSql(env);
  const result = await db(
    `INSERT INTO external_portals
       (organization_id, name, url, login_selectors, form_selectors, sensitive_fields)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::text[])
     RETURNING id, organization_id, name, url, login_selectors, form_selectors,
               sensitive_fields, created_at`,
    [
      payload.organizationId,
      payload.name,
      payload.url,
      JSON.stringify(payload.loginSelectors ?? {}),
      JSON.stringify(payload.formSelectors ?? {}),
      payload.sensitiveFields ?? [],
    ]
  );
  return result.rows[0] as ExternalPortalRecord;
}

export async function updateExternalPortal(
  env: Env,
  id: string,
  organizationId: string,
  payload: UpdatePayload
): Promise<ExternalPortalRecord | null> {
  const db = await getRawSql(env);
  const sets: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  if (payload.name !== undefined) {
    sets.push(`name = $${i++}`);
    params.push(payload.name);
  }
  if (payload.url !== undefined) {
    sets.push(`url = $${i++}`);
    params.push(payload.url);
  }
  if (payload.loginSelectors !== undefined) {
    sets.push(`login_selectors = $${i++}::jsonb`);
    params.push(JSON.stringify(payload.loginSelectors));
  }
  if (payload.formSelectors !== undefined) {
    sets.push(`form_selectors = $${i++}::jsonb`);
    params.push(JSON.stringify(payload.formSelectors));
  }
  if (payload.sensitiveFields !== undefined) {
    sets.push(`sensitive_fields = $${i++}::text[]`);
    params.push(payload.sensitiveFields);
  }
  if (sets.length === 0) {
    return getExternalPortalById(env, id, organizationId);
  }
  params.push(id, organizationId);
  const result = await db(
    `UPDATE external_portals
        SET ${sets.join(', ')}
      WHERE id = $${i++} AND organization_id = $${i}
      RETURNING id, organization_id, name, url, login_selectors, form_selectors,
                sensitive_fields, created_at`,
    params
  );
  const row = result.rows?.[0];
  return (row as ExternalPortalRecord) ?? null;
}

export async function deleteExternalPortal(
  env: Env,
  id: string,
  organizationId: string
): Promise<boolean> {
  const db = await getRawSql(env);
  const result = await db(
    `DELETE FROM external_portals WHERE id = $1 AND organization_id = $2`,
    [id, organizationId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function recordHandoff(
  env: Env,
  args: {
    organizationId: string;
    portalId: string;
    runId: string | null;
    liveViewUrl: string;
  }
): Promise<{ id: string; status: string; expiresAt: string }> {
  const db = await getRawSql(env);
  const result = await db(
    `INSERT INTO external_portal_handoffs
       (organization_id, portal_id, run_id, live_view_url, status, expires_at)
     VALUES ($1, $2, $3, $4, 'awaiting_handoff', NOW() + INTERVAL '15 minutes')
     RETURNING id, status, expires_at`,
    [args.organizationId, args.portalId, args.runId, args.liveViewUrl]
  );
  const row = result.rows[0];
  return {
    id: row.id,
    status: row.status,
    expiresAt: row.expires_at,
  };
}