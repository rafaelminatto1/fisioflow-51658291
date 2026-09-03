import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REQUIRED_PRODUCTION_SECRETS,
  assertAllRequiredSecrets,
  getOptionalProductionToken,
  getProductionToken,
  redactToken,
  requireProductionToken,
} from '../production';

describe('secrets/production', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  describe('getProductionToken', () => {
    it('devolve o valor de env[name] quando o secret existe e e string nao-vazia', () => {
      const env = { TOKEN_X: 'super-secret-value', ENVIRONMENT: 'staging' };
      expect(getProductionToken('TOKEN_X', env)).toBe('super-secret-value');
    });

    it('lanca erro claro quando o secret esta ausente, vazio ou nao e string', () => {
      const absent = { ENVIRONMENT: 'staging' };
      expect(() => getProductionToken('MISSING', absent)).toThrow(
        /secret obrigatorio ausente: MISSING/,
      );

      const empty = { MISSING: '' };
      expect(() => getProductionToken('MISSING', empty)).toThrow(
        /secret obrigatorio ausente: MISSING/,
      );

      const wrongType = { WRONG: 123 as unknown };
      expect(() => getProductionToken('WRONG', wrongType)).toThrow(
        /secret obrigatorio ausente: WRONG/,
      );

      const notAString = { WEIRD: { nested: true } as unknown };
      expect(() => getProductionToken('WEIRD', notAString)).toThrow(
        /secret obrigatorio ausente: WEIRD/,
      );
    });

    it('loga via console.error antes do throw quando ENVIRONMENT=production', () => {
      const env = { ENVIRONMENT: 'production' };
      expect(() => getProductionToken('CRITICAL', env)).toThrow();
      expect(errorSpy).toHaveBeenCalled();
      const firstCall = errorSpy.mock.calls[0];
      expect(String(firstCall[0])).toMatch(/secret obrigatorio ausente/);
    });

    it('NAO loga o valor do secret (mesmo quando valido) — so mascara via redactToken', () => {
      const env = { VISIBLE_TOKEN: 'abc123def456', ENVIRONMENT: 'production' };
      const token = getProductionToken('VISIBLE_TOKEN', env);
      expect(token).toBe('abc123def456');
      // ensure spy was not called for success path
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });

  describe('requireProductionToken', () => {
    it('devolve void quando o secret esta presente', () => {
      const env = { PRESENT: 'value' };
      const result = requireProductionToken('PRESENT', env);
      expect(result).toBeUndefined();
    });

    it('lanca erro quando o secret esta ausente (mesmo comportamento de getProductionToken)', () => {
      expect(() => requireProductionToken('NOPE', {})).toThrow(/secret obrigatorio ausente: NOPE/);
    });
  });

  describe('getOptionalProductionToken + redactToken', () => {
    it('devolve null para ausente e o valor para presente', () => {
      expect(getOptionalProductionToken('OPT', undefined)).toBeNull();
      expect(getOptionalProductionToken('OPT', {})).toBeNull();
      expect(getOptionalProductionToken('OPT', { OPT: '' })).toBeNull();
      expect(getOptionalProductionToken('OPT', { OPT: '  ' })).toBeNull();
      expect(getOptionalProductionToken('OPT', { OPT: 'value' })).toBe('value');
    });

    it('redactToken devolve [REDACTED] para entradas curtas/nulas e mascara as longas', () => {
      expect(redactToken(null)).toBe('[REDACTED]');
      expect(redactToken(undefined)).toBe('[REDACTED]');
      expect(redactToken('')).toBe('[REDACTED]');
      expect(redactToken('abc')).toBe('[REDACTED]'); // <= 8 chars
      expect(redactToken('abcdefgh')).toBe('[REDACTED]'); // exatamente 8
      expect(redactToken('abcdefghijklmnop')).toBe('abcd…mnop'); // 4+4 visivel
    });
  });

  describe('assertAllRequiredSecrets', () => {
    it('nao lanca quando todos os REQUIRED_PRODUCTION_SECRETS estao presentes', () => {
      const env: Record<string, string> = { ENVIRONMENT: 'production' };
      for (const name of REQUIRED_PRODUCTION_SECRETS) {
        env[name] = 'placeholder';
      }
      expect(() => assertAllRequiredSecrets(env)).not.toThrow();
    });

    it('lista TODOS os ausentes no throw', () => {
      const env = { ENVIRONMENT: 'staging' };
      try {
        assertAllRequiredSecrets(env);
        throw new Error('should have thrown');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        for (const name of REQUIRED_PRODUCTION_SECRETS) {
          expect(msg).toContain(name);
        }
      }
    });
  });
});