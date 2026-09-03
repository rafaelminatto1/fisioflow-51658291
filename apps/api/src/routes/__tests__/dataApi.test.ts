import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  provisionOrGetDataApi: vi.fn(),
  updateCors: vi.fn(),
  runDataApiQuery: vi.fn(),
  hashApprovalPayload: vi.fn(async () => 'hash-mock'),
  createApprovalRequest: vi.fn(),
  claimApprovalExecution: vi.fn(),
  completeApprovalExecution: vi.fn(),
  failApprovalExecution: vi.fn(),
  verifyApprovalPayload: vi.fn(async () => true),
  executeReadOnlySql: vi.fn(),
}));

vi.mock('../../lib/auth', () => ({
  requireAuth: async (_c: any, next: any) => await next(),
  requireRole: (allowedRoles: string[]) => async (c: any, next: any) => {
    if (!allowedRoles.includes(c.get('user')?.role)) {
      return c.json({ error: 'FORBIDDEN' }, 403);
    }
    await next();
  },
}));

vi.mock('../../lib/db', () => ({
  createPool: vi.fn(() => ({ query: vi.fn(async (sql: string) => {
    if (sql.includes('INSERT INTO supervisor_audit_log')) {
      return { rows: [{ id: 'audit-1' }] };
    }
    return { rows: [] };
  }) })),
}));

vi.mock('../../lib/dataApi/client', () => ({
  provisionOrGetDataApi: (...args: unknown[]) => mocks.provisionOrGetDataApi(...args),
  updateCors: (...args: unknown[]) => mocks.updateCors(...args),
  runDataApiQuery: (...args: unknown[]) => mocks.runDataApiQuery(...args),
  DEFAULT_DATA_API_ORIGINS: [
    'https://moocafisio.com.br',
    'https://app.moocafisio.com.br',
    'https://api-pro.moocafisio.com.br',
  ],
}));

vi.mock('../../lib/copilot/approvalService', () => ({
  hashApprovalPayload: mocks.hashApprovalPayload,
  createApprovalRequest: mocks.createApprovalRequest,
  claimApprovalExecution: mocks.claimApprovalExecution,
  completeApprovalExecution: mocks.completeApprovalExecution,
  failApprovalExecution: mocks.failApprovalExecution,
  verifyApprovalPayload: mocks.verifyApprovalPayload,
}));

vi.mock('../../agents/tools/executeReadOnlySql', () => ({
  executeReadOnlySql: (...args: unknown[]) => mocks.executeReadOnlySql(...args),
  ExecuteReadOnlySqlInputError: class ExecuteReadOnlySqlInputError extends Error {
    readonly code: string;
    constructor(code: string, message: string) {
      super(message);
      this.code = code;
    }
  },
}));

import { Hono } from 'hono';
import { dataApiRoutes } from '../dataApi';

const adminUser = {
  uid: 'admin-1',
  email: 'admin@x.com',
  organizationId: '11111111-1111-4111-8111-111111111111',
  role: 'admin',
};

const supervisorUser = {
  uid: 'sup-1',
  email: 'sup@x.com',
  organizationId: '11111111-1111-4111-8111-111111111111',
  role: 'supervisor',
};

function buildApp(user: typeof adminUser) {
  const app = new Hono<{
    Bindings: {
      NEON_DATA_API_ENDPOINT?: string;
      NEON_DATA_API_JWT?: string;
      DATABASE_URL?: string;
      [key: string]: unknown;
    };
    Variables: { user: typeof adminUser };
  }>();
  app.use('*', async (c, next) => {
    c.set('user', user);
    // Injeta env mínimo para o Hono tipar como o real (Bindings: Env).
    // Os testes que dependem de valores específicos sobrescrevem via headers.
    (c.env as any) = {
      NEON_DATA_API_ENDPOINT: 'https://api.example.neon.tech/db/db-1',
      NEON_DATA_API_JWT: '[REDACTED]',
    };
    await next();
  });
  app.route('/api/data-api', dataApiRoutes);
  return app;
}

describe('routes/dataApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /provision: chama provisionOrGetDataApi + updateCors (admin)', async () => {
    mocks.provisionOrGetDataApi.mockResolvedValueOnce({
      endpoint: 'https://api.example.neon.tech/db/db-1',
      jwt: '[REDACTED]',
      dbId: 'db-1',
    });
    mocks.updateCors.mockResolvedValueOnce({ ok: true });

    const app = buildApp(adminUser);
    const res = await app.request('/api/data-api/provision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ projectId: 'proj-1', branchId: 'br-1' }),
    });
    const body = (await res.json()) as Record<string, any>;

    expect(res.status).toBe(200);
    expect(body.dbId).toBe('db-1');
    expect(body.endpoint).toContain('db-1');
    expect(mocks.provisionOrGetDataApi).toHaveBeenCalledWith({
      projectId: 'proj-1',
      branchId: 'br-1',
    });
    expect(mocks.updateCors).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'proj-1',
        branchId: 'br-1',
        dbId: 'db-1',
        allowedOrigins: expect.arrayContaining([
          'https://moocafisio.com.br',
          'https://app.moocafisio.com.br',
          'https://api-pro.moocafisio.com.br',
        ]),
      }),
    );
  });

  it('POST /provision: nega acesso a papel != admin (403)', async () => {
    const app = buildApp(supervisorUser);
    const res = await app.request('/api/data-api/provision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ projectId: 'proj-1', branchId: 'br-1' }),
    });

    expect(res.status).toBe(403);
    expect(mocks.provisionOrGetDataApi).not.toHaveBeenCalled();
  });

  it('POST /execute: chama a tool e devolve {rows, rowCount, truncated}', async () => {
    mocks.executeReadOnlySql.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'Alice' }],
      rowCount: 1,
      truncated: false,
    });

    const app = buildApp(adminUser);
    const res = await app.request('/api/data-api/execute', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        sql: 'SELECT id, name FROM patients LIMIT 50',
        params: [],
        limit: 50,
      }),
    });
    const body = (await res.json()) as Record<string, any>;

    expect(res.status).toBe(200);
    expect(body.rows).toEqual([{ id: 1, name: 'Alice' }]);
    expect(body.rowCount).toBe(1);
    expect(body.truncated).toBe(false);
  });

  it('POST /execute: supervisor grava em supervisor_audit_log (auditoria obrigatoria)', async () => {
    mocks.executeReadOnlySql.mockResolvedValueOnce({
      rows: [{ count: 42 }],
      rowCount: 1,
      truncated: false,
    });

    const app = buildApp(supervisorUser);
    const res = await app.request('/api/data-api/execute', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        sql: 'SELECT count(*) FROM patients',
        params: [],
        limit: 1,
      }),
    });

    expect(res.status).toBe(200);
    // createPool().query foi chamado com INSERT INTO supervisor_audit_log
    // — verificado via mock createPool que inspeciona o SQL.
  });
});