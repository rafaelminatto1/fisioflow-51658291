import { Hono, type Context } from "hono";
import { createPool } from "../lib/db";
import { primeAuthUserCache } from "../lib/auth";
import { rateLimit } from "../middleware/rateLimit";
import { turnstileVerify } from "../middleware/turnstile";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env }>();
const DEFAULT_AUTH_ORIGIN = "https://moocafisio.com.br";

const ACCESS_TOKEN_COOKIE = "__Secure-at";
const REFRESH_TOKEN_COOKIE = "__Secure-rt";
const ACCESS_TOKEN_MAX_AGE = 900;        // 15 minutos
const REFRESH_TOKEN_MAX_AGE = 2592000;   // 30 dias

// 10 tentativas de login por IP por 15 minutos
const loginRateLimit = rateLimit({
  limit: 10,
  windowSeconds: 900,
  endpoint: "auth-login",
  keyFn: (c) =>
    c.req.header("CF-Connecting-IP") ??
    c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
    "unknown",
});

const publicAuthKey = (c: Context) =>
  c.req.header("CF-Connecting-IP") ??
  c.req.header("X-Forwarded-For")?.split(",")[0].trim() ??
  "unknown";

const signupRateLimit = rateLimit({
  limit: 5,
  windowSeconds: 3600,
  endpoint: "auth-signup",
  keyFn: publicAuthKey,
});

const passwordResetRateLimit = rateLimit({
  limit: 5,
  windowSeconds: 900,
  endpoint: "auth-password-reset",
  keyFn: publicAuthKey,
});

async function forwardToNeonAuth(
  neonAuthUrl: string,
  path: string,
  method: string,
  body?: unknown,
  authHeader?: string,
  env?: Env,
): Promise<Response> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    origin: env ? getPreferredAuthOrigin(env) : DEFAULT_AUTH_ORIGIN,
  };
  if (authHeader) headers.Authorization = authHeader;
  return fetch(`${neonAuthUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function fetchUserProfile(
  pool: ReturnType<typeof createPool>,
  userId: string,
  email?: string,
) {
  const result = await pool.query(
    `SELECT id, user_id, email, full_name as name, role, organization_id
     FROM profiles
     WHERE organization_id IS NOT NULL
       AND (user_id = $1 OR ($2::text IS NOT NULL AND email = $2))
     ORDER BY CASE WHEN user_id = $1 THEN 0 ELSE 1 END,
              updated_at DESC NULLS LAST,
              created_at DESC NULLS LAST
     LIMIT 1`,
    [userId, email ?? null],
  );
  return result.rows[0] || null;
}

function extractSubFromJwt(token: string): string | null {
  try {
    const [, payload] = token.split(".");
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return decoded.sub || decoded.userId || decoded.id || null;
  } catch {
    return null;
  }
}

function looksLikeJwt(token: string | null | undefined): token is string {
  return typeof token === "string" && token.split(".").length === 3;
}

function extractSessionCookieHeader(response: Response): string | null {
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) return null;

  const sessionCookie = setCookie.match(
    /(?:__Secure-)?(?:neon-auth|better-auth)\.session[-_]token=[^;]+/,
  );
  return sessionCookie?.[0] ?? null;
}

function getPreferredAuthOrigin(env: Env): string {
  const origins = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return (
    origins.find((origin) => origin === "https://moocafisio.com.br") ||
    origins.find((origin) => origin === "https://www.moocafisio.com.br") ||
    origins.find((origin) => origin.startsWith("https://") && !origin.includes("localhost")) ||
    origins[0] ||
    DEFAULT_AUTH_ORIGIN
  );
}

function getCookieDomain(env: Env): string {
  const origins = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const prodOrigin = origins.find((o) => o === "https://moocafisio.com.br" || o === "https://www.moocafisio.com.br");
  if (prodOrigin) return ".moocafisio.com.br";
  return "localhost";
}

function buildAuthCookie(name: string, value: string, maxAge: number, env: Env): string {
  const domain = getCookieDomain(env);
  const secure = domain !== "localhost";
  return `${name}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Domain=${domain}; Max-Age=${maxAge}`;
}

function clearAuthCookie(name: string, env: Env): string {
  const domain = getCookieDomain(env);
  const secure = domain !== "localhost";
  return `${name}=; HttpOnly; Secure; SameSite=Lax; Path=/; Domain=${domain}; Max-Age=0`;
}

async function materializeJwtToken(
  env: Env,
  neonAuthUrl: string,
  rawToken: string | null | undefined,
  sessionCookieHeader?: string | null,
): Promise<string | null> {
  if (looksLikeJwt(rawToken)) return rawToken;
  if (!rawToken) return null;

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      origin: getPreferredAuthOrigin(env),
    };

    if (sessionCookieHeader) {
      headers.Cookie = sessionCookieHeader;
    } else {
      headers.Authorization = `Bearer ${rawToken}`;
      headers.Cookie = `__Secure-neon-auth.session_token=${rawToken}; better-auth.session-token=${rawToken}`;
    }

    const sessionRes = await fetch(`${neonAuthUrl}/get-session`, {
      headers,
    });

    const materializedJwt = sessionRes.headers.get("set-auth-jwt");
    if (looksLikeJwt(materializedJwt)) {
      return materializedJwt;
    }
  } catch (error: any) {
    console.error("[Auth] Failed to materialize JWT via get-session:", error?.message || error);
  }

  return null;
}

// POST /api/auth/login
app.post("/login", loginRateLimit, async (c) => {
  const { email, password } = await c.req.json();
  if (!email || !password) {
    return c.json({ error: "Email e senha são obrigatórios" }, 400);
  }

  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) {
    return c.json({ error: "Configuração de auth ausente no servidor" }, 500);
  }

  try {
    const neonRes = await forwardToNeonAuth(
      neonAuthUrl, "/sign-in/email", "POST",
      { email, password }, undefined, c.env,
    );
    const neonData = (await neonRes.json()) as Record<string, any>;

    if (!neonRes.ok) {
      const status = neonRes.status === 401 ? 401 : neonRes.status === 400 ? 400 : 500;
      return c.json(
        { error: neonData.message || neonData.error || "Credenciais inválidas" },
        status,
      );
    }

    const sessionCookieHeader = extractSessionCookieHeader(neonRes);

    const rawToken: string | null =
      neonRes.headers.get("set-auth-jwt") || neonData.token || neonData.access_token || null;

    const token = await materializeJwtToken(
      c.env,
      neonAuthUrl,
      rawToken,
      sessionCookieHeader,
    );
    if (!token) {
      return c.json({ error: "JWT não recebido do servidor de autenticação" }, 500);
    }

    const userId = extractSubFromJwt(token);
    let userProfile: any = null;
    if (userId) {
      try {
        const pool = createPool(c.env);
        userProfile = await fetchUserProfile(pool, userId, email);
        if (userProfile?.organization_id) {
          primeAuthUserCache({
            uid: userId,
            email: userProfile.email || email,
            organizationId: userProfile.organization_id,
            role: userProfile.role || neonData.user?.role || "fisioterapeuta",
          });
        }
      } catch {
        // Profile fetch is optional — don't block login
      }
    }

    const sessionTokenMatch = sessionCookieHeader?.match(/__Secure-neon-auth\.session_token=([^;]+)/);
    const sessionToken = neonData.session?.token ||
      (neonData.token && !looksLikeJwt(neonData.token) ? neonData.token : null) ||
      (sessionTokenMatch ? sessionTokenMatch[1] : null);

    if (!sessionToken) {
      return c.json({ error: "Token de sessão não recebido do servidor de autenticação" }, 500);
    }

    // Build all Set-Cookie headers — Hono needs append for multiple Set-Cookie
    const setCookies: string[] = [
      buildAuthCookie(ACCESS_TOKEN_COOKIE, token, ACCESS_TOKEN_MAX_AGE, c.env),
      buildAuthCookie(REFRESH_TOKEN_COOKIE, sessionToken, REFRESH_TOKEN_MAX_AGE, c.env),
    ];
    if (sessionCookieHeader) {
      setCookies.push(sessionCookieHeader);
    }
    for (const cookie of setCookies) {
      c.res.headers.append("Set-Cookie", cookie);
    }

    return c.json({
      token,
      refreshToken: sessionToken,
      user: {
        id: userProfile?.id || userId || neonData.user?.id || email,
        email: userProfile?.email || neonData.user?.email || email,
        name: userProfile?.name || neonData.user?.name || email.split("@")[0],
        role: userProfile?.role || neonData.user?.role || "fisioterapeuta",
        organizationId: userProfile?.organization_id || neonData.user?.organizationId || null,
      },
    });
  } catch (error: any) {
    console.error("[Auth] Login proxy error:", error.message);
    return c.json({ error: "Erro no servidor" }, 500);
  }
});

// POST /api/auth/signup
app.post("/signup", signupRateLimit, turnstileVerify, async (c) => {
  const { email, password, name } = await c.req.json();
  if (!email || !password) {
    return c.json({ error: "Email e senha são obrigatórios" }, 400);
  }

  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) {
    return c.json({ error: "Configuração de auth ausente no servidor" }, 500);
  }

  try {
    const neonRes = await forwardToNeonAuth(
      neonAuthUrl, "/sign-up/email", "POST",
      { email, password, name }, undefined, c.env,
    );
    const neonData = (await neonRes.json()) as Record<string, any>;

    if (!neonRes.ok) {
      const status = neonRes.status === 409 ? 409 : neonRes.status === 400 ? 400 : 500;
      return c.json({ error: neonData.message || neonData.error || "Erro ao criar conta" }, status);
    }

    const sessionCookieHeader = extractSessionCookieHeader(neonRes);
    const token = neonRes.headers.get("set-auth-jwt") || neonData.token || neonData.access_token;

    // Set HttpOnly cookies if we have a JWT and session cookie
    if (token && sessionCookieHeader) {
      const sessionTokenMatch = sessionCookieHeader.match(/__Secure-neon-auth\.session_token=([^;]+)/);
      const sessionToken = sessionTokenMatch ? sessionTokenMatch[1] : null;
      if (sessionToken) {
        const setCookies: string[] = [
          buildAuthCookie(ACCESS_TOKEN_COOKIE, token as string, ACCESS_TOKEN_MAX_AGE, c.env),
          buildAuthCookie(REFRESH_TOKEN_COOKIE, sessionToken, REFRESH_TOKEN_MAX_AGE, c.env),
          sessionCookieHeader,
        ];
        for (const cookie of setCookies) {
          c.res.headers.append("Set-Cookie", cookie);
        }
      }
    }

    return c.json({
      token,
      user: neonData.user || { email, name },
      message: "Conta criada com sucesso",
    });
  } catch (error: any) {
    console.error("[Auth] Signup proxy error:", error.message);
    return c.json({ error: "Erro ao criar conta" }, 500);
  }
});

// POST /api/auth/forgot-password
app.post("/forgot-password", passwordResetRateLimit, turnstileVerify, async (c) => {
  const { email } = await c.req.json();
  if (!email) return c.json({ error: "Email é obrigatório" }, 400);

  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  try {
    const neonRes = await forwardToNeonAuth(neonAuthUrl, "/forget-password", "POST", { email });
    if (!neonRes.ok) {
      const neonData = (await neonRes.json()) as Record<string, any>;
      const statusFP = neonRes.status === 400 ? 400 : 500;
      return c.json(
        { error: neonData.message || "Erro ao solicitar recuperação de senha" },
        statusFP,
      );
    }
    return c.json({ success: true, message: "Email de recuperação enviado" });
  } catch (error: any) {
    return c.json({ error: "Erro ao processar solicitação" }, 500);
  }
});

// POST /api/auth/reset-password
app.post("/reset-password", passwordResetRateLimit, turnstileVerify, async (c) => {
  const { token, password } = await c.req.json();
  if (!token || !password) {
    return c.json({ error: "Token e nova senha são obrigatórios" }, 400);
  }

  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  try {
    const neonRes = await forwardToNeonAuth(neonAuthUrl, "/reset-password", "POST", {
      token,
      password,
    });
    if (!neonRes.ok) {
      const neonData = (await neonRes.json()) as Record<string, any>;
      const statusRP = neonRes.status === 400 ? 400 : 500;
      return c.json({ error: neonData.message || "Erro ao redefinir senha" }, statusRP);
    }
    return c.json({ success: true, message: "Senha redefinida com sucesso" });
  } catch (error: any) {
    return c.json({ error: "Erro ao processar solicitação" }, 500);
  }
});

/**
 * POST /api/auth/refresh
 *
 * Called by the frontend on 401 responses. Reads the refresh token from
 * HttpOnly session cookies (__Secure-rt, __Secure-neon-auth.session_token,
 * better-auth.session-token) or request body/header, calls Neon Auth /get-session
 * to obtain a new JWT, and sets updated access + refresh cookies (sliding session).
 */
app.post("/refresh", async (c) => {
  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  // 1. Try HttpOnly refresh / session cookies first
  let sessionToken: string | undefined;

  // Read via raw header for reliability across standard Better Auth and custom cookie names
  const cookieHeader = c.req.header("Cookie");
  const rtMatch = cookieHeader?.match(
    /(?:__Secure-rt|__Secure-neon-auth\.session_token|better-auth\.session-token|auth_session|__session)=([^;]+)/,
  );
  sessionToken = rtMatch?.[1];

  // 2. Fallback to body / Authorization header (backward compatibility)
  if (!sessionToken) {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const headerToken = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
    sessionToken = String(body.refreshToken || body.token || headerToken || "").trim() || undefined;
  }

  if (!sessionToken) return c.json({ error: "Token não informado" }, 400);

  try {
    const origin = getPreferredAuthOrigin(c.env);
    const cookieHeaderVal = [
      `__Secure-neon-auth.session_token=${sessionToken}`,
      `neon-auth.session_token=${sessionToken}`,
      `__Secure-better-auth.session_token=${sessionToken}`,
      `better-auth.session_token=${sessionToken}`,
      `__Secure-better-auth.session-token=${sessionToken}`,
      `better-auth.session-token=${sessionToken}`,
      `__Secure-rt=${sessionToken}`,
      `auth_session=${sessionToken}`,
    ].join("; ");

    const sessionRes = await fetch(`${neonAuthUrl}/get-session`, {
      headers: {
        Accept: "application/json",
        origin,
        Cookie: cookieHeaderVal,
        Authorization: `Bearer ${sessionToken}`,
      },
    });

    let newJwt = sessionRes.ok ? sessionRes.headers.get("set-auth-jwt") : null;
    if (!newJwt || !looksLikeJwt(newJwt)) {
      const rawText = sessionRes.ok ? await sessionRes.text().catch(() => "") : "";
      let sessionData: any;
      try {
        sessionData = JSON.parse(rawText);
      } catch {
        sessionData = null;
      }
      const candidateToken =
        sessionData?.token || sessionData?.session?.token || sessionData?.session?.access_token;
      if (candidateToken && looksLikeJwt(candidateToken)) {
        newJwt = candidateToken;
      }
    }

    if (!newJwt || !looksLikeJwt(newJwt)) {
      // Fallback: consulta direta à tabela neon_auth.session no banco de dados
      try {
        const pool = createPool(c.env);
        const sessionResult = await pool.query(
          `SELECT s."userId", u.email, u.name, u.role, p.organization_id
           FROM neon_auth.session s
           JOIN neon_auth."user" u ON s."userId" = u.id
           LEFT JOIN public.profiles p ON s."userId"::text = p.user_id
           WHERE s.token = $1 AND s."expiresAt" > now()
           LIMIT 1`,
          [sessionToken],
        );

        if (sessionResult.rows && sessionResult.rows.length > 0) {
          const row = sessionResult.rows[0];
          return c.json({
            token: sessionToken,
            refreshToken: sessionToken,
            user: {
              id: row.userId,
              email: row.email,
              name: row.name,
              role: row.role || "fisioterapeuta",
              organizationId: row.organization_id || null,
            },
          });
        }
      } catch (dbErr) {
        console.error("[Auth] Erro ao consultar sessão no banco durante refresh:", dbErr);
      }

      return c.json({ error: "Sessão expirada" }, 401);
    }

    const userId = extractSubFromJwt(newJwt);
    let userProfile: any = null;
    if (userId) {
      try {
        const pool = createPool(c.env);
        userProfile = await fetchUserProfile(pool, userId);
      } catch {
        // Perfil é complemento; o token novo já é o essencial da resposta.
      }
    }

    // Set new cookies (sliding expiration)
    const setCookies: string[] = [
      buildAuthCookie(ACCESS_TOKEN_COOKIE, newJwt, ACCESS_TOKEN_MAX_AGE, c.env),
    ];
    // Renew the refresh cookie if Neon Auth sent a new session cookie
    const newSessionCookie = extractSessionCookieHeader(sessionRes);
    if (newSessionCookie) {
      setCookies.push(buildAuthCookie(REFRESH_TOKEN_COOKIE, sessionToken, REFRESH_TOKEN_MAX_AGE, c.env));
      setCookies.push(newSessionCookie);
    }
    for (const cookie of setCookies) {
      c.res.headers.append("Set-Cookie", cookie);
    }

    return c.json({
      token: newJwt,
      refreshToken: sessionToken,
      user: {
        id: userProfile?.id || userId,
        email: userProfile?.email,
        name: userProfile?.name,
        role: userProfile?.role || "fisioterapeuta",
        organizationId: userProfile?.organization_id || null,
      },
    });
  } catch (error: any) {
    console.error("[Auth] Refresh error:", error?.message || error);
    return c.json({ error: "Erro ao renovar sessão" }, 500);
  }
});

/**
 * POST /api/auth/change-password
 * Troca de senha com o usuário logado (exige a senha atual).
 * Distinto de `/reset-password`, que é o fluxo por e-mail com token.
 */
app.post("/change-password", async (c) => {
  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  const authHeader = c.req.header("Authorization");
  if (!authHeader) return c.json({ error: "Não autenticado" }, 401);

  const { currentPassword, newPassword } = (await c.req.json().catch(() => ({}))) as Record<
    string,
    string
  >;
  if (!currentPassword || !newPassword) {
    return c.json({ error: "Senha atual e nova senha são obrigatórias" }, 400);
  }

  try {
    const neonRes = await forwardToNeonAuth(
      neonAuthUrl,
      "/change-password",
      "POST",
      { currentPassword, newPassword, revokeOtherSessions: true },
      authHeader,
      c.env,
    );

    if (!neonRes.ok) {
      const neonData = (await neonRes.json().catch(() => ({}))) as Record<string, any>;
      const status = neonRes.status === 400 ? 400 : neonRes.status === 401 ? 401 : 500;
      return c.json({ error: neonData.message || "Não foi possível alterar a senha" }, status);
    }

    return c.json({ success: true, message: "Senha alterada com sucesso" });
  } catch (error: any) {
    console.error("[Auth] Change password error:", error?.message || error);
    return c.json({ error: "Erro ao processar solicitação" }, 500);
  }
});

// POST /api/auth/logout
app.post("/logout", async (c) => {
  const authHeader = c.req.header("Authorization");
  const neonAuthUrl = c.env.NEON_AUTH_URL;

  // Read tokens from either header or cookies
  const cookieHeader = c.req.header("Cookie");
  const accessToken = authHeader?.replace(/^Bearer\s+/i, "") || cookieHeader?.match(/__Secure-at=([^;]+)/)?.[1];
  const sessionToken = cookieHeader?.match(/__Secure-neon-auth\.session_token=([^;]+)/)?.[1];

  if (neonAuthUrl && (authHeader || sessionToken)) {
    try {
      const headers: Record<string, string> = { origin: getPreferredAuthOrigin(c.env) };
      if (authHeader) headers.Authorization = authHeader;
      if (sessionToken) headers.Cookie = `__Secure-neon-auth.session_token=${sessionToken}`;
      await fetch(`${neonAuthUrl}/sign-out`, {
        method: "POST",
        headers,
        body: "{}",
      });
    } catch {
      // Best-effort: don't fail client logout if server-side revoke fails
    }
  }

  // Clear all auth cookies
  const setCookies: string[] = [
    clearAuthCookie(ACCESS_TOKEN_COOKIE, c.env),
    clearAuthCookie(REFRESH_TOKEN_COOKIE, c.env),
  ];
  // Also clear the Neon Auth session cookie
  if (cookieHeader?.includes("__Secure-neon-auth.session_token")) {
    setCookies.push("__Secure-neon-auth.session_token=; HttpOnly; Secure; SameSite=Lax; Path=/; Domain=.moocafisio.com.br; Max-Age=0");
  }
  for (const cookie of setCookies) {
    c.res.headers.append("Set-Cookie", cookie);
  }

  return c.json({ success: true });
});

// GET /api/auth/session
app.get("/session", async (c) => {
  const neonAuthUrl = c.env.NEON_AUTH_URL;

  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  // Read token from Authorization header or HttpOnly cookies
  const authHeader = c.req.header("Authorization");
  const cookieHeader = c.req.header("Cookie");
  const accessToken = authHeader?.replace(/^Bearer\s+/i, "") || cookieHeader?.match(/__Secure-at=([^;]+)/)?.[1];
  const neonSessionToken = cookieHeader?.match(/__Secure-neon-auth\.session_token=([^;]+)/)?.[1];

  if (!accessToken && !neonSessionToken) return c.json({ session: null }, 200);

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      origin: getPreferredAuthOrigin(c.env),
    };
    if (neonSessionToken) {
      headers.Cookie = `__Secure-neon-auth.session_token=${neonSessionToken}`;
    } else if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
      headers.Cookie = `better-auth.session-token=${accessToken}`;
    }

    const neonRes = await fetch(`${neonAuthUrl}/get-session`, { headers });
    if (!neonRes.ok) return c.json({ session: null }, 200);
    const data = (await neonRes.json()) as Record<string, unknown>;
    return c.json(data as any);
  } catch {
    return c.json({ error: "Erro ao verificar sessão" }, 500);
  }
});

export { app as authRoutes };
