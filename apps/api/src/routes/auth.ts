import { Hono, type Context } from "hono";
import { createPool } from "../lib/db";
import { primeAuthUserCache } from "../lib/auth";
import { rateLimit } from "../middleware/rateLimit";
import { turnstileVerify } from "../middleware/turnstile";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env }>();
const DEFAULT_AUTH_ORIGIN = "https://moocafisio.com.br";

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
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (authHeader) headers["Authorization"] = authHeader;
  if (env) headers["origin"] = getPreferredAuthOrigin(env);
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

  const secureSessionCookie = setCookie.match(/__Secure-neon-auth\.session_token=[^;]+/);
  return secureSessionCookie?.[0] ?? null;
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

    // Use session cookie from the login response if available
    if (sessionCookieHeader) {
      headers.Cookie = sessionCookieHeader;
      console.log("[Auth] materializeJwtToken: Using session cookie:", sessionCookieHeader.substring(0, 50) + "...");
    } else {
      console.log("[Auth] materializeJwtToken: No session cookie, using raw token in Authorization header");
      headers.Authorization = `Bearer ${rawToken}`;
    }

    console.log("[Auth] materializeJwtToken: Calling get-session with headers:", JSON.stringify(Object.keys(headers)));
    const sessionRes = await fetch(`${neonAuthUrl}/get-session`, {
      headers,
    });

    console.log("[Auth] materializeJwtToken: get-session response status:", sessionRes.status);
    console.log("[Auth] materializeJwtToken: get-session response headers:", JSON.stringify(Object.fromEntries(sessionRes.headers.entries())));

    const materializedJwt = sessionRes.headers.get("set-auth-jwt");
    if (looksLikeJwt(materializedJwt)) {
      console.log("[Auth] materializeJwtToken: Got JWT from set-auth-jwt header");
      return materializedJwt;
    }
    console.log("[Auth] materializeJwtToken: No JWT in set-auth-jwt header");
  } catch (error: any) {
    console.error("[Auth] Failed to materialize JWT via get-session:", error?.message || error, error?.stack);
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
    const origin = getPreferredAuthOrigin(c.env);
    
    // Direct fetch to Neon Auth
    let testRes: Response;
    try {
      testRes = await fetch(`${neonAuthUrl}/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "origin": origin,
        },
        body: JSON.stringify({ email, password }),
      });
    } catch (fetchError: any) {
      console.error("[Auth] Fetch to Neon Auth failed:", fetchError.message, fetchError.stack);
      return c.json({ error: "Erro ao conectar com servidor de autenticação", details: fetchError.message }, 500);
    }
    
    const testData = (await testRes.json()) as Record<string, any>;
    
    if (!testRes.ok) {
      const status = testRes.status === 401 ? 401 : testRes.status === 400 ? 400 : 500;
      return c.json(
        { error: testData.message || testData.error || "Credenciais inválidas" },
        status,
      );
    }
    
    // Get token directly from sign-in response (bypass materializeJwtToken which may fail)
    const token = testRes.headers.get("set-auth-jwt") || testData.token || testData.access_token || null;
    
    if (!token) {
      const fallbackToken = await materializeJwtToken(
        c.env,
        neonAuthUrl,
        testData.token || testData.access_token || null,
        extractSessionCookieHeader(testRes),
      );
      if (!fallbackToken) {
        return c.json({ error: "JWT não recebido do servidor de autenticação" }, 500);
      }
      return c.json({
        token: fallbackToken,
        refreshToken: null,
        user: {
          id: email,
          email,
          name: email.split("@")[0],
          role: "fisioterapeuta",
          organizationId: null,
        },
      });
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
            role: userProfile.role || "fisioterapeuta",
          });
        }
      } catch {
        // Profile fetch is optional — don't block login
      }
    }

    const sessionTokenMatch = extractSessionCookieHeader(testRes)?.match(/__Secure-neon-auth\.session_token=([^;]+)/);
    const sessionToken = (testData as Record<string, any>).session?.token || 
      ((testData as Record<string, any>).token && !looksLikeJwt((testData as Record<string, any>).token) ? (testData as Record<string, any>).token : null) || 
      (sessionTokenMatch ? sessionTokenMatch[1] : null);

    return c.json({
      token,
      refreshToken: sessionToken,
      user: {
        id: userProfile?.id || userId || email,
        email: userProfile?.email || email,
        name: userProfile?.name || email.split("@")[0],
        role: userProfile?.role || "fisioterapeuta",
        organizationId: userProfile?.organization_id || null,
      },
    });
  } catch (error: any) {
    console.error("[Auth] Login error:", error.message, error.stack);
    return c.json({ error: "Erro no servidor", details: error.message }, 500);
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
    const neonRes = await forwardToNeonAuth(neonAuthUrl, "/sign-up/email", "POST", {
      email,
      password,
      name,
    }, undefined, c.env);
    const neonData = (await neonRes.json()) as Record<string, any>;

    if (!neonRes.ok) {
      const status = neonRes.status === 409 ? 409 : neonRes.status === 400 ? 400 : 500;
      return c.json({ error: neonData.message || neonData.error || "Erro ao criar conta" }, status);
    }

    const token = neonRes.headers.get("set-auth-jwt") || neonData.token || neonData.access_token;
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
    const neonRes = await forwardToNeonAuth(neonAuthUrl, "/forget-password", "POST", { email }, undefined, c.env);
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
    }, undefined, c.env);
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
 * O app chama isto ao receber 401 em `/api/profile/me`. A rota não existia
 * (404), então o catch caía em `clearToken()` e o profissional era deslogado
 * assim que o JWT expirava — o refresh nunca teve chance de funcionar.
 *
 * A sessão do Better Auth vive mais que o JWT: `/get-session` devolve um JWT
 * novo no header `set-auth-jwt` enquanto a sessão for válida. Quem valida é o
 * servidor de auth — se o token apresentado não presta, não sai JWT nenhum e
 * respondemos 401.
 */
app.post("/refresh", async (c) => {
  const neonAuthUrl = c.env.NEON_AUTH_URL;
  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);

  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const headerToken = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  const currentToken = String(body.token || headerToken || "").trim();

  if (!currentToken) return c.json({ error: "Token não informado" }, 400);

  try {
    const token = await materializeJwtToken(c.env, neonAuthUrl, currentToken);
    if (!token) return c.json({ error: "Sessão expirada" }, 401);

    const userId = extractSubFromJwt(token);
    let userProfile: any = null;
    if (userId) {
      try {
        const pool = createPool(c.env);
        userProfile = await fetchUserProfile(pool, userId);
      } catch {
        // Perfil é complemento; o token novo já é o essencial da resposta.
      }
    }

    return c.json({
      token,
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

if (neonAuthUrl && authHeader) {
      try {
        await forwardToNeonAuth(neonAuthUrl, "/sign-out", "POST", {}, authHeader, c.env);
      } catch {
      // Best-effort: don't fail client logout if server-side revoke fails
    }
  }

  return c.json({ success: true });
});

// GET /api/auth/session
app.get("/session", async (c) => {
  const authHeader = c.req.header("Authorization");
  const neonAuthUrl = c.env.NEON_AUTH_URL;

  if (!neonAuthUrl) return c.json({ error: "Configuração de auth ausente no servidor" }, 500);
  if (!authHeader) return c.json({ session: null }, 200);

  try {
    const neonRes = await fetch(`${neonAuthUrl}/get-session`, {
      headers: {
        Accept: "application/json",
        Authorization: authHeader,
        Cookie: `better-auth.session-token=${authHeader.replace(/^Bearer\s+/i, "")}`,
        Origin: getPreferredAuthOrigin(c.env),
      },
    });
    if (!neonRes.ok) return c.json({ session: null }, 200);
    const data = (await neonRes.json()) as Record<string, unknown>;
    return c.json(data as any);
  } catch {
    return c.json({ error: "Erro ao verificar sessão" }, 500);
  }
});

export { app as authRoutes };
