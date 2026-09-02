/**
 * Cloudflare Edge Cache Helper
 *
 * Utiliza a Cache API nativa (caches.default) dos Cloudflare Workers para
 * cachear respostas no PoP mais próximo (GRU / São Paulo), com isolamento
 * estrito por organização e usuário.
 */

import type { Context } from "hono";

export interface EdgeCacheOptions {
  ttlSeconds: number;
  staleWhileRevalidateSeconds?: number;
  etag?: string;
}

/**
 * Monta uma URL canônica virtual para o caches.default, garantindo isolamento de tenant.
 */
export function buildEdgeCacheUrl(
  basePath: string,
  organizationId: string,
  userId?: string,
  extraParams?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  params.set("__org", organizationId);
  if (userId) params.set("__user", userId);
  if (extraParams) {
    for (const [key, val] of Object.entries(extraParams)) {
      if (val !== undefined) params.set(key, val);
    }
  }
  return `https://edge-cache.fisioflow.internal${basePath}?${params.toString()}`;
}

/**
 * Obtém ou calcula um payload JSON com cache de borda no Cloudflare.
 */
export async function getOrSetEdgeCache<T>(
  c: Context,
  cacheUrl: string,
  options: EdgeCacheOptions,
  fetcher: () => Promise<T>,
): Promise<Response> {
  const ifNoneMatch = c.req.header("If-None-Match");
  const cache = typeof caches !== "undefined" && (caches as any).default ? (caches as any).default : null;

  // 1. Tenta recuperar do cache de borda do Cloudflare
  if (cache) {
    try {
      const cacheKey = new Request(cacheUrl, { method: "GET" });
      const cachedResponse = await cache.match(cacheKey);
      if (cachedResponse) {
        const cachedEtag = cachedResponse.headers.get("ETag");
        if (ifNoneMatch && cachedEtag && ifNoneMatch === cachedEtag) {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: cachedEtag,
              "Cache-Control": cachedResponse.headers.get("Cache-Control") ?? "private, no-cache",
              "X-FisioFlow-Cache": "HIT-304",
            },
          });
        }
        const cloned = new Response(cachedResponse.body, cachedResponse);
        cloned.headers.set("X-FisioFlow-Cache", "HIT");
        return cloned;
      }
    } catch (error) {
      console.warn("[edgeCache] match failed", error);
    }
  }

  // 2. Executa a busca real
  const data = await fetcher();

  const responseHeaders = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": `private, max-age=${options.ttlSeconds}${
      options.staleWhileRevalidateSeconds
        ? `, stale-while-revalidate=${options.staleWhileRevalidateSeconds}`
        : ""
    }`,
    "X-FisioFlow-Cache": "MISS",
  });

  if (options.etag) {
    responseHeaders.set("ETag", options.etag);
    if (ifNoneMatch === options.etag) {
      return new Response(null, {
        status: 304,
        headers: responseHeaders,
      });
    }
  }

  const response = new Response(JSON.stringify(data), {
    status: 200,
    headers: responseHeaders,
  });

  // 3. Salva no cache de borda em background
  if (cache && c.executionCtx?.waitUntil) {
    try {
      const cacheKey = new Request(cacheUrl, { method: "GET" });
      c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));
    } catch (error) {
      console.warn("[edgeCache] put failed", error);
    }
  }

  return response;
}

/**
 * Invalida uma entrada de cache na borda.
 */
export async function invalidateEdgeCache(cacheUrl: string): Promise<boolean> {
  const cache = typeof caches !== "undefined" && (caches as any).default ? (caches as any).default : null;
  if (!cache) return false;
  try {
    const cacheKey = new Request(cacheUrl, { method: "GET" });
    return await cache.delete(cacheKey);
  } catch (error) {
    console.warn("[edgeCache] delete failed", error);
    return false;
  }
}
