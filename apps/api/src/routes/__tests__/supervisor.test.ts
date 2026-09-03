import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getKpis: vi.fn(),
  exportPatientList: vi.fn(),
  recordAuditAction: vi.fn(),
  verifyMfa: vi.fn(),
  setupMfa: vi.fn(),
  getMfaSecret: vi.fn(),
}));

vi.mock('../../lib/db', () => ({
  createPool: vi.fn(() => ({ query: vi.fn() })),
  getRawSql: vi.fn(async () => vi.fn().mockResolvedValue({ rows: [] })),
}));

vi.mock('../../lib/auth', () => ({
  requireAuth: async (_c: any, next: any) => await next(),
  requireRole:
    () =>
    async (_c: any, next: any) =>
      await next(),
}));

vi.mock('../../agents/subagents/SupervisorAgent', () => ({
  SupervisorAgent: class {
    getKpis = mocks.getKpis;
    exportPatientList = mocks.exportPatientList;
    recordAuditAction = mocks.recordAuditAction;
    verifyMfa = mocks.verifyMfa;
    setupMfa = mocks.setupMfa;
    setOrgId = vi.fn();
    getState = vi.fn(() => ({ orgId: 'org-1' }));
  },
}));

vi.mock('../../lib/supervisor/repo', () => ({
  recordSupervisorAuditAction: vi.fn(),
  getSupervisorMfaSecret: mocks.getMfaSecret,
}));

vi.mock('@fisioflow/db', () => ({
  supervisorAuditLog: { id: 'id', organizationId: 'organization_id', createdAt: 'created_at' },
  supervisorMfaSecrets: { supervisorId: 'supervisor_id', organizationId: 'organization_id' },
}));

const supervisor = {
  uid: 'sup-1',
  email: 'supervisor@example.com',
  organizationId: 'org-1',
  role: 'supervisor',
};

async function buildApp(opts: { withMfaHeader?: boolean; user?: any } = {}) {
  const { Hono } = await import('hono');
  const routes = (await import('../supervisor')).default;
  const app = new Hono<any>();
  const u = opts.user ?? supervisor;
  app.use('*', async (c, next) => {
    c.set('user', u);
    if (opts.withMfaHeader) {
      c.req.raw.headers.set('x-mfa-verified', 'true');
    }
    await next();
  });
  app.route('/api/supervisor', routes);
  // Hono exige que o handler enxergue o `c.env`; sem env binding o
  // `c.env.MFA_DEV_BYPASS` estoura ao ser lido dentro da rota. Fornecemos
  // um env minimal que o teste de setup checa.
  (app as any).fetch = ((orig: any) => async (req: Request, env?: any) =>
    orig.call(app, req, env ?? { MFA_DEV_BYPASS: '0' }))((app as any).fetch);
  return app;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getKpis.mockResolvedValue({
    totalPatients: 1234,
    activeAppointments: 87,
    monthlyRevenue: 142500,
    noShowRate: 0.073,
    satisfactionScore: 4.6,
    topProtocols: [{ name: 'Protocolo A', count: 142 }],
    alerts: [],
  });
  mocks.exportPatientList.mockResolvedValue({
    csv: 'patient_id,full_name\np1,Maria\n',
    totalRows: 1,
  });
  mocks.recordAuditAction.mockResolvedValue(undefined);
  mocks.verifyMfa.mockResolvedValue({ ok: true });
  mocks.setupMfa.mockResolvedValue({
    secret: 'MFA-XYZ123',
    secretHash: 'mfa-6-deadbeef',
    otpauthUrl: 'otpauth://totp/FisioFlow:sup-1?secret=MFA-XYZ123&issuer=FisioFlow',
  });
  mocks.getMfaSecret.mockResolvedValue(null);
});

describe('supervisor route', () => {
  it('GET /kpis retorna 401 quando header X-MFA-Verified ausente', async () => {
    const app = await buildApp();
    const response = await app.request('/api/supervisor/kpis?from=2026-08-01&to=2026-08-31');
    expect(response.status).toBe(401);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/mfa/i);
    expect(mocks.getKpis).not.toHaveBeenCalled();
  });

  it('GET /kpis retorna 200 + KPIs quando MFA verificado', async () => {
    const app = await buildApp({ withMfaHeader: true });
    const response = await app.request('/api/supervisor/kpis?from=2026-08-01&to=2026-08-31');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { totalPatients: number };
    expect(body.totalPatients).toBe(1234);
    expect(mocks.getKpis).toHaveBeenCalled();
  });

  it('GET /audit-log?limit=20&offset=0 respeita paginacao e devolve itens', async () => {
    const app = await buildApp({ withMfaHeader: true });
    const response = await app.request('/api/supervisor/audit-log?limit=20&offset=0');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { items: unknown[]; total: number };
    expect(Array.isArray(body.items)).toBe(true);
  });

  it('POST /export chama exportPatientList e grava audit log com action=export_csv', async () => {
    const app = await buildApp({ withMfaHeader: true });
    const response = await app.request('/api/supervisor/export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ format: 'csv', from: '2026-08-01', to: '2026-08-31' }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { csv: string; totalRows: number; auditLogged: boolean };
    expect(body.csv).toContain('patient_id,full_name');
    expect(body.totalRows).toBe(1);
    expect(body.auditLogged).toBe(true);
    expect(mocks.exportPatientList).toHaveBeenCalled();
    expect(mocks.recordAuditAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'export_csv', supervisorId: 'sup-1' }),
    );
  });

  it('POST /mfa/setup devolve secret, secretHash e otpauthUrl', async () => {
    const app = await buildApp({ withMfaHeader: true });
    const response = await app.request('/api/supervisor/mfa/setup', { method: 'POST' });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { secret: string; otpauthUrl: string };
    expect(body.secret).toBe('MFA-XYZ123');
    expect(body.otpauthUrl).toContain('otpauth://totp/');
    expect(mocks.setupMfa).toHaveBeenCalled();
  });

  it('POST /mfa/verify aceita codigo valido e devolve {verified: true}', async () => {
    const app = await buildApp({ withMfaHeader: true });
    const response = await app.request('/api/supervisor/mfa/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: '000000' }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { verified: boolean };
    expect(body.verified).toBe(true);
    expect(mocks.verifyMfa).toHaveBeenCalledWith({ supervisorId: 'sup-1', code: '000000' });
  });
});