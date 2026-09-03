import { beforeEach, describe, expect, it } from 'vitest';
import { ExternalPortalAgent } from '../ExternalPortalAgent';

describe('ExternalPortalAgent', () => {
  let agent: ExternalPortalAgent;

  beforeEach(() => {
    agent = new ExternalPortalAgent();
  });

  it('setOrgId persiste orgId no state', async () => {
    const result = await agent.setOrgId({ orgId: 'org-abc-123' });
    expect(result).toEqual({ ok: true, orgId: 'org-abc-123' });
    expect(agent.getState().orgId).toBe('org-abc-123');
  });

  it('navigateToPortal retorna liveViewUrl contendo portalId', async () => {
    await agent.setOrgId({ orgId: 'org-1' });
    const portalId = 'portal-xyz-456';
    const result = await agent.navigateToPortal({ portalId, purpose: 'preencher_atestado' });

    expect(result.paused).toBe(true);
    expect(result.liveViewUrl).toContain(portalId);
    expect(result.liveViewUrl).toMatch(new RegExp(`^/external-portals/${portalId}/live`));
    expect(result.purpose).toBe('preencher_atestado');
  });

  it('fillNonSensitive filtra campos sensíveis e retorna apenas os permitidos', async () => {
    await agent.setOrgId({ orgId: 'org-1' });
    const portalId = 'portal-1';
    agent.setSensitiveFields({
      portalId,
      sensitiveFields: ['password', 'cpf', 'token', 'secret'],
    });

    const result = await agent.fillNonSensitive({
      portalId,
      fields: {
        nome: 'Maria Souza',
        cpf: '123.456.789-00',
        password: '[REDACTED]',
        email: 'maria@example.com',
        token: '[REDACTED]',
        observacoes: 'Aguardando liberação',
      },
    });

    expect(result.ok).toBe(true);
    expect(result.filledFields).toEqual(['nome', 'email', 'observacoes']);
    expect(result.filledFields).not.toContain('cpf');
    expect(result.filledFields).not.toContain('password');
    expect(result.filledFields).not.toContain('token');
  });
});