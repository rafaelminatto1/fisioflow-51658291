/**
 * Neon Auth JWT Verification para Cloudflare Workers (Powered by Better Auth)
 *
 * O Worker valida JWTs do Neon Auth usando JWKS remoto.
 */
import { createLocalJWKSet, jwtVerify } from "jose";
import type { MiddlewareHandler, Context } from "hono";
import { getCookie } from "hono/cookie";
import type { Env } from "../types/env";
import { runWithOrg, getRawSql } from "./db";
import { withTimeout } from "./dbWrapper";

const jwksCache = new Map<string, { jwks: ReturnType<typeof createLocalJWKSet>; buscadoEm: number }>();
/** Chave publica trocada pelo provedor invalida o cache; ver buscarJwks. */
const JWKS_TTL_MS = 10 * 60_000;
const JWKS_REFETCH_COOLDOWN_MS = 30_000;
let ultimoRefetchJwks = 0;
const verifiedTokenCache = new Map<string, { user: AuthUser; expiresAt: number }>();
const authUserCacheByUid = new Map<string, { user: AuthUser; expiresAt: number }>();
const authUserCacheByEmail = new Map<string, { user: AuthUser; expiresAt: number }>();
const VERIFIED_TOKEN_CACHE_TTL_MS = 60_000;
const AUTH_USER_CACHE_TTL_MS = 10 * 60_000;
const AUTH_PROFILE_LOOKUP_TIMEOUT_MS = 12_000;
const AUTH_SESSION_LOOKUP_TIMEOUT_MS = 20_000;
const AUTH_GET_SESSION_TIMEOUT_MS = 5_000;
const DEFAULT_AUTH_ORIGIN = "https://moocafisio.com.br";

/** ID da Organização Padrão (Clínica Única) */
export const DEFAULT_ORG_ID = "04f4477c-7833-4f96-8571-33157940787e";

/**
 * Busca o JWKS e monta um key set local.
 *
 * createRemoteJWKSet faria isso sozinho, inclusive rebuscando quando o provedor
 * troca a chave de assinatura. Trocamos por fetch manual porque quando a URL do
 * JWKS esta errada (placeholder nao substituido, pagina de erro em HTML) o jose
 * falha com uma mensagem opaca e nao sobra rastro do que voltou — custou horas de
 * depuracao neste projeto. Aqui o status e o inicio do corpo vao para o log.
 *
 * O preco de nao usar createRemoteJWKSet e perder a rotacao automatica: um key set
 * local nunca se atualiza. Por isso o cache tem TTL e e invalidado quando uma
 * verificacao falha, com cooldown para um lote de tokens invalidos nao virar
 * enxurrada de requisicoes ao provedor.
 */
async function buscarJwks(url: string, forcar = false): Promise<ReturnType<typeof createLocalJWKSet>> {
  const agora = Date.now();
  const cached = jwksCache.get(url);
  if (!forcar && cached && agora - cached.buscadoEm < JWKS_TTL_MS) return cached.jwks;

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const txt = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(txt);
  } catch (pe) {
    console.error("[Auth] JWKS parse falhou status=", res.status, "url=", url, "body=", txt.slice(0, 300));
    throw pe;
  }
  if (!res.ok || !parsed || !Array.isArray((parsed as { keys?: unknown[] }).keys)) {
    console.error("[Auth] JWKS invalido status=", res.status, "url=", url, "body=", txt.slice(0, 300));
    throw new Error("JWKS invalido");
  }
  const jwks = createLocalJWKSet(parsed as Parameters<typeof createLocalJWKSet>[0]);
  jwksCache.set(url, { jwks, buscadoEm: agora });
  return jwks;
}

function getCachedVerifiedToken(token: string): AuthUser | null {
  const cached = verifiedTokenCache.get(token);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    verifiedTokenCache.delete(token);
    return null;
  }
  return cached.user;
}

function cacheVerifiedToken(token: string, user: AuthUser | null): AuthUser | null {
  if (!user) return null;
  verifiedTokenCache.set(token, {
    user,
    expiresAt: Date.now() + VERIFIED_TOKEN_CACHE_TTL_MS,
  });
  return user;
}

export interface AuthUser {
  uid: string; // Auth ID (Better Auth)
  profileId?: string; // Profile UUID
  email?: string;
  organizationId: string;
  role?: string;
  roles?: string[];
}

export type AuthVariables = { user: AuthUser; requestId?: string };
type TokenSource = "authorization" | "query" | "cookie";

type CandidateAuthContext = {
  uid: string;
  email?: string;
  organizationId?: string | null;
  role?: string | null;
};

function normalizeEmailKey(email?: string | null): string | null {
  if (!email) return null;
  return email.trim().toLowerCase();
}

function getCachedAuthUserByKey(
  cache: Map<string, { user: AuthUser; expiresAt: number }>,
  key?: string | null,
): AuthUser | null {
  if (!key) return null;
  const cached = cache.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return cached.user;
}

function cacheResolvedAuthUser(user: AuthUser): AuthUser {
  const expiresAt = Date.now() + AUTH_USER_CACHE_TTL_MS;
  authUserCacheByUid.set(user.uid, { user, expiresAt });
  const emailKey = normalizeEmailKey(user.email);
  if (emailKey) {
    authUserCacheByEmail.set(emailKey, { user, expiresAt });
  }
  return user;
}

function getCachedResolvedAuthUser(candidate: CandidateAuthContext): AuthUser | null {
  const byUid = getCachedAuthUserByKey(authUserCacheByUid, candidate.uid);
  if (byUid) return byUid;

  const byEmail = getCachedAuthUserByKey(authUserCacheByEmail, normalizeEmailKey(candidate.email));
  if (!byEmail) return null;

  return {
    ...byEmail,
    uid: candidate.uid || byEmail.uid,
    email: candidate.email ?? byEmail.email,
  };
}

export function primeAuthUserCache(user: AuthUser | null | undefined): void {
  if (!user?.uid || !user.organizationId || user.organizationId === DEFAULT_ORG_ID) {
    return;
  }
  cacheResolvedAuthUser(user);
}

async function resolveAuthContext(
  env: Env,
  candidate: CandidateAuthContext,
): Promise<AuthUser | null> {
  if (!candidate.uid) return null;

  const cachedUser = getCachedResolvedAuthUser(candidate);
  if (cachedUser) {
    return cacheResolvedAuthUser(cachedUser);
  }

  try {
    const sql = getRawSql(env, "write");

    // Via `auth_resolve_perfil` (SECURITY DEFINER), e não por SELECT direto em
    // `profiles`: esta consulta é quem DESCOBRE a organização, então ela roda
    // necessariamente antes de `runWithOrg` — com `app.org_id` vazia. Como o
    // Worker conecta com uma role sem BYPASSRLS, um SELECT direto seria
    // avaliado pelas policies de `profiles` e voltaria vazio, jogando todo
    // usuário no DEFAULT_ORG_ID. Ver migration 0181.
    //
    // A função já embute a busca por user_id e o fallback por e-mail, nesta
    // ordem, e informa em `casou_por` qual dos dois casou.
    const res = await withTimeout(
      sql("SELECT * FROM auth_resolve_perfil($1, $2)", [candidate.uid, candidate.email ?? null]),
      AUTH_PROFILE_LOOKUP_TIMEOUT_MS,
      "auth resolve profile",
    );

    const row = res.rows?.[0];

    // Auto-sincronização por e-mail: o perfil existe, mas foi criado com outro
    // UID. Atualiza de forma assíncrona para não atrasar a resposta.
    if (row && row.casou_por === "email" && candidate.email) {
      console.log(
        `[Auth] Perfil encontrado por e-mail (${candidate.email}). Sincronizando UID: ${row.user_id} -> ${candidate.uid}`,
      );

      sql("SELECT auth_sincroniza_user_id($1, $2)", [candidate.email, candidate.uid]).catch((err) =>
        console.error("[Auth] Erro ao auto-sincronizar user_id:", err),
      );

      row.user_id = candidate.uid;
    }

    if (row?.organization_id) {
      return cacheResolvedAuthUser({
        uid: candidate.uid, // Better Auth ID
        profileId: row.id, // Profile UUID
        email: row.email ?? candidate.email,
        organizationId: row.organization_id,
        role: row.role ?? candidate.role ?? "viewer",
        roles: Array.isArray(row.roles) ? row.roles : undefined,
      });
    }
  } catch (error) {
    console.error(
      "[Auth] Failed to resolve profile membership:",
      error instanceof Error ? error.message : String(error),
    );

    const fallbackCachedUser = getCachedResolvedAuthUser(candidate);
    if (fallbackCachedUser) {
      console.log("[Auth] Reusing cached profile membership after lookup failure");
      return cacheResolvedAuthUser(fallbackCachedUser);
    }
  }

  if (candidate.organizationId) {
    const resolvedFromCandidate = {
      uid: candidate.uid,
      profileId: undefined,
      email: candidate.email,
      organizationId: candidate.organizationId,
      role: candidate.role ?? "viewer",
    };
    return candidate.organizationId === DEFAULT_ORG_ID
      ? resolvedFromCandidate
      : cacheResolvedAuthUser(resolvedFromCandidate);
  }

  // Fallback para organização padrão quando o token é válido mas não há membership explícito.
  // Isso permite que novos usuários acessem o sistema para completar seu cadastro.
  console.log(
    "[Auth] Token verified but no organization membership was found for user:",
    candidate.uid,
    ". Falling back to DEFAULT_ORG_ID.",
  );

  return {
    uid: candidate.uid,
    profileId: undefined,
    email: candidate.email,
    organizationId: DEFAULT_ORG_ID,
    role: candidate.role ?? "viewer",
  };
}

function getSessionCandidate(sessionData: any): CandidateAuthContext | null {
  const userId = sessionData?.user?.id || sessionData?.session?.userId;
  if (!userId) return null;
  return {
    uid: userId,
    email: sessionData.user?.email,
    organizationId: sessionData.user?.organizationId || sessionData.user?.orgId || null,
    role: sessionData.user?.role || null,
  };
}

export function normalizeRole(role?: string | null): string | null {
  if (!role || typeof role !== "string") return null;
  const normalized = role.trim().toLowerCase();
  return normalized || null;
}

export function userHasRole(
  user: AuthUser | undefined | null,
  allowedRoles: string | string[],
): boolean {
  if (!user) return false;
  const normalizedRole = normalizeRole(user.role);
  const allowed = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  const normalizedAllowed = allowed.map((role) => role.trim().toLowerCase()).filter(Boolean);
  if (normalizedRole && normalizedAllowed.includes(normalizedRole)) return true;

  const extraRoles = Array.isArray(user.roles)
    ? user.roles.map((role) => normalizeRole(role)).filter((role): role is string => Boolean(role))
    : [];
  return extraRoles.some((role) => normalizedAllowed.includes(role));
}

export function requireRole(
  allowedRoles: string | string[],
): MiddlewareHandler<{ Bindings: Env; Variables: { user: AuthUser } }> {
  return async (c, next) => {
    const user = c.get("user");
    if (!user || !userHasRole(user, allowedRoles)) {
      return c.json({ error: "admin_only" }, 403);
    }
    await next();
  };
}

function looksLikeJwt(token: string): boolean {
  return token.split(".").length === 3;
}

function normalizeSessionLookupToken(token: string): string {
  return looksLikeJwt(token) ? token : token.split(".")[0] || token;
}

function getPreferredAuthOrigin(env: Env): string {
  const rawOrigins = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const preferred =
    rawOrigins.find((origin) => origin === "https://moocafisio.com.br") ||
    rawOrigins.find((origin) => origin === "https://www.moocafisio.com.br") ||
    rawOrigins.find((origin) => origin.startsWith("https://") && !origin.includes("localhost")) ||
    rawOrigins[0];

  return preferred || DEFAULT_AUTH_ORIGIN;
}

export async function resolveJwtCandidate(env: Env, token: string): Promise<AuthUser | null> {
  const jwksUrl = env.NEON_AUTH_JWKS_URL;
  const normalizedToken = token.trim().replace(/^Bearer\s+/i, "");
  if (!jwksUrl || !looksLikeJwt(normalizedToken)) return null;

  let jwks: ReturnType<typeof createLocalJWKSet>;
  try {
    jwks = await buscarJwks(jwksUrl);
  } catch (e) {
    console.error("[Auth] Falha ao obter JWKS:", e instanceof Error ? e.message : String(e));
    return null;
  }

  const verifyOptions: Parameters<typeof jwtVerify>[2] = {
    clockTolerance: "2m",
  };
  if (env.NEON_AUTH_ISSUER) {
    verifyOptions.issuer = env.NEON_AUTH_ISSUER;
  }
  if (env.NEON_AUTH_AUDIENCE) {
    verifyOptions.audience = env.NEON_AUTH_AUDIENCE;
  }

  const verificar = async (conjunto: ReturnType<typeof createLocalJWKSet>) =>
    jwtVerify(normalizedToken, conjunto, verifyOptions);

  try {
    let resultado;
    try {
      resultado = await verificar(jwks);
    } catch (primeiraFalha) {
      // Pode ser token invalido — ou a chave de assinatura ter sido trocada pelo
      // provedor. Rebusca uma vez para descobrir, com cooldown para nao martelar
      // o JWKS quando a causa e um lote de tokens ruins.
      const agora = Date.now();
      if (agora - ultimoRefetchJwks < JWKS_REFETCH_COOLDOWN_MS) throw primeiraFalha;
      ultimoRefetchJwks = agora;
      const renovado = await buscarJwks(jwksUrl, true);
      resultado = await verificar(renovado);
      console.warn("[Auth] JWKS rebuscado: a chave de assinatura mudou.");
    }
    const { payload } = resultado;
    const userId = (payload.sub as string) || (payload as any).userId || (payload as any).id;
    if (!userId) return null;

    return resolveAuthContext(env, {
      uid: userId,
      email: payload.email as string,
      organizationId: (payload as any).orgId || (payload as any).organizationId || null,
      role: (payload as any).role || null,
    });
  } catch (e) {
    console.error("[Auth] jwtVerify falhou (token pode ser opaco):", e instanceof Error ? e.message : String(e));
    return null;
  }
}

function safeGetCookie<E extends { Bindings: Env }>(c: Context<E> | any, name: string): string | undefined {
  try {
    if (typeof c?.req?.header === "function") {
      const cookieHeader = c.req.header("Cookie") || c.req.header("cookie");
      if (typeof cookieHeader === "string") {
        const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${escapedName}=([^;]+)`));
        if (match) return decodeURIComponent(match[1]);
      }
    }
    return getCookie(c, name as any);
  } catch {
    return undefined;
  }
}

/**
 * Extrai e verifica o token Neon Auth.
 * Aceita Header Authorization ou Cookies do Better Auth.
 */
export async function verifyToken<E extends { Bindings: Env }>(
  c: Context<E>,
  env: Env,
): Promise<AuthUser | null> {
  // 1. Tenta obter o token: prioriza HttpOnly cookie __Secure-at,
  //    depois Authorization header, query param, e por fim cookies do Neon Auth
  let token = safeGetCookie(c, "__Secure-at");
  let tokenSource: TokenSource | null = token ? "cookie" : null;
  let sessionCookieValue: string | undefined;

  if (!token) {
    const authHeader = c.req?.header?.("Authorization") || c.req?.header?.("authorization");
    token = typeof authHeader === "string" ? authHeader.replace(/^Bearer\s+/i, "") : undefined;
    tokenSource = token ? "authorization" : null;
  }

  if (!token) {
    try {
      token = c.req?.query?.("token");
      tokenSource = token ? "query" : null;
    } catch {
      // Ignora erro de acesso a query em mock
    }
  }

  if (!token) {
    sessionCookieValue =
      safeGetCookie(c, "__Secure-neon-auth.session_token") ||
      safeGetCookie(c, "better-auth.session-token") ||
      safeGetCookie(c, "auth_session") ||
      safeGetCookie(c, "__session");
    token = sessionCookieValue;
    tokenSource = token ? "cookie" : null;
  }

  if (!token) {
    console.log("[Auth] No token found in headers or cookies");
    return null;
  }

  const cachedUser = getCachedVerifiedToken(token);
  if (cachedUser) {
    return cachedUser;
  }

  // 2. Valida como JWT do Neon Auth
  const jwksUrl = env.NEON_AUTH_JWKS_URL;
  if (!jwksUrl) {
    console.error("[Auth] NEON_AUTH_JWKS_URL not configured");
    return null;
  }

  try {
    // Tokens opacos/sessão do Better Auth não são JWTs e precisam de um fluxo separado.
    if (!looksLikeJwt(token)) {
      console.log("[Auth] Token de sessão opaco detectado, usando fallback de validacao");
      const lookupToken = normalizeSessionLookupToken(token);

      // Fallback A: Better Auth /get-session pode materializar um JWT em `set-auth-jwt`
      // ou devolver a sessão diretamente, sem depender do lookup pesado em neon_auth.session.
      if (env.NEON_AUTH_URL) {
        const origin = getPreferredAuthOrigin(env);
        const sessionCookieHeader = sessionCookieValue
          ? `__Secure-neon-auth.session_token=${sessionCookieValue}`
          : undefined;
        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort("auth-get-session-timeout"),
          AUTH_GET_SESSION_TIMEOUT_MS,
        );
        try {
          const sessionRes = await fetch(`${env.NEON_AUTH_URL}/get-session`, {
            method: "GET",
            headers: {
              Accept: "application/json",
              ...(tokenSource === "authorization" || tokenSource === "query"
                ? { Authorization: `Bearer ${lookupToken}` }
                : {}),
              ...(sessionCookieHeader ? { Cookie: sessionCookieHeader } : {}),
              Origin: origin,
            },
            signal: controller.signal,
          });
          if (sessionRes.ok) {
            const authJwt = sessionRes.headers.get("set-auth-jwt");
            if (authJwt && looksLikeJwt(authJwt)) {
              console.log("[Auth] JWT materializado via /get-session");
              let resolved: AuthUser | null = null;
              try {
                resolved = await resolveJwtCandidate(env, authJwt);
              } catch (rjcErr) {
                console.error("[Auth] Falha ao resolver JWT do /get-session:", rjcErr instanceof Error ? rjcErr.message : String(rjcErr));
                resolved = null;
              }
              if (resolved) {
                return cacheVerifiedToken(token, resolved);
              }
            }

            const rawTextA = await sessionRes.text();
            let sessionData: any;
            try {
              sessionData = JSON.parse(rawTextA);
            } catch {
              throw new Error(`Falha ao interpretar resposta de /get-session (status ${sessionRes.status})`);
            }
            const candidate = getSessionCandidate(sessionData);
            if (candidate) {
              console.log("[Auth] Sessao validada via /get-session");
              return cacheVerifiedToken(token, await resolveAuthContext(env, candidate));
            }
          } else {
            console.warn("[Auth] /get-session respondeu com status inesperado:", sessionRes.status);
          }
        } catch (e) {
          console.error("[Auth] Erro na validacao via fetch:", e);
        } finally {
          clearTimeout(timeoutId);
        }
      }

      // Fallback B: Consulta direta ao banco de dados
      try {
        const sql = getRawSql(env, "write");
        const res = await withTimeout(
          sql(
            `
          SELECT s."userId", u.email, u.role, p.organization_id
          FROM neon_auth.session s
          JOIN neon_auth."user" u ON s."userId" = u.id
          LEFT JOIN public.profiles p ON s."userId"::text = p.user_id
          WHERE s.token = $1 AND s."expiresAt" > now()
          LIMIT 1
        `,
            [lookupToken],
          ),
          AUTH_SESSION_LOOKUP_TIMEOUT_MS,
          "auth validate short token via db",
        );

        if (res.rows && res.rows.length > 0) {
          const row = res.rows[0];
          console.log("[Auth] Sessao validada via DB para userId:", row.userId);
          if (row.organization_id) {
            return cacheVerifiedToken(token, {
              uid: row.userId,
              email: row.email,
              organizationId: row.organization_id,
              role: row.role ?? "viewer",
            });
          }
          return cacheVerifiedToken(
            token,
            await resolveAuthContext(env, {
              uid: row.userId,
              email: row.email,
              organizationId: row.organization_id,
              role: row.role,
            }),
          );
        }
      } catch (dbErr) {
        console.error("[Auth] Erro na validacao via DB:", dbErr);
      }

      console.error("[Auth] Token simples nao pode ser validado");
      return null;
    }

    return cacheVerifiedToken(token, await resolveJwtCandidate(env, token));
  } catch (e) {
    console.error(
      "[Auth Error] JWT verification failed:",
      e instanceof Error ? e.message : String(e),
    );

    if (env.NEON_AUTH_URL) {
      try {
        const origin = getPreferredAuthOrigin(env);
        const fallbackController = new AbortController();
        const fallbackTimeoutId = setTimeout(
          () => fallbackController.abort("auth-jwt-fallback-timeout"),
          AUTH_GET_SESSION_TIMEOUT_MS,
        );
        try {
          const sessionRes = await fetch(`${env.NEON_AUTH_URL}/get-session`, {
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${token}`,
              ...(sessionCookieValue
                ? { Cookie: `__Secure-neon-auth.session_token=${sessionCookieValue}` }
                : {}),
              Origin: origin,
            },
            signal: fallbackController.signal,
          });
          if (sessionRes.ok) {
            const rawTextB = await sessionRes.text();
            let sessionData: any;
            try {
              sessionData = JSON.parse(rawTextB);
            } catch {
              throw new Error(`Falha ao interpretar resposta de /get-session (status ${sessionRes.status})`);
            }
            const candidate = getSessionCandidate(sessionData);
            if (candidate) {
              return cacheVerifiedToken(token, await resolveAuthContext(env, candidate));
            }
          }
        } finally {
          clearTimeout(fallbackTimeoutId);
        }
      } catch (sessionErr) {
        console.error(
          "[Auth Error] Session fallback failed:",
          sessionErr instanceof Error ? sessionErr.message : String(sessionErr),
        );
      }
    }
    return null;
  }
}

export const requireAuth: MiddlewareHandler<{
  Bindings: Env;
  Variables: { user: AuthUser };
}> = async (c, next) => {
  let user: AuthUser | null = null;
  try {
    user = await verifyToken(c, c.env);
  } catch (verifyErr) {
    console.error("[requireAuth] verifyToken falhou:", verifyErr instanceof Error ? verifyErr.message : String(verifyErr));
    user = null;
  }
  if (!user) {
    return c.json(
      {
        error: "Nao autorizado",
        code: "UNAUTHORIZED",
        message: "Sua sessao expirou ou o token e invalido. Por favor, faca login novamente.",
      },
      401,
    );
  }
  c.set("user", user);
  await runWithOrg(user.organizationId, () => next());
};
