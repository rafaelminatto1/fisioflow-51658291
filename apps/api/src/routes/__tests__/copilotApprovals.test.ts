import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  approve: vi.fn(),
  claim: vi.fn(),
  complete: vi.fn(),
  executeTool: vi.fn(),
  fail: vi.fn(),
  list: vi.fn(),
  reject: vi.fn(),
  verifyPayload: vi.fn(),
}));

vi.mock('../../lib/db', () => ({
  createPool: vi.fn(() => ({ query: vi.fn() })),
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

vi.mock('../../agents/tools', () => ({
  buildRegistry: () => [
    {
      name: 'schedule_session',
      parameters: {
        safeParse: (arguments_: unknown) => ({ success: true, data: arguments_ }),
      },
      execute: mocks.executeTool,
    },
  ],
}));

vi.mock('../../agents/policies/toolPolicy', () => ({
  getAvailableTools: (roles: string[]) => (roles.includes('viewer') ? [] : ['schedule_session']),
  requiresApproval: () => true,
}));

vi.mock('../../lib/copilot/approvalService', () => ({
  ApprovalIdempotencyConflictError: class ApprovalIdempotencyConflictError extends Error {},
  approveApprovalRequest: mocks.approve,
  claimApprovalExecution: mocks.claim,
  completeApprovalExecution: mocks.complete,
  createApprovalRequest: vi.fn(),
  failApprovalExecution: mocks.fail,
  listApprovalRequests: mocks.list,
  rejectApprovalRequest: mocks.reject,
  verifyApprovalPayload: mocks.verifyPayload,
}));

const admin = {
  uid: 'admin-1',
  email: 'admin@example.com',
  organizationId: 'org-1',
  role: 'admin',
};

const member = { ...admin, uid: 'member-1', role: 'member' };

const claimedApproval = {
  id: 'approval-1',
  organizationId: 'org-1',
  requestedBy: 'requester-1',
  requestedRole: 'recepcionista',
  toolName: 'schedule_session',
  arguments: { patientId: 'patient-1' },
  argumentsHash: 'hash',
  idempotencyKey: 'conversation-1:call-1',
  status: 'executing',
  expiresAt: '2030-01-01T00:15:00.000Z',
};

async function buildApp(user: typeof admin | typeof member) {
  const { Hono } = await import('hono');
  const routes = (await import('../copilotApprovals')).default;
  const app = new Hono<any>();
  app.use('*', async (c, next) => {
    c.set('user', user);
    await next();
  });
  app.route('/api/copilot/approvals', routes);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.verifyPayload.mockResolvedValue(true);
  mocks.executeTool.mockResolvedValue({ id: 'session-1' });
  mocks.complete.mockResolvedValue({ ...claimedApproval, status: 'executed' });
  mocks.fail.mockResolvedValue(undefined);
});

describe('copilot approval authorization and execution', () => {
  it('rejects listing, approval, and execution for a non-approver role', async () => {
    const app = await buildApp(member);

    const responses = await Promise.all([
      app.request('/api/copilot/approvals'),
      app.request('/api/copilot/approvals/approval-1/approve', { method: 'POST' }),
      app.request('/api/copilot/approvals/approval-1/execute', { method: 'POST' }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([403, 403, 403]);
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(mocks.executeTool).not.toHaveBeenCalled();
  });

  it('returns a conflict without execution when an approval is expired', async () => {
    mocks.claim.mockResolvedValueOnce(null);
    const app = await buildApp(admin);

    const response = await app.request('/api/copilot/approvals/approval-expired/execute', {
      method: 'POST',
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'APROVACAO_INDISPONIVEL' });
    expect(mocks.executeTool).not.toHaveBeenCalled();
  });

  it('executes a claimed approval only once when the request is resent', async () => {
    mocks.claim.mockResolvedValueOnce(claimedApproval).mockResolvedValueOnce(null);
    const app = await buildApp(admin);

    const first = await app.request('/api/copilot/approvals/approval-1/execute', {
      method: 'POST',
    });
    const second = await app.request('/api/copilot/approvals/approval-1/execute', {
      method: 'POST',
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(mocks.executeTool).toHaveBeenCalledTimes(1);
    expect(mocks.complete).toHaveBeenCalledTimes(1);
  });

  it('revalidates the requester role and fails closed before tool execution', async () => {
    mocks.claim.mockResolvedValueOnce({ ...claimedApproval, requestedRole: 'viewer' });
    const app = await buildApp(admin);

    const response = await app.request('/api/copilot/approvals/approval-1/execute', {
      method: 'POST',
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'FERRAMENTA_NAO_AUTORIZADA' });
    expect(mocks.fail).toHaveBeenCalledTimes(1);
    expect(mocks.executeTool).not.toHaveBeenCalled();
  });

  it('rejects a payload whose approved hash no longer matches', async () => {
    mocks.claim.mockResolvedValueOnce(claimedApproval);
    mocks.verifyPayload.mockResolvedValueOnce(false);
    const app = await buildApp(admin);

    const response = await app.request('/api/copilot/approvals/approval-1/execute', {
      method: 'POST',
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'PAYLOAD_DE_APROVACAO_INVALIDO' });
    expect(mocks.fail).toHaveBeenCalledTimes(1);
    expect(mocks.executeTool).not.toHaveBeenCalled();
  });
});
