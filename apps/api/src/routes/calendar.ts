import { Hono } from 'hono';
import { requireAuth, type AuthVariables } from '../lib/auth';
import { createPoolForOrg } from '../lib/db';
import type { Env } from '../types/env';

const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const STATE_TTL_MS = 10 * 60 * 1000;
const CALLBACK_PATH = '/api/calendar/oauth/callback';

type CalendarBindings = { Bindings: Env; Variables: AuthVariables };
type OAuthStatePayload = {
  organizationId: string;
  userId: string;
  nonce: string;
  issuedAt: number;
};
type GoogleTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

function base64UrlEncode(value: string): string {
  return btoa(value).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

function base64UrlDecode(value: string): string {
  const padded = value
    .replaceAll('-', '+')
    .replaceAll('_', '/')
    .padEnd(Math.ceil(value.length / 4) * 4, '=');
  return atob(padded);
}

async function hmac(secret: string, value: string, usage: KeyUsage): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
}

function hex(value: ArrayBuffer): string {
  return Array.from(new Uint8Array(value), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

async function buildState(secret: string, payload: OAuthStatePayload): Promise<string> {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = hex(await hmac(secret, encodedPayload, 'sign'));
  return `${encodedPayload}.${signature}`;
}

async function verifyState(secret: string, state: string): Promise<OAuthStatePayload | null> {
  try {
    const [encodedPayload, signature] = state.split('.');
    if (!encodedPayload || !signature || !/^[a-f0-9]{64}$/u.test(signature)) return null;
    const expected = hex(await hmac(secret, encodedPayload, 'sign'));
    if (signature !== expected) return null;
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as OAuthStatePayload;
    if (
      typeof payload.organizationId !== 'string' ||
      typeof payload.userId !== 'string' ||
      typeof payload.nonce !== 'string' ||
      typeof payload.issuedAt !== 'number'
    )
      return null;
    if (payload.issuedAt < Date.now() - STATE_TTL_MS || payload.issuedAt > Date.now() + 30_000)
      return null;
    return payload;
  } catch {
    return null;
  }
}

function callbackUri(env: Env): string | null {
  if (!env.GOOGLE_REDIRECT_URI) return null;
  try {
    const configured = new URL(env.GOOGLE_REDIRECT_URI);
    if (!configured.pathname.endsWith(CALLBACK_PATH)) return null;
    return configured.toString();
  } catch {
    return null;
  }
}

export const calendarRoutes = new Hono<CalendarBindings>();

calendarRoutes.get('/oauth/start', requireAuth, async (c) => {
  const user = c.get('user');
  const clientId = c.env.GOOGLE_CLIENT_ID;
  const clientSecret = c.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = callbackUri(c.env);
  if (!clientId || !clientSecret || !redirectUri) {
    return c.json({ error: 'Google OAuth não configurado corretamente no servidor' }, 503);
  }

  const payload: OAuthStatePayload = {
    organizationId: user.organizationId,
    userId: user.uid,
    nonce: crypto.randomUUID(),
    issuedAt: Date.now(),
  };
  const state = await buildState(clientSecret, payload);
  const pool = await createPoolForOrg(c.env, user.organizationId);
  await pool.query(
    `INSERT INTO google_oauth_states (organization_id, user_id, state_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
    [user.organizationId, user.uid, await sha256(state)]
  );

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

calendarRoutes.get('/oauth/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const error = c.req.query('error');
  if (error) return c.json({ error: 'Google OAuth foi cancelado' }, 400);
  if (!code || !state) return c.json({ error: 'Código ou state ausente' }, 400);
  if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.json({ error: 'Google OAuth não configurado no servidor' }, 503);
  }

  const payload = await verifyState(c.env.GOOGLE_CLIENT_SECRET, state);
  const redirectUri = callbackUri(c.env);
  if (!payload || !redirectUri) return c.json({ error: 'State inválido ou expirado' }, 403);

  const pool = await createPoolForOrg(c.env, payload.organizationId);
  const stateResult = await pool.query(
    `UPDATE google_oauth_states
     SET used_at = NOW()
     WHERE state_hash = $1 AND organization_id = $2 AND user_id = $3
       AND used_at IS NULL AND expires_at > NOW()
     RETURNING id`,
    [await sha256(state), payload.organizationId, payload.userId]
  );
  if (!stateResult.rows[0])
    return c.json({ error: 'State inválido, expirado ou já utilizado' }, 403);

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  });
  if (!tokenResponse.ok) return c.json({ error: 'Falha na troca do código OAuth' }, 502);

  const tokens = await tokenResponse.json<GoogleTokenResponse>();
  if (!tokens.access_token || !Number.isFinite(tokens.expires_in)) {
    return c.json({ error: 'Resposta OAuth inválida' }, 502);
  }
  const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const profile = profileResponse.ok ? await profileResponse.json<{ email?: string }>() : {};
  const tokenData = JSON.stringify({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token ?? null,
    expiry_date: Date.now() + tokens.expires_in * 1000,
  });
  await pool.query(
    `INSERT INTO google_integrations
       (user_id, organization_id, provider, external_email, status, tokens, created_at, updated_at)
     VALUES ($1, $2, 'google', $3, 'connected', $4::jsonb, NOW(), NOW())
     ON CONFLICT (user_id, provider) DO UPDATE SET
       organization_id = EXCLUDED.organization_id,
       external_email = EXCLUDED.external_email,
       status = 'connected',
       tokens = EXCLUDED.tokens,
       updated_at = NOW()`,
    [payload.userId, payload.organizationId, profile.email ?? null, tokenData]
  );

  const frontendUrl = c.env.FRONTEND_URL;
  if (!frontendUrl) return c.json({ success: true, scope: GOOGLE_SCOPE });
  const successUrl = new URL('/auth/google/callback', frontendUrl);
  successUrl.searchParams.set('connected', '1');
  return c.redirect(successUrl.toString());
});

calendarRoutes.get('/integrations', requireAuth, (c) => c.json({ integrations: [] }));
