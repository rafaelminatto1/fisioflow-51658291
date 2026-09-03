/**
 * Helper para consultar o Cloudflare Analytics Engine via SQL API.
 *
 * Endpoint: https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}/analytics_engine/sql
 * Requer secret `CF_API_TOKEN` (configurado com permissão de leitura do engine).
 *
 * Reaproveitado por health.ts (/api/health/metrics) e adminMetrics.ts.
 */

import type { Env } from "../../types/env";

export type SqlResult = { data: Array<Record<string, unknown>>; meta?: unknown };

export class AnalyticsEngineError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "AnalyticsEngineError";
  }
}

const CF_ACCOUNT_ID = "32156f9a72a32d1ece28ab74bcd398fb";

export async function runAnalyticsSQL(env: Env, query: string): Promise<SqlResult> {
  if (!env.CF_API_TOKEN) {
    throw new AnalyticsEngineError(
      503,
      "CF_API_TOKEN nao configurado (wrangler secret put CF_API_TOKEN)",
    );
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/analytics_engine/sql`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.CF_API_TOKEN}`,
      "Content-Type": "text/plain",
    },
    body: query,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new AnalyticsEngineError(
      res.status,
      `Analytics Engine SQL ${res.status}: ${text.slice(0, 200)}`,
    );
  }

  return (await res.json()) as SqlResult;
}