import { Hono } from 'hono';
import { z } from 'zod';
import type { AuthVariables } from '../lib/auth';
import { requireAuth } from '../lib/auth';
import { createPool } from '../lib/db';
import type { Env } from '../types/env';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();
app.use('*', requireAuth);

const FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
const FrequencySchema = z.enum(FREQUENCIES);

const TopicInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  keywords: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  frequency: FrequencySchema.default('daily'),
  notifyEmail: z
    .string()
    .trim()
    .email()
    .max(254)
    .nullable()
    .optional(),
});

const TopicUpdateSchema = TopicInputSchema.partial();

const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

type TopicRow = {
  id: string;
  organization_id: string;
  name: string;
  keywords: string[];
  frequency: string;
  notify_email: string | null;
  last_run_at: string | null;
  created_at: string;
};

function mapTopicRow(row: TopicRow) {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    keywords: row.keywords ?? [],
    frequency: row.frequency,
    notifyEmail: row.notify_email,
    lastRunAt: row.last_run_at,
    createdAt: row.created_at,
  };
}

// GET /api/scientific-radar/topics — lista tópicos da org (RLS via app.org_id)
app.get('/', async (c) => {
  const pool = createPool(c.env, undefined, 'write');
  const res = await pool.query(
    `SELECT id, organization_id, name, keywords, frequency, notify_email, last_run_at, created_at
       FROM radar_topics
       ORDER BY created_at DESC`,
  );
  const topics = (res.rows ?? []).map(mapTopicRow);
  return c.json({ topics });
});

// POST /api/scientific-radar/topics — cria novo tópico
app.post('/', async (c) => {
  const user = c.get('user');
  const body = TopicInputSchema.parse(await c.req.json());

  const pool = createPool(c.env, undefined, 'write');
  await pool.query(
    `INSERT INTO radar_topics
       (organization_id, name, keywords, frequency, notify_email)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.organizationId, body.name, body.keywords, body.frequency, body.notifyEmail ?? null],
  );

  const created = await pool.query(
    `SELECT id, organization_id, name, keywords, frequency, notify_email, last_run_at, created_at
       FROM radar_topics
       WHERE organization_id = $1 AND name = $2
       ORDER BY created_at DESC
       LIMIT 1`,
    [user.organizationId, body.name],
  );

  const topic = mapTopicRow((created.rows ?? [])[0] as TopicRow);
  return c.json({ ok: true, topic }, 201);
});

// PUT /api/scientific-radar/topics/:id — atualiza campos parciais
app.put('/:id', async (c) => {
  const user = c.get('user');
  const { id } = UuidParamSchema.parse({ id: c.req.param('id') });
  const body = TopicUpdateSchema.parse(await c.req.json());

  const updates: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (body.name !== undefined) {
    updates.push(`name = $${i++}`);
    values.push(body.name);
  }
  if (body.keywords !== undefined) {
    updates.push(`keywords = $${i++}`);
    values.push(body.keywords);
  }
  if (body.frequency !== undefined) {
    updates.push(`frequency = $${i++}`);
    values.push(body.frequency);
  }
  if (body.notifyEmail !== undefined) {
    updates.push(`notify_email = $${i++}`);
    values.push(body.notifyEmail);
  }

  if (updates.length === 0) {
    return c.json({ error: 'Nada para atualizar' }, 400);
  }

  const pool = createPool(c.env, undefined, 'write');
  values.push(id);
  values.push(user.organizationId);
  const res = await pool.query(
    `UPDATE radar_topics
       SET ${updates.join(', ')}
       WHERE id = $${i++} AND organization_id = $${i}
       RETURNING id, organization_id, name, keywords, frequency, notify_email, last_run_at, created_at`,
    values,
  );

  const row = (res.rows ?? [])[0] as TopicRow | undefined;
  if (!row) {
    return c.json({ error: 'Tópico não encontrado' }, 404);
  }
  return c.json({ ok: true, topic: mapTopicRow(row) });
});

// DELETE /api/scientific-radar/topics/:id — remove tópico da org
app.delete('/:id', async (c) => {
  const user = c.get('user');
  const { id } = UuidParamSchema.parse({ id: c.req.param('id') });
  const pool = createPool(c.env, undefined, 'write');
  await pool.query(
    `DELETE FROM radar_topics WHERE id = $1 AND organization_id = $2`,
    [id, user.organizationId],
  );
  return c.json({ ok: true });
});

// POST /api/scientific-radar/topics/:id/run-now — dispara varredura manual
app.post('/:id/run-now', async (c) => {
  const user = c.get('user');
  const { id } = UuidParamSchema.parse({ id: c.req.param('id') });
  const pool = createPool(c.env, undefined, 'write');
  const res = await pool.query(
    `UPDATE radar_topics
       SET last_run_at = now()
       WHERE id = $1 AND organization_id = $2
       RETURNING id, organization_id, name, keywords, frequency, notify_email, last_run_at, created_at`,
    [id, user.organizationId],
  );
  const row = (res.rows ?? [])[0] as TopicRow | undefined;
  if (!row) {
    return c.json({ error: 'Tópico não encontrado' }, 404);
  }
  return c.json({ ok: true, topic: mapTopicRow(row) });
});

export default app;
export const scientificRadarRoutes = app;
export { TopicInputSchema, TopicUpdateSchema, FREQUENCIES };
export type { TopicRow };