import { describe, expect, it } from 'vitest';
import {
  ALL_CRONS,
  CRON_DATA_API_RECONCILE,
  CRON_HEALTH_MONITOR,
  CRON_PORTAL_TOKEN_ROTATION,
  isValidCron,
  matchesCron,
} from '../cronSchedule';

describe('cronSchedule', () => {
  it('exports 3 canonical crons with the documented cadence', () => {
    expect(CRON_HEALTH_MONITOR).toBe('*/5 * * * *');
    expect(CRON_DATA_API_RECONCILE).toBe('0 */6 * * *');
    expect(CRON_PORTAL_TOKEN_ROTATION).toBe('0 3 * * 0');

    expect(ALL_CRONS).toEqual([
      CRON_HEALTH_MONITOR,
      CRON_DATA_API_RECONCILE,
      CRON_PORTAL_TOKEN_ROTATION,
    ]);
  });

  it('validates the 3 canonical crons via isValidCron and rejects malformed input', () => {
    expect(isValidCron(CRON_HEALTH_MONITOR)).toBe(true);
    expect(isValidCron(CRON_DATA_API_RECONCILE)).toBe(true);
    expect(isValidCron(CRON_PORTAL_TOKEN_ROTATION)).toBe(true);

    // Formato errado
    expect(isValidCron('*/5 * * *')).toBe(false); // 4 campos
    expect(isValidCron('*/5 * * * * *')).toBe(false); // 6 campos
    expect(isValidCron('not-a-cron')).toBe(false);
    expect(isValidCron('')).toBe(false);

    // Fora do range
    expect(isValidCron('60 * * * *')).toBe(false); // minuto > 59
    expect(isValidCron('* 24 * * *')).toBe(false); // hora > 23
    expect(isValidCron('* * 32 * *')).toBe(false); // dia > 31
    expect(isValidCron('* * * 13 *')).toBe(false); // mes > 12
    expect(isValidCron('* * * * 7')).toBe(false); // dia da semana > 6

    // Nomes (SUN, MON...) NAO sao aceitos pelo Cloudflare
    expect(isValidCron('0 3 * * SUN')).toBe(false);
  });

  it('matchesCron does exact equality on the cron string', () => {
    expect(matchesCron(CRON_HEALTH_MONITOR, CRON_HEALTH_MONITOR)).toBe(true);
    expect(matchesCron(CRON_DATA_API_RECONCILE, CRON_DATA_API_RECONCILE)).toBe(true);
    expect(matchesCron(CRON_PORTAL_TOKEN_ROTATION, CRON_PORTAL_TOKEN_ROTATION)).toBe(true);
    expect(matchesCron(CRON_HEALTH_MONITOR, CRON_DATA_API_RECONCILE)).toBe(false);
    expect(matchesCron('*/10 * * * *', CRON_HEALTH_MONITOR)).toBe(false);
  });
});