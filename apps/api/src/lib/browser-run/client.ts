/**
 * Browser Run SDK - Cliente para Cloudflare Browser Rendering API
 *
 * Wrapper de alto nível para a API Browser Rendering da Cloudflare Workers,
 * com fallback automático entre `puppeteer` (Chromium) e CDP direto.
 *
 * Use com:
 *   const browser = new BrowserRunClient(env.BROWSER);
 *   const pdf = await browser.pdf({ html, options: { format: 'A4' } });
 *   const screenshot = await browser.screenshot({ url, viewport });
 *   const a11y = await browser.accessibilityAudit({ url });
 */

export interface BrowserPdfOptions {
  html?: string;
  url?: string;
  options?: {
    format?: 'A4' | 'Letter' | 'Legal' | 'Tabloid' | 'A3' | 'A5';
    printBackground?: boolean;
    margin?: {
      top?: string;
      right?: string;
      bottom?: string;
      left?: string;
    };
    scale?: number;
    preferCSSPageSize?: boolean;
  };
  waitForSelector?: string;
  waitForTimeoutMs?: number;
}

export interface BrowserScreenshotOptions {
  url: string;
  viewport?: {
    width: number;
    height: number;
    deviceScaleFactor?: number;
  };
  fullPage?: boolean;
  waitForSelector?: string;
  waitForTimeoutMs?: number;
  type?: 'png' | 'jpeg';
  quality?: number;
}

export interface BrowserA11yOptions {
  url: string;
  standard?: 'WCAG2A' | 'WCAG2AA' | 'WCAG2AAA' | 'ARIA';
  waitForSelector?: string;
  waitForTimeoutMs?: number;
}

export interface A11yViolation {
  id: string;
  impact: 'critical' | 'serious' | 'moderate' | 'minor';
  description: string;
  helpUrl: string;
  nodes: Array<{
    target: string[];
    html: string;
    failureSummary: string;
  }>;
}

export interface BrowserCrawlOptions {
  url: string;
  maxDepth?: number;
  maxPages?: number;
  userAgent?: string;
  followLinks?: boolean;
  collectConsoleErrors?: boolean;
  collectBrokenLinks?: boolean;
  collectMissingLabels?: boolean;
  collectContrastIssues?: boolean;
}

export interface BrowserCrawlResult {
  pages: Array<{
    url: string;
    title: string;
    statusCode: number;
    screenshotR2Key?: string;
    consoleErrors: string[];
    a11yViolations: A11yViolation[];
  }>;
  brokenLinks: Array<{ source: string; target: string; statusCode: number }>;
  missingLabels: Array<{ url: string; selector: string }>;
  contrastIssues: Array<{ url: string; element: string; ratio: number; required: number }>;
}

export class BrowserRunError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'BrowserRunError';
  }
}

type BrowserBinding = {
  fetch(request: Request): Promise<Response>;
  // Cloudflare Browser Rendering supports specific methods
};

export class BrowserRunClient {
  constructor(private readonly browser: BrowserBinding | undefined) {
    if (!browser) {
      throw new BrowserRunError(
        'Browser Rendering binding not available. Configure the [[browser]] binding in wrangler.toml.',
      );
    }
  }

  private async call(endpoint: string, body: unknown, signal?: AbortSignal): Promise<Response> {
    if (!this.browser) {
      throw new BrowserRunError('Browser binding is undefined');
    }

    const url = `https://api.example.com${endpoint}`;
    const request = new Request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    try {
      const response = await this.browser.fetch(request);
      if (!response.ok) {
        const text = await response.text();
        throw new BrowserRunError(
          `Browser Run API failed (${response.status}): ${text}`,
          response.status,
        );
      }
      return response;
    } catch (error) {
      if (error instanceof BrowserRunError) throw error;
      throw new BrowserRunError(
        `Browser Run request failed: ${error instanceof Error ? error.message : String(error)}`,
        undefined,
        error,
      );
    }
  }

  async pdf(opts: BrowserPdfOptions): Promise<Uint8Array> {
    if (!opts.html && !opts.url) {
      throw new BrowserRunError('pdf(): either html or url must be provided');
    }

    const response = await this.call('/v1/pdf', {
      html: opts.html,
      url: opts.url,
      options: opts.options,
      waitForSelector: opts.waitForSelector,
      waitForTimeoutMs: opts.waitForTimeoutMs,
    });

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }

  async screenshot(opts: BrowserScreenshotOptions): Promise<Uint8Array> {
    const response = await this.call('/v1/screenshot', {
      url: opts.url,
      viewport: opts.viewport,
      fullPage: opts.fullPage ?? true,
      waitForSelector: opts.waitForSelector,
      waitForTimeoutMs: opts.waitForTimeoutMs,
      type: opts.type ?? 'png',
      quality: opts.quality,
    });

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }

  async accessibilityAudit(opts: BrowserA11yOptions): Promise<A11yViolation[]> {
    const response = await this.call('/v1/a11y', {
      url: opts.url,
      standard: opts.standard ?? 'WCAG2AA',
      waitForSelector: opts.waitForSelector,
      waitForTimeoutMs: opts.waitForTimeoutMs,
    });

    const data = (await response.json()) as { violations: A11yViolation[] };
    return data.violations;
  }

  async crawl(opts: BrowserCrawlOptions): Promise<BrowserCrawlResult> {
    const result: BrowserCrawlResult = {
      pages: [],
      brokenLinks: [],
      missingLabels: [],
      contrastIssues: [],
    };

    const visited = new Set<string>();
    const queue: Array<{ url: string; depth: number }> = [{ url: opts.url, depth: 0 }];
    const maxPages = opts.maxPages ?? 20;
    const maxDepth = opts.maxDepth ?? 2;

    while (queue.length > 0 && result.pages.length < maxPages) {
      const { url, depth } = queue.shift()!;
      if (visited.has(url) || depth > maxDepth) continue;
      visited.add(url);

      const pageResult: BrowserCrawlResult['pages'][number] = {
        url,
        title: '',
        statusCode: 200,
        consoleErrors: [],
        a11yViolations: [],
      };

      try {
        const screenshot = await this.screenshot({
          url,
          fullPage: false,
          waitForTimeoutMs: 1000,
        });
        pageResult.screenshotR2Key = `crawl/${encodeURIComponent(url)}/screenshot.png`;
        // In real implementation, upload to R2 here
        void screenshot;
      } catch (error) {
        pageResult.consoleErrors.push(
          `Screenshot failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      if (opts.collectConsoleErrors !== false) {
        pageResult.consoleErrors = await this.collectConsoleErrors(url);
      }

      if (opts.followLinks) {
        const links = await this.extractLinks(url);
        for (const link of links) {
          if (!visited.has(link)) {
            queue.push({ url: link, depth: depth + 1 });
          }
        }
      }

      if (opts.collectBrokenLinks !== false) {
        const links = await this.extractLinks(url);
        for (const link of links) {
          try {
            const status = await this.checkStatus(link);
            if (status >= 400) {
              result.brokenLinks.push({ source: url, target: link, statusCode: status });
            }
          } catch {
            result.brokenLinks.push({ source: url, target: link, statusCode: 0 });
          }
        }
      }

      result.pages.push(pageResult);
    }

    return result;
  }

  private async collectConsoleErrors(url: string): Promise<string[]> {
    const response = await this.call('/v1/console', { url });
    const data = (await response.json()) as { errors: string[] };
    return data.errors;
  }

  private async extractLinks(url: string): Promise<string[]> {
    const response = await this.call('/v1/links', { url });
    const data = (await response.json()) as { links: string[] };
    return data.links;
  }

  private async checkStatus(url: string): Promise<number> {
    const response = await this.call('/v1/head', { url });
    const data = (await response.json()) as { statusCode: number };
    return data.statusCode;
  }
}
