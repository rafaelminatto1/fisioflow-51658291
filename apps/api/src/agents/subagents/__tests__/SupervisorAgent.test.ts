import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupervisorAgent } from '../SupervisorAgent';

const mocks = vi.hoisted(() => ({
  recordAuditAction: vi.fn(),
  generatePatientListCsv: vi.fn(),
  getKpisRepo: vi.fn(),
  getMfaSecret: vi.fn(),
  upsertMfaSecret: vi.fn(),
  updateMfaLastVerified: vi.fn(),
}));

vi.mock('../../../lib/supervisor/repo', () => ({
  recordSupervisorAuditAction: (...args: unknown[]) => mocks.recordAuditAction(...args),
  generatePatientListCsv: (...args: unknown[]) => mocks.generatePatientListCsv(...args),
  getSupervisorKpis: (...args: unknown[]) => mocks.getKpisRepo(...args),
  getSupervisorMfaSecret: (...args: unknown[]) => mocks.getMfaSecret(...args),
  upsertSupervisorMfaSecret: (...args: unknown[]) => mocks.upsertMfaSecret(...args),
  markSupervisorMfaVerified: (...args: unknown[]) => mocks.updateMfaLastVerified(...args),
}));

const fakeEnv = { ENVIRONMENT: 'test' } as any;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.recordAuditAction.mockResolvedValue(undefined);
  mocks.generatePatientListCsv.mockResolvedValue({
    csv: 'patient_id,full_name,last_visit,total_visits\np1,Maria Souza,2026-08-12,8\n',
    totalRows: 1,
  });
  mocks.getKpisRepo.mockResolvedValue({
    totalPatients: 1234,
    activeAppointments: 87,
    monthlyRevenue: 142500,
    noShowRate: 0.073,
    satisfactionScore: 4.6,
    topProtocols: [
      { name: 'Reabilitacao pos-operatoria joelho', count: 142 },
      { name: 'Cervicobraquialgia', count: 98 },
    ],
    alerts: [
      { level: 'warning', message: 'Taxa de no-show acima da meta em 1.3 pp' },
      { level: 'info', message: '3 supervisores ainda nao habilitaram MFA' },
    ],
  });
  mocks.getMfaSecret.mockResolvedValue(null);
  mocks.upsertMfaSecret.mockResolvedValue(undefined);
  mocks.updateMfaLastVerified.mockResolvedValue(undefined);
});

describe('SupervisorAgent', () => {
  it('getKpis retorna shape canonico (totalPatients, topProtocols, alerts)', async () => {
    const agent = new SupervisorAgent(fakeEnv);
    const result = await agent.getKpis({ dateRange: { from: '2026-08-01', to: '2026-08-31' } });

    expect(result.totalPatients).toBe(1234);
    expect(result.activeAppointments).toBe(87);
    expect(result.monthlyRevenue).toBe(142500);
    expect(result.noShowRate).toBeCloseTo(0.073);
    expect(result.satisfactionScore).toBe(4.6);
    expect(Array.isArray(result.topProtocols)).toBe(true);
    expect(result.topProtocols[0]).toEqual({ name: 'Reabilitacao pos-operatoria joelho', count: 142 });
    expect(Array.isArray(result.alerts)).toBe(true);
    expect(result.alerts).toHaveLength(2);
    expect(result.alerts[0].level).toBe('warning');
    expect(mocks.getKpisRepo).toHaveBeenCalledWith(
      fakeEnv,
      expect.objectContaining({ dateRange: { from: '2026-08-01', to: '2026-08-31' } }),
    );
  });

  it('exportPatientList chama o repo e devolve {csv, totalRows}', async () => {
    const agent = new SupervisorAgent(fakeEnv);
    const result = await agent.exportPatientList({
      format: 'csv',
      dateRange: { from: '2026-08-01', to: '2026-08-31' },
    });

    expect(result.csv).toContain('patient_id,full_name,last_visit,total_visits');
    expect(result.csv).toContain('Maria Souza');
    expect(result.totalRows).toBe(1);
    expect(mocks.generatePatientListCsv).toHaveBeenCalledWith(
      fakeEnv,
      expect.objectContaining({ format: 'csv' }),
    );
  });

  it('recordAuditAction persiste na tabela de auditoria via repo', async () => {
    const agent = new SupervisorAgent(fakeEnv);
    await agent.recordAuditAction({
      organizationId: 'org-1',
      supervisorId: 'sup-1',
      action: 'export_csv',
      targetResourceType: 'patient_list',
      targetResourceId: 'org-1',
      payload: { rows: 1, format: 'csv' },
    });

    expect(mocks.recordAuditAction).toHaveBeenCalledTimes(1);
    const callArgs = mocks.recordAuditAction.mock.calls[0];
    expect(callArgs[1]).toEqual(
      expect.objectContaining({
        organizationId: 'org-1',
        supervisorId: 'sup-1',
        action: 'export_csv',
        targetResourceType: 'patient_list',
        targetResourceId: 'org-1',
      }),
    );
  });

  it('verifyMfa aceita "000000" quando MFA_DEV_BYPASS=1 e rejeita em modo producao', async () => {
    vi.stubEnv('MFA_DEV_BYPASS', '1');
    const agent = new SupervisorAgent({ ...fakeEnv, MFA_DEV_BYPASS: '1' } as any);

    const okBypass = await agent.verifyMfa({ supervisorId: 'sup-1', code: '000000' });
    expect(okBypass.ok).toBe(true);

    vi.stubEnv('MFA_DEV_BYPASS', '0');
    const agentProd = new SupervisorAgent(fakeEnv);
    mocks.getMfaSecret.mockResolvedValueOnce(null);
    const result = await agentProd.verifyMfa({ supervisorId: 'sup-1', code: '000000' });
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/no.?secret|mfa.?not.?enabled/i);
    vi.unstubAllEnvs();
  });
});