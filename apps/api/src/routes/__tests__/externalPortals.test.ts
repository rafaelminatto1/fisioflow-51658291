import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  setOrgId: vi.fn(),
  setSensitiveFields: vi.fn(),
  navigateToPortal: vi.fn(),
  fillNonSensitive: vi.fn(),
  list: vi.fn(),
  findById: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  recordHandoff: vi.fn(),
}));

vi.mock('../../lib/db', () => ({
  createPool: vi.fn(() => ({ query: vi.fn() })),
  getRawSql: vi.fn(async () => ({ rows: [] })),
}));

vi.mock('../../lib/auth', () => ({
  requireAuth: async (_c: any, next: any) => await next(),
  requireRole: () => async (_c: any, next: any) => await next(),
}));

vi.mock('../../agents/subagents/ExternalPortalAgent', () => ({
  ExternalPortalAgent: class {
    setOrgId = mocks.setOrgId;
    setSensitiveFields = mocks.setSensitiveFields;
    navigateToPortal = mocks.navigateToPortal;
    fillNonSensitive = mocks.fillNonSensitive;
  },
}));

vi.mock('@fisioflow/db', () => ({
  externalPortals: { id: 'id', organizationId: 'organization_id', createdAt: 'created_at' },
  externalPortalHandoffs: {
    id: 'id',
    organizationId: 'organization_id',
    portalId: 'portal_id',
    status: 'status',
    createdAt: 'created_at',
    expiresAt: 'expires_at',
  },
}));

vi.mock('../../lib/externalPortals/repo', () => ({
  listExternalPortals: mocks.list,
  getExternalPortalById: mocks.findById,
  createExternalPortal: mocks.insert,
  updateExternalPortal: mocks.update,
  deleteExternalPortal: mocks.remove,
  recordHandoff: mocks.recordHandoff,
}));

const admin = {
  uid: 'user-1',
  email: 'admin@example.com',
  organizationId: 'org-1',
  role: 'admin',
};

async function buildApp() {
  const { Hono } = await import('hono');
  const routes = (await import('../externalPortals')).default;
  const app = new Hono<any>();
  app.use('*', async (c, next) => {
    c.set('user', admin);
    await next();
  });
  app.route('/api/external-portals', routes);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockResolvedValue({ items: [], total: 0 });
  mocks.findById.mockResolvedValue(null);
  mocks.insert.mockResolvedValue({ id: 'p1', name: 'Prefeitura SP' });
  mocks.update.mockResolvedValue({ id: 'p1', name: 'Prefeitura SP' });
  mocks.remove.mockResolvedValue(true);
  mocks.recordHandoff.mockResolvedValue({
    id: 'handoff-1',
    status: 'awaiting_handoff',
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  });
  mocks.setOrgId.mockResolvedValue({ ok: true, orgId: 'org-1' });
  mocks.navigateToPortal.mockResolvedValue({
    liveViewUrl: '/external-portals/portal-1/live',
    paused: true,
    purpose: 'preencher_atestado',
    portalId: 'portal-1',
  });
  mocks.fillNonSensitive.mockResolvedValue({ ok: true, filledFields: ['nome'] });
});

describe('externalPortals route', () => {
  it('GET / lista paginada', async () => {
    mocks.list.mockResolvedValueOnce({
      items: [{ id: 'p1', name: 'Prefeitura SP' }],
      total: 1,
    });
    const app = await buildApp();
    const response = await app.request('/api/external-portals?limit=10&offset=0');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { items: unknown[]; total: number };
    expect(body.items).toHaveLength(1);
    expect(body.total).toBe(1);
    expect(mocks.list).toHaveBeenCalled();
    const listCall = mocks.list.mock.calls[0];
    expect(listCall[1]).toEqual(
      expect.objectContaining({ organizationId: 'org-1', limit: 10, offset: 0 })
    );
  });

  it('POST / cria portal', async () => {
    const app = await buildApp();
    const response = await app.request('/api/external-portals', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Prefeitura SP',
        url: 'https://example.gov',
        loginSelectors: { user: '#user' },
        formSelectors: { field: '#field' },
        sensitiveFields: ['cpf'],
      }),
    });
    expect(response.status).toBe(201);
    expect(mocks.insert).toHaveBeenCalled();
    const insertCall = mocks.insert.mock.calls[0];
    expect(insertCall[1]).toEqual(
      expect.objectContaining({
        organizationId: 'org-1',
        actorUid: 'user-1',
        name: 'Prefeitura SP',
      })
    );
  });

  it('GET /:id retorna portal por id', async () => {
    mocks.findById.mockResolvedValueOnce({ id: 'p1', organizationId: 'org-1' });
    const app = await buildApp();
    const response = await app.request('/api/external-portals/p1');
    expect(response.status).toBe(200);
    expect(mocks.findById).toHaveBeenCalled();
    const findCall = mocks.findById.mock.calls[0];
    expect(findCall[1]).toBe('p1');
    expect(findCall[2]).toBe('org-1');
  });

  it('GET /:id retorna 404 quando não existe', async () => {
    const app = await buildApp();
    const response = await app.request('/api/external-portals/missing');
    expect(response.status).toBe(404);
  });

  it('PUT /:id atualiza portal', async () => {
    mocks.update.mockResolvedValueOnce({ id: 'p1', organizationId: 'org-1' });
    const app = await buildApp();
    const response = await app.request('/api/external-portals/p1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Prefeitura RJ' }),
    });
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalled();
    const updateCall = mocks.update.mock.calls[0];
    expect(updateCall[1]).toBe('p1');
    expect(updateCall[2]).toBe('org-1');
    expect(updateCall[3]).toEqual(
      expect.objectContaining({ name: 'Prefeitura RJ' })
    );
  });

  it('DELETE /:id remove portal', async () => {
    const app = await buildApp();
    const response = await app.request('/api/external-portals/p1', { method: 'DELETE' });
    expect(response.status).toBe(200);
    expect(mocks.remove).toHaveBeenCalled();
    const removeCall = mocks.remove.mock.calls[0];
    expect(removeCall[1]).toBe('p1');
    expect(removeCall[2]).toBe('org-1');
  });

  it('POST /:id/run executa via ExternalPortalAgent', async () => {
    mocks.findById.mockResolvedValueOnce({
      id: 'portal-1',
      organizationId: 'org-1',
      sensitive_fields: ['cpf', 'password'],
    });
    const app = await buildApp();
    const response = await app.request('/api/external-portals/portal-1/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ purpose: 'preencher_atestado' }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      handoff: { liveViewUrl: string; paused: boolean; filledFields: string[] };
    };
    expect(body.handoff.liveViewUrl).toBe('/external-portals/portal-1/live');
    expect(body.handoff.paused).toBe(true);
    expect(mocks.setOrgId).toHaveBeenCalledWith({ orgId: 'org-1' });
    expect(mocks.navigateToPortal).toHaveBeenCalledWith({
      portalId: 'portal-1',
      purpose: 'preencher_atestado',
    });
  });
});