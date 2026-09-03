import { describe, expect, it, vi } from 'vitest';
import {
  classifyFinding,
  computeImageHash,
  computeVisualDiff,
  type ClassifiedFinding,
} from '../qa';

describe('browser-run/qa - classifyFinding', () => {
  it.each([
    ['console_error', 'erro', { statusCode: 500 } as Record<string, unknown>, 'critical'],
    ['console_error', 'erro', { statusCode: 404 } as Record<string, unknown>, 'major'],
    ['console_error', 'erro', { statusCode: 200 } as Record<string, unknown>, 'major'],
    ['broken_link', 'link', {} as Record<string, unknown>, 'major'],
    ['a11y_violation', 'desc', { impact: 'critical' } as Record<string, unknown>, 'critical'],
    ['a11y_violation', 'desc', { impact: 'serious' } as Record<string, unknown>, 'major'],
    ['a11y_violation', 'desc', { impact: 'moderate' } as Record<string, unknown>, 'minor'],
    ['a11y_violation', 'desc', { impact: 'minor' } as Record<string, unknown>, 'minor'],
    ['contrast_issue', 'desc', {} as Record<string, unknown>, 'minor'],
    ['missing_label', 'desc', {} as Record<string, unknown>, 'minor'],
    ['layout_diff', 'desc', { diff: 10 } as Record<string, unknown>, 'major'],
    ['unknown', 'desc', {} as Record<string, unknown>, 'minor'],
  ] as Array<[string, string, Record<string, unknown>, 'critical' | 'major' | 'minor']>)(
    'classifica %s com metadata como %s',
    (type, description, metadata, expected) => {
      expect(classifyFinding(type, description, metadata)).toBe(expected);
    },
  );
});

describe('browser-run/qa - computeImageHash', () => {
  it('retorna hash determinístico de 16 chars', () => {
    const buffer = new Uint8Array([1, 2, 3, 4, 5]);
    const hash1 = computeImageHash(buffer);
    const hash2 = computeImageHash(buffer);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(16);
  });

  it('retorna hash diferente para buffers diferentes', () => {
    const buffer1 = new Uint8Array([1, 2, 3]);
    const buffer2 = new Uint8Array([1, 2, 4]);
    expect(computeImageHash(buffer1)).not.toBe(computeImageHash(buffer2));
  });
});

describe('browser-run/qa - computeVisualDiff', () => {
  it('retorna 0 quando não há baseline', () => {
    const current = new Uint8Array([1, 2, 3]);
    expect(computeVisualDiff(null, current)).toBe(0);
  });

  it('retorna 0 quando baseline e current são idênticos', () => {
    const data = new Uint8Array([1, 2, 3, 4, 5]);
    expect(computeVisualDiff(data, new Uint8Array(data))).toBe(0);
  });

  it('calcula % de diferença entre buffers', () => {
    const baseline = new Uint8Array(100);
    const current = new Uint8Array(100);
    current[0] = 99;
    current[50] = 99;
    const diff = computeVisualDiff(baseline, current);
    expect(diff).toBe(2);
  });

  it('retorna 100 quando tamanhos diferem', () => {
    expect(computeVisualDiff(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2]))).toBe(100);
  });
});

describe('browser-run/qa - fluxos de classificação', () => {
  it('count de findings por severidade é estável', () => {
    const findings: ClassifiedFinding[] = [
      { route: '/a', findingType: 'console_error', severity: 'critical', description: '', metadata: { statusCode: 500 } },
      { route: '/b', findingType: 'broken_link', severity: 'major', description: '', metadata: {} },
      { route: '/c', findingType: 'a11y_violation', severity: 'minor', description: '', metadata: { impact: 'minor' } },
    ];
    const counts = {
      critical: findings.filter((f) => f.severity === 'critical').length,
      major: findings.filter((f) => f.severity === 'major').length,
      minor: findings.filter((f) => f.severity === 'minor').length,
    };
    expect(counts).toEqual({ critical: 1, major: 1, minor: 1 });
  });
});