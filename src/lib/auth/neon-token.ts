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

const TOKEN_STORAGE_KEY = "fisioflow_neon_token";
export const REFRESH_TOKEN_STORAGE_KEY = "fisioflow_refresh_token";

let cachedJwt: string | null = null;
let cachedJwtExpiry = 0;

export function getStoredRefreshToken(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    }
  } catch {}
  return null;
}

export function setStoredRefreshToken(refreshToken: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
    }
  } catch {}
}

export function getRawStoredNeonToken(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    }
  } catch {}
  return null;
}

function getCachedJwt(): string | null {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (cachedJwt) {
    if (cachedJwtExpiry > 0 && nowSeconds >= cachedJwtExpiry - 30) {
      cachedJwt = null;
      cachedJwtExpiry = 0;
    } else {
      return cachedJwt;
    }
  }

  // Tenta restaurar do localStorage se ainda válido
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (stored && (looksLikeJwt(stored) || stored.length > 20)) {
        const payload = decodeJwtPayload(stored);
        if (!payload || !payload.exp || payload.exp > nowSeconds + 30) {
          cachedJwt = stored;
          cachedJwtExpiry = payload?.exp ?? 0;
          return cachedJwt;
        }
      }
    }
  } catch {
    // Ignora erro de acesso a localStorage
  }

  return null;
}

export function setCachedJwt(token: string): void {
  cachedJwt = token;
  const payload = decodeJwtPayload(token);
  cachedJwtExpiry = payload?.exp ?? 0;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignora erro de acesso a localStorage
  }
}

async function fetchJwtFromSdk(): Promise<{ jwt: string | null; isExpiredCandidate?: boolean }> {
  let expiredFound = false;

  // 1. Tenta obter da sessão ativa
  try {
    const { data } = await authClient.getSession();
    const sessionData = data as SessionTokenData | null | undefined;
    const token =
      sessionData?.session?.token || sessionData?.token || sessionData?.session?.access_token;
    if (typeof token === "string" && looksLikeJwt(token)) {
      if (!isExpired(token)) return { jwt: token };
      expiredFound = true;
    }
  } catch {
    // Fallback abaixo
  }

  // 2. Tenta authClient.getJWTToken se disponível no SDK
  try {
    const clientWithJwt = authClient as { getJWTToken?: () => Promise<string | null> };
    if (typeof clientWithJwt.getJWTToken === "function") {
      const token = await clientWithJwt.getJWTToken();
      if (typeof token === "string" && looksLikeJwt(token)) {
        if (!isExpired(token)) return { jwt: token };
        expiredFound = true;
      }
    }
  } catch {
    // Fallback abaixo
  }

  // 3. Tenta o método .token() caso getSession não tenha incluído a propriedade token
  try {
    const tokenClient = authClient as TokenCapableAuthClient;
    if (typeof tokenClient.token === "function") {
      const { data } = await tokenClient.token();
      const token = data?.token;
      if (typeof token === "string" && looksLikeJwt(token)) {
        if (!isExpired(token)) return { jwt: token };
        expiredFound = true;
      }
    }
  } catch {
    // Silently continue to next fallback
  }

  return { jwt: null, isExpiredCandidate: expiredFound };
}

async function fetchJwtFromDirectSessionFetch(): Promise<{ jwt: string | null; isExpiredCandidate?: boolean }> {
  const neonAuthUrl = getNeonAuthUrl();
  if (!neonAuthUrl || typeof fetch !== "function") return { jwt: null };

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
    if (typeof jwt === "string" && looksLikeJwt(jwt)) {
      if (!isExpired(jwt)) return { jwt };
      return { jwt: null, isExpiredCandidate: true };
    }

    const data = (await response.json().catch(() => null)) as any;
    const bodyToken =
      data?.token || data?.session?.token || data?.session?.access_token || data?.session?.jwt;
    if (typeof bodyToken === "string" && looksLikeJwt(bodyToken)) {
      if (!isExpired(bodyToken)) return { jwt: bodyToken };
      return { jwt: null, isExpiredCandidate: true };
    }

    return { jwt: null };
  } catch {
    return { jwt: null };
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
 * 1. SDK (`getJWTToken`, `getSession`, `token`)
 * 2. Requisição direta para `/get-session`, lendo o header `set-auth-jwt` e corpo JSON
 *
 * O fallback direto evita ficar preso no cache interno do SDK quando a sessão
 * existe, mas o token ainda não foi materializado para as chamadas da API.
 */
async function fetchJwt(): Promise<{ jwt: string | null; isExpiredCandidate?: boolean }> {
  const sdkResult = await fetchJwtFromSdk();
  if (sdkResult.jwt) return sdkResult;

  const directResult = await fetchJwtFromDirectSessionFetch();
  if (directResult.jwt) return directResult;

  return {
    jwt: null,
    isExpiredCandidate: sdkResult.isExpiredCandidate || directResult.isExpiredCandidate,
  };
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

  const { jwt, isExpiredCandidate } = await fetchJwt();

  if (!jwt) {
    if (isExpiredCandidate) {
      throw new Error("Token JWT do Neon Auth expirado. Faça login novamente.");
    }
    throw new Error("Token JWT do Neon Auth indisponível. Certifique-se de estar logado.");
  }

  setCachedJwt(jwt);
  return jwt;
}

/** Limpa o cache — chamar após login ou logout */
export function invalidateNeonTokenCache(): void {
  cachedJwt = null;
  cachedJwtExpiry = 0;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      localStorage.removeItem("fisioflow_auth_session");
    }
  } catch {
    // Ignora erro de acesso a localStorage
  }
}

// Re-export para compatibilidade
export { authClient };

