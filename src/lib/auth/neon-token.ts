import { authClient, isNeonAuthEnabled } from "@/integrations/neon/auth";
import { getNeonAuthUrl } from "@/lib/config/neon";

const JWT_SEGMENTS = 3;
const SESSION_FETCH_TIMEOUT_MS = 5000;

type SessionTokenData = {
  session?: {
    token?: string;
    access_token?: string;
  };
  token?: string;
};

type TokenCapableAuthClient = {
  token?: () => Promise<{ data?: { token?: string } | null }>;
};

function looksLikeJwt(token: string): boolean {
  return token.split(".").length === JWT_SEGMENTS;
}

function decodeJwtPayload(token: string): { exp?: number } | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    let json: string;
    if (typeof Buffer !== "undefined") {
      // In Node.js (tests), use Buffer to handle base64url correctly
      json = Buffer.from(payload, "base64url").toString("utf8");
    } else {
      // In browser, manually convert base64url to base64 and add padding
      let base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
      const pad = base64.length % 4;
      if (pad) {
        base64 += "=".repeat(4 - pad);
      }
      json = atob(base64);
    }

    return JSON.parse(json) as { exp?: number };
  } catch {
    return null;
  }
}

function isExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return false;
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp <= nowSeconds;
}

/** In-memory cache — evita chamar /token a cada request */
let cachedJwt: string | null = null;
let cachedJwtExpiry = 0;

function getCachedJwt(): string | null {
  if (!cachedJwt) return null;
  const nowSeconds = Math.floor(Date.now() / 1000);
  // Buffer de 30 segundos antes do vencimento
  if (cachedJwtExpiry > 0 && nowSeconds >= cachedJwtExpiry - 30) return null;
  return cachedJwt;
}

export function setCachedJwt(token: string): void {
  cachedJwt = token;
  const payload = decodeJwtPayload(token);
  cachedJwtExpiry = payload?.exp ?? 0;
}

async function fetchJwtFromSdk(): Promise<string | null> {
  // 1. Tenta obter da sessão ativa (utiliza /get-session que não dispara 401 no console se não logado)
  try {
    const { data } = await authClient.getSession();
    const sessionData = data as SessionTokenData | null | undefined;
    const token =
      sessionData?.session?.token || sessionData?.token || sessionData?.session?.access_token;
    if (typeof token === "string" && looksLikeJwt(token) && !isExpired(token)) return token;
  } catch {
    // Fallback abaixo
  }

  // 2. Tenta o método .token() caso getSession não tenha incluído a propriedade token no objeto de sessão
  try {
    const tokenClient = authClient as TokenCapableAuthClient;
    if (typeof tokenClient.token === "function") {
      const { data } = await tokenClient.token();
      const token = data?.token;
      if (typeof token === "string" && looksLikeJwt(token) && !isExpired(token)) return token;
    }
  } catch {
    // Silently continue to next fallback
  }

  return null;
}

async function fetchJwtFromDirectSessionFetch(): Promise<string | null> {
  const neonAuthUrl = getNeonAuthUrl();
  if (!neonAuthUrl || typeof fetch !== "function") return null;

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller
    ? globalThis.setTimeout(() => controller.abort(), SESSION_FETCH_TIMEOUT_MS)
    : null;

  try {
    const response = await fetch(`${neonAuthUrl}/get-session`, {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
      signal: controller?.signal,
    });

    const jwt = response.headers.get("set-auth-jwt");
    return typeof jwt === "string" && looksLikeJwt(jwt) && !isExpired(jwt) ? jwt : null;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }
}

/**
 * Obtém JWT do Neon Auth de forma resiliente.
 *
 * Ordem:
 * 1. SDK (`getJWTToken` ou `getSession`)
 * 2. Requisição direta para `/get-session`, lendo o header `set-auth-jwt`
 *
 * O fallback direto evita ficar preso no cache interno do SDK quando a sessão
 * existe, mas o token ainda não foi materializado para as chamadas da API.
 */
async function fetchJwt(): Promise<string | null> {
  const sdkJwt = await fetchJwtFromSdk();
  if (sdkJwt && !isExpired(sdkJwt)) return sdkJwt;

  const directJwt = await fetchJwtFromDirectSessionFetch();
  if (directJwt && !isExpired(directJwt)) return directJwt;

  return null;
}

export async function getNeonAccessToken(
  options: { forceSessionReload?: boolean } = {},
): Promise<string> {
  if (!isNeonAuthEnabled()) {
    throw new Error("Neon Auth não está habilitado (VITE_NEON_AUTH_URL ausente).");
  }

  if (!options.forceSessionReload) {
    const cached = getCachedJwt();
    if (cached) return cached;
  }

  const jwt = await fetchJwt();

  if (!jwt) {
    throw new Error("Token JWT do Neon Auth indisponível. Certifique-se de estar logado.");
  }

  if (isExpired(jwt)) {
    throw new Error("Token JWT do Neon Auth expirado. Faça login novamente.");
  }

  setCachedJwt(jwt);
  return jwt;
}

/** Limpa o cache — chamar após login bem-sucedido */
export function invalidateNeonTokenCache(): void {
  cachedJwt = null;
  cachedJwtExpiry = 0;
}

// Re-export para compatibilidade
export { authClient };
