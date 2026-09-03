import { describe, expect, it, vi } from 'vitest';
import { BrowserRunClient, BrowserRunError } from '../client';

function buildBrowserBinding(responses: Array<{ status: number; body: any; contentType?: string }>) {
  return {
    fetch: vi.fn(async () => {
      const r = responses.shift();
      if (!r) throw new Error('no more mock responses');
      return new Response(JSON.stringify(r.body), {
        status: r.status,
        headers: { 'content-type': r.contentType ?? 'application/json' },
      });
    }),
  };
}

describe('browser-run/client - BrowserRunClient', () => {
  it('lança erro se binding for undefined', () => {
    expect(() => new BrowserRunClient(undefined)).toThrow(BrowserRunError);
  });

  it('pdf() requer html ou url', async () => {
    const browser = buildBrowserBinding([]);
    const client = new BrowserRunClient(browser as any);
    await expect(client.pdf({} as any)).rejects.toThrow(/html or url/);
  });

  it('pdf() retorna bytes quando response ok', async () => {
    const buffer = new Uint8Array([1, 2, 3, 4]);
    const browser = {
      fetch: vi.fn(async () =>
        new Response(buffer, { status: 200, headers: { 'content-type': 'application/pdf' } }),
      ),
    };
    const client = new BrowserRunClient(browser as any);
    const out = await client.pdf({ html: '<p>hi</p>' });
    expect(out).toBeInstanceOf(Uint8Array);
    expect(out.length).toBe(4);
  });

  it('pdf() propaga erro de status não-ok', async () => {
    const browser = {
      fetch: vi.fn(async () =>
        new Response('boom', { status: 500, headers: { 'content-type': 'text/plain' } }),
      ),
    };
    const client = new BrowserRunClient(browser as any);
    await expect(client.pdf({ html: '<p>hi</p>' })).rejects.toThrow(BrowserRunError);
  });

  it('accessibilityAudit() parseia violations', async () => {
    const browser = {
      fetch: vi.fn(async () =>
        new Response(
          JSON.stringify({
            violations: [
              {
                id: 'color-contrast',
                impact: 'serious',
                description: 'bad contrast',
                helpUrl: 'https://dequeuniversity.com/rules/axe/4.7/color-contrast',
                nodes: [{ target: ['.btn'], html: '<button>x</button>', failureSummary: 'fail' }],
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    };
    const client = new BrowserRunClient(browser as any);
    const v = await client.accessibilityAudit({ url: 'https://example.com' });
    expect(v).toHaveLength(1);
    expect(v[0].id).toBe('color-contrast');
  });

  it('screenshot() aceita opções e retorna bytes', async () => {
    const buffer = new Uint8Array([10, 20, 30]);
    const browser = {
      fetch: vi.fn(async () =>
        new Response(buffer, { status: 200, headers: { 'content-type': 'image/png' } }),
      ),
    };
    const client = new BrowserRunClient(browser as any);
    const out = await client.screenshot({ url: 'https://example.com' });
    expect(out).toBeInstanceOf(Uint8Array);
    expect(Array.from(out)).toEqual([10, 20, 30]);
  });
});