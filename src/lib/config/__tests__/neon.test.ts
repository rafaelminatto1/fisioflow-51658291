import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PRODUCTION_NEON_AUTH_URL, getNeonAuthUrl, isNeonAuthConfigured } from '../neon';

describe('Neon config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('prefers the explicit environment variable when it exists', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_NEON_AUTH_URL', 'https://custom.neonauth.aws.neon.tech/neondb/auth/');

    expect(getNeonAuthUrl()).toBe('https://custom.neonauth.aws.neon.tech/neondb/auth');
    expect(isNeonAuthConfigured()).toBe(true);
  });

  it('falls back to the same-origin proxy in production when the build env is missing', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_NEON_AUTH_URL', '');

    // No browser (jsdom aqui) o path do proxy same-origin é resolvido contra
    // window.location.origin; o path cru é o default de produção.
    expect(getNeonAuthUrl()).toBe(`${window.location.origin}${DEFAULT_PRODUCTION_NEON_AUTH_URL}`);
    expect(isNeonAuthConfigured()).toBe(true);
  });

  it.each([
    'https://<endpoint>.neonauth.<regiao>.aws.neon.tech/neondb/auth',
    'https://your-auth-endpoint.neonauth.aws.neon.tech/neondb/auth',
    'https://your-project.neonauth.region.aws.neon.tech/neondb/auth',
  ])('ignora o placeholder %s e cai no proxy same-origin em producao', (placeholder) => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_NEON_AUTH_URL', placeholder);

    expect(getNeonAuthUrl()).toBe(`${window.location.origin}${DEFAULT_PRODUCTION_NEON_AUTH_URL}`);
  });

  it('nao considera configurado quando o placeholder aparece fora de producao', () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv(
      'VITE_NEON_AUTH_URL',
      'https://<endpoint>.neonauth.<regiao>.aws.neon.tech/neondb/auth'
    );

    expect(getNeonAuthUrl()).toBeUndefined();
    expect(isNeonAuthConfigured()).toBe(false);
  });

  it('stays disabled outside production when the env is missing', () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_NEON_AUTH_URL', '');

    expect(getNeonAuthUrl()).toBeUndefined();
    expect(isNeonAuthConfigured()).toBe(false);
  });
});
