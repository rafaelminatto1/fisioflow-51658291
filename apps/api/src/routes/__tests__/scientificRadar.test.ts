import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../../lib/db', () => ({
  createPool: vi.fn(() => ({ query: mocks.query, transaction: mocks.transaction })),
}));

vi.mock('../../lib/auth', () => ({
  requireAuth: async (_c: any, next: any) => await next(),
  requireRole: () => async (_c: any, next: any) => await next(),
  DEFAULT_ORG_ID: '00000000-0000-0000-0000-000000000001',
}));

const adminUser = {
  uid: 'admin-1',
  email: 'admin@example.com',
  organizationId: '00000000-0000-0000-0000-000000000001',
  role: 'admin',
};

const memberUser = {
  uid: 'member-1',
  email: 'member@example.com',
  organizationId: '00000000-0000-0000-0000-000000000001',
  role: 'member',
};

async function buildApp(user: typeof adminUser | typeof memberUser) {
  const { Hono } = await import('hono');
  const routes = (await import('../scientificRadar')).default;
  const app = new Hono<any>();
  app.use('*', async (c, next) => {
    c.set('user', user);
    await next();
  });
  app.route('/api/scientific-radar/topics', routes);
  return app;
}

async function readJson<T = unknown>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.query.mockReset();
});

describe('scientific-radar routes', () => {
  function defaultSelectRow() {
    return {
      id: '00000000-0000-4000-8000-000000000001',
      organization_id: '00000000-0000-0000-0000-000000000001',
      name: 'Dry Needling',
      keywords: ['dry needling', 'lombalgia'],
      frequency: 'daily',
      notify_email: null,
      last_run_at: null,
      created_at: '2026-09-03T10:00:00.000Z',
    };
  }

  it('GET / lista tópicos da organização com RLS (200)', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [defaultSelectRow()] });
    const app = await buildApp(memberUser);

    const response = await app.request('/api/scientific-radar/topics');

    expect(response.status).toBe(200);
    const body = (await readJson(response)) as any;
    expect(Array.isArray(body.topics)).toBe(true);
    expect(body.topics).toHaveLength(1);
    expect(body.topics[0].name).toBe('Dry Needling');
    expect(body.topics[0].keywords).toEqual(['dry needling', 'lombalgia']);
    expect(mocks.query).toHaveBeenCalled();
  });

  it('POST / cria tópico com Zod e persiste (201)', async () => {
    // INSERT → rowCount:1 ; SELECT-after-INSERT → row com name/frequency do body
    mocks.query
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [
          {
            ...defaultSelectRow(),
            name: 'Mobilização Neural',
            keywords: ['neurodynamic', 'ulnar'],
            frequency: 'weekly',
            notify_email: 'clinica@example.com',
          },
        ],
      });
    const app = await buildApp(adminUser);

    const response = await app.request('/api/scientific-radar/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mobilização Neural',
        keywords: ['neurodynamic', 'ulnar'],
        frequency: 'weekly',
        notifyEmail: 'clinica@example.com',
      }),
    });

    expect(response.status).toBe(201);
    const body = (await readJson(response)) as any;
    expect(body.ok).toBe(true);
    expect(body.topic.name).toBe('Mobilização Neural');
    expect(body.topic.frequency).toBe('weekly');
  });

  it('PUT /:id atualiza tópico existente (200)', async () => {
    mocks.query.mockResolvedValueOnce({
      rows: [
        {
          ...defaultSelectRow(),
          name: 'Dry Needling Atualizado',
          keywords: ['dry needling', 'cervicalgia'],
          frequency: 'monthly',
          notify_email: 'clinic@example.com',
        },
      ],
      rowCount: 1,
    });
    const app = await buildApp(adminUser);

    const response = await app.request(
      '/api/scientific-radar/topics/00000000-0000-4000-8000-000000000001',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Dry Needling Atualizado',
          keywords: ['dry needling', 'cervicalgia'],
          frequency: 'monthly',
          notifyEmail: 'clinic@example.com',
        }),
      },
    );

    expect(response.status).toBe(200);
    const body = (await readJson(response)) as any;
    expect(body.topic.name).toBe('Dry Needling Atualizado');
    expect(body.topic.frequency).toBe('monthly');
  });

  it('DELETE /:id remove tópico da organização (200)', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [], rowCount: 1 });
    const app = await buildApp(adminUser);

    const response = await app.request(
      '/api/scientific-radar/topics/00000000-0000-4000-8000-000000000001',
      { method: 'DELETE' },
    );

    expect(response.status).toBe(200);
    const body = (await readJson(response)) as any;
    expect(body.ok).toBe(true);
  });

  it('POST /:id/run-now atualiza last_run_at e retorna status (200)', async () => {
    mocks.query.mockResolvedValueOnce({
      rows: [
        {
          ...defaultSelectRow(),
          last_run_at: '2026-09-03T11:00:00.000Z',
        },
      ],
      rowCount: 1,
    });
    const app = await buildApp(adminUser);

    const response = await app.request(
      '/api/scientific-radar/topics/00000000-0000-4000-8000-000000000001/run-now',
      { method: 'POST' },
    );

    expect(response.status).toBe(200);
    const body = (await readJson(response)) as any;
    expect(body.ok).toBe(true);
    expect(body.topic.lastRunAt).toBeTruthy();
  });
});