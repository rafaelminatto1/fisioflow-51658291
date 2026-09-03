/**
 * withRequestContext — middleware de tracing distribuído.
 *
 * Atribui (ou reaproveita) um X-Request-Id (UUIDv4) ao request, ecoa no header
 * de resposta para o cliente correlacionar logs e suporta, registra
 * `api.request.count` + `api.request.duration_ms` no Analytics Engine.
 *
 * Diferenças em relação ao `requestIdMiddleware` em `middleware/requestId.ts`:
 *   - assinatura `withRequestContext({ c, next })` (compatível com o padrão
 *     exigido em `analyticsMiddleware`)
 *   - loga início/fim no console do Worker (uma linha por request, com ms)
 *   - emite duas métricas no Analytics Engine
 *
 * Não conflita com `requestIdMiddleware` — ambos podem coexistir. Quando
 * rodarem juntos, `requestIdMiddleware` (registrado antes) já terá
 * populado `c.get("requestId")` e o header; este middleware apenas
 * reaproveita ou sobrescreve.
 */

import type { Context, Next } from "hono";
import type { Env } from "../../types/env";
import type { CustomContext } from "../../middleware/requestId";
import { recordMetric } from "./metrics";

interface WithRequestContextArgs {
  c: CustomContext;
  next: Next;
}

function uuidv4(): string {
  // Web Crypto está disponível em Cloudflare Workers via `nodejs_compat`.
  return crypto.randomUUID();
}

export async function withRequestContext({ c, next }: WithRequestContextArgs): Promise<void> {
  // Reaproveita X-Request-Id recebido do caller (propagação entre serviços)
  const incoming = c.req.header("X-Request-Id") ?? c.req.header("X-Request-ID");
  const requestId = incoming && incoming.length > 0 ? incoming : uuidv4();

  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);

  const start = Date.now();
  const route = (() => {
    try {
      return new URL(c.req.url).pathname;
    } catch {
      return "<unknown>";
    }
  })();
  const method = c.req.method;

  console.log(`[req:${requestId}] -> ${method} ${route}`);

  try {
    await next();
  } finally {
    const durationMs = Date.now() - start;
    const env = c.env;
    // `user` é populado por requireAuth em rotas autenticadas; pode não existir.
    const user = (c as unknown as { get: (k: string) => unknown }).get("user") as
      | { organizationId?: string }
      | undefined;
    const orgId = user?.organizationId;

    recordMetric(env, {
      name: "api.request.count",
      value: 1,
      tags: { method, route, status: c.res.status },
      orgId,
    });
    recordMetric(env, {
      name: "api.request.duration_ms",
      value: durationMs,
      tags: { method, route, status: c.res.status },
      orgId,
    });

    console.log(`[req:${requestId}] <- ${method} ${route} ${c.res.status} ${durationMs}ms`);
  }
}

/**
 * Curry para uso em `app.use("*", observabilityMiddleware)`.
 */
export function observabilityMiddleware() {
  return (c: CustomContext, next: Next) => withRequestContext({ c, next });
}