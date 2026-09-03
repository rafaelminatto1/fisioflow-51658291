import { Hono } from 'hono';
import { z } from 'zod';
import { ExternalPortalAgent } from '../agents/subagents/ExternalPortalAgent';
import { requireAuth, type AuthVariables } from '../lib/auth';
import {
  createExternalPortal,
  deleteExternalPortal,
  getExternalPortalById,
  listExternalPortals,
  recordHandoff,
  updateExternalPortal,
} from '../lib/externalPortals/repo';
import type { Env } from '../types/env';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const CreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  url: z.string().url().max(2000),
  loginSelectors: z.record(z.string(), z.string()).default({}),
  formSelectors: z.record(z.string(), z.string()).default({}),
  sensitiveFields: z.array(z.string().min(1).max(100)).max(100).default([]),
});

const UpdateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  url: z.string().url().max(2000).optional(),
  loginSelectors: z.record(z.string(), z.string()).optional(),
  formSelectors: z.record(z.string(), z.string()).optional(),
  sensitiveFields: z.array(z.string().min(1).max(100)).max(100).optional(),
});

const RunSchema = z.object({
  purpose: z.string().trim().min(1).max(500),
  runId: z.string().trim().min(1).max(200).optional(),
  fields: z.record(z.string(), z.string()).optional(),
});

app.get('/', requireAuth, async (c) => {
  const user = c.get('user');
  const limit = Math.min(Number(c.req.query('limit') ?? '20'), 100);
  const offset = Math.max(Number(c.req.query('offset') ?? '0'), 0);
  const result = await listExternalPortals(c.env, {
    organizationId: user.organizationId,
    limit,
    offset,
  });
  return c.json(result);
});

app.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  const body = CreateSchema.parse(await c.req.json().catch(() => ({})));
  const created = await createExternalPortal(c.env, {
    organizationId: user.organizationId,
    actorUid: user.uid,
    name: body.name,
    url: body.url,
    loginSelectors: body.loginSelectors,
    formSelectors: body.formSelectors,
    sensitiveFields: body.sensitiveFields,
  });
  return c.json({ portal: created }, 201);
});

app.get('/:id', requireAuth, async (c) => {
  const user = c.get('user');
  const portal = await getExternalPortalById(c.env, c.req.param('id'), user.organizationId);
  if (!portal) return c.json({ error: 'PORTAL_NAO_ENCONTRADO' }, 404);
  return c.json({ portal });
});

app.put('/:id', requireAuth, async (c) => {
  const user = c.get('user');
  const body = UpdateSchema.parse(await c.req.json().catch(() => ({})));
  const updated = await updateExternalPortal(c.env, c.req.param('id'), user.organizationId, body);
  if (!updated) return c.json({ error: 'PORTAL_NAO_ENCONTRADO' }, 404);
  return c.json({ portal: updated });
});

app.delete('/:id', requireAuth, async (c) => {
  const user = c.get('user');
  const ok = await deleteExternalPortal(c.env, c.req.param('id'), user.organizationId);
  if (!ok) return c.json({ error: 'PORTAL_NAO_ENCONTRADO' }, 404);
  return c.json({ ok: true });
});

app.post('/:id/run', requireAuth, async (c) => {
  const user = c.get('user');
  const body = RunSchema.parse(await c.req.json().catch(() => ({})));
  const portalId = c.req.param('id');

  const portal = await getExternalPortalById(c.env, portalId, user.organizationId);
  if (!portal) return c.json({ error: 'PORTAL_NAO_ENCONTRADO' }, 404);

  const agent = new ExternalPortalAgent();
  await agent.setOrgId({ orgId: user.organizationId });
  if (Array.isArray(portal.sensitive_fields)) {
    agent.setSensitiveFields({ portalId, sensitiveFields: portal.sensitive_fields });
  }

  const navigation = await agent.navigateToPortal({ portalId, purpose: body.purpose });
  let filledFields: string[] = [];
  if (body.fields) {
    const fillResult = await agent.fillNonSensitive({ portalId, fields: body.fields });
    filledFields = fillResult.filledFields;
  }

  const handoff = await recordHandoff(c.env, {
    organizationId: user.organizationId,
    portalId,
    runId: body.runId ?? null,
    liveViewUrl: navigation.liveViewUrl,
  });

  return c.json({
    handoff: {
      id: handoff.id,
      status: handoff.status,
      expiresAt: handoff.expiresAt,
      liveViewUrl: navigation.liveViewUrl,
      paused: navigation.paused,
      filledFields,
    },
  });
});

export default app;