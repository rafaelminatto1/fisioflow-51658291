import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, type AuthVariables } from '../lib/auth';
import { createPool } from '../lib/db';
import {
  createCopilotConversation,
  listCopilotConversationMessages,
  listCopilotConversations,
} from '../lib/copilot/conversationService';
import type { Env } from '../types/env';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const CreateConversationSchema = z.object({
  title: z.string().trim().min(1).max(160),
  model: z.string().trim().min(1).max(100).nullable().optional(),
});

const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

app.use('*', requireAuth);

app.get('/', async (c) => {
  const pagination = PaginationSchema.parse(c.req.query());
  const page = await listCopilotConversations(createPool(c.env), c.get('user'), pagination);
  return c.json({
    conversations: page.items,
    hasMore: page.hasMore,
    nextOffset: page.nextOffset,
  });
});

app.post('/', async (c) => {
  const body = CreateConversationSchema.parse(await c.req.json());
  const conversation = await createCopilotConversation(createPool(c.env), {
    user: c.get('user'),
    title: body.title,
    model: body.model ?? null,
  });
  return c.json({ conversation }, 201);
});

app.get('/:id/messages', async (c) => {
  const conversationId = z.string().uuid().parse(c.req.param('id'));
  const pagination = PaginationSchema.parse(c.req.query());
  const page = await listCopilotConversationMessages(
    createPool(c.env),
    conversationId,
    c.get('user'),
    pagination
  );
  return c.json({ messages: page.items, hasMore: page.hasMore, nextOffset: page.nextOffset });
});

export default app;
