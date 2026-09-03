import { beforeEach, describe, expect, it } from 'vitest';
import { PatientPortalAgent } from '../PatientPortalAgent';

describe('PatientPortalAgent', () => {
  let agent: PatientPortalAgent;

  beforeEach(() => {
    agent = new PatientPortalAgent();
  });

  it('getPortalBySlug retorna payload do paciente (fotos, agendamentos, evoluções, mídia) quando o slug existe', async () => {
    const result = await agent.getPortalBySlug({ slug: 'joao-da-silva', requestId: 'req-1' });

    expect(result).not.toBeNull();
    expect(result?.patient.id).toBe('pat-joao');
    expect(result?.patient.name).toBe('João da Silva');
    expect(result?.patient.organizationId).toBe('org-1');
    expect(result?.patient.photoUrl).toMatch(/^https:\/\//);
    expect(result?.upcomingAppointments).toHaveLength(2);
    expect(result?.recentEvolutions).toHaveLength(3);
    expect(result?.pendingForms).toHaveLength(1);
    expect(result?.media).toHaveLength(2);
    expect(result?.requestId).toBe('req-1');
  });

  it('getPortalBySlug retorna null quando o slug não existe', async () => {
    const result = await agent.getPortalBySlug({ slug: 'nao-existe', requestId: 'req-2' });

    expect(result).toBeNull();
  });

  it('requestMagicLink gera token, persiste hash (nunca o token em claro) e devolve expiresAt', async () => {
    const result = await agent.requestMagicLink({
      patientId: 'pat-joao',
      purpose: 'portal_access',
    });

    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(result.expiresAt).toBeInstanceOf(Date);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());

    const state = agent.getState();
    expect(state.lastToken).toBe(result.token);
    // O hash persistido é SHA-256 do token — diferente do token em claro.
    expect(state.lastTokenHash).not.toBe(result.token);
    expect(state.lastTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(state.lastPatientId).toBe('pat-joao');
    expect(state.lastPurpose).toBe('portal_access');
  });

  it('consumeMagicLink valida expiração, marca last_used_at e devolve sessão quando o hash bate', async () => {
    const issued = await agent.requestMagicLink({
      patientId: 'pat-joao',
      purpose: 'portal_access',
    });
    const hash = agent.getState().lastTokenHash!;

    const consumed = await agent.consumeMagicLink({ tokenHash: hash, purpose: 'portal_access' });

    expect(consumed).not.toBeNull();
    expect(consumed?.patientId).toBe('pat-joao');
    expect(consumed?.lastUsedAt).toBeInstanceOf(Date);
  });

  it('consumeMagicLink devolve null quando o hash não bate', async () => {
    await agent.requestMagicLink({ patientId: 'pat-joao', purpose: 'portal_access' });

    const consumed = await agent.consumeMagicLink({
      tokenHash: 'hash-errado',
      purpose: 'portal_access',
    });

    expect(consumed).toBeNull();
  });

  it('consumeMagicLink devolve null quando o purpose está errado', async () => {
    await agent.requestMagicLink({ patientId: 'pat-joao', purpose: 'portal_access' });
    const realHash = agent.getState().lastTokenHash!;

    const consumed = await agent.consumeMagicLink({ tokenHash: realHash, purpose: 'other' });

    expect(consumed).toBeNull();
  });

  it('uploadMediaPreSigned aceita até 25MB e contentType da whitelist', async () => {
    const result = await agent.uploadMediaPreSigned({
      patientId: 'pat-joao',
      contentType: 'image/jpeg',
      sizeBytes: 10 * 1024 * 1024,
    });

    expect(result).not.toBeNull();
    expect(result!.uploadUrl).toMatch(/^https:\/\/r2\.example\.com\//);
    expect(result!.publicUrl).toMatch(/^https:\/\/cdn\.example\.com\//);
    expect(result!.key).toContain('pat-joao');
    expect(result!.key).toMatch(/\.(jpg|jpeg)$/);
  });

  it('uploadMediaPreSigned rejeita contentType fora da whitelist', async () => {
    const result = await agent.uploadMediaPreSigned({
      patientId: 'pat-joao',
      contentType: 'application/x-msdownload',
      sizeBytes: 1024,
    });

    expect(result).toBeNull();
  });

  it('uploadMediaPreSigned rejeita arquivos acima de 25MB', async () => {
    const result = await agent.uploadMediaPreSigned({
      patientId: 'pat-joao',
      contentType: 'image/jpeg',
      sizeBytes: 26 * 1024 * 1024,
    });

    expect(result).toBeNull();
  });
});