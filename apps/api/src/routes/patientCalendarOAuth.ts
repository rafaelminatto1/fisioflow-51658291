// OAuth do paciente para sincronização automática de calendário (Wave E — T051).
// Fluxo separado do OAuth profissional; usa `patient_calendar_preferences` e cofre AES-GCM.
// Não exige sessão autenticada do profissional — usa link público com token opaco.
import { Hono } from 'hono';
import { createPool } from '../lib/db';
import { hashPatientCalendarToken } from '../lib/patientCalendarTokens';
import { encryptToken, checkCryptoKeys } from '../lib/crypto';
import type { Env } from '../types/env';

const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const STATE_TTL_MS = 10 * 60 * 1000;
const CALLBACK_PATH = '/api/patient/calendar/oauth/callback';

type OAuthStatePayload = {
  organizationId: string;
  patientId: string;
  nonce: string;
  issuedAt: number;
  tokenHash: string;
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
      typeof payload.patientId !== 'string' ||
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

export const patientCalendarOAuthRoutes = new Hono<{ Bindings: Env }>();

/**
 * Inicia OAuth do paciente a partir de um token de ação/subscription válido.
 * GET /api/patient/calendar/oauth/start?token=<opaque-token>
 */
patientCalendarOAuthRoutes.get('/oauth/start', async (c) => {
  const token = c.req.query('token');
  if (!token) return c.json({ error: 'Token de ação obrigatório' }, 400);

  const pool = createPool(c.env);
  const tokenHash = await hashPatientCalendarToken(token);

  // Verifica o link (appointment_action ou calendar_subscription)
  const linkRes = await pool.query(
    `SELECT organization_id, patient_id, purpose, expires_at, revoked_at
       FROM patient_calendar_links
      WHERE token_hash = $1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW())
      LIMIT 1`,
    [tokenHash]
  );
  const link = linkRes.rows[0];
  if (!link) return c.json({ error: 'Link inválido ou expirado' }, 404);
  if (link.purpose !== 'calendar_subscription' && link.purpose !== 'appointment_action') {
    return c.json({ error: 'Este link não permite sincronização automática' }, 400);
  }

  // Verifica chaves criptográficas
  const { ok, missing } = checkCryptoKeys(c.env, 1);
  if (!ok) {
    console.error('[PatientCalendarOAuth] Crypto keys missing:', missing);
    return c.json({ error: 'Serviço de criptografia indisponível' }, 503);
  }

  const clientId = c.env.GOOGLE_CLIENT_ID;
  const clientSecret = c.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = callbackUri(c.env);
  if (!clientId || !clientSecret || !redirectUri) {
    return c.json({ error: 'Google OAuth não configurado no servidor' }, 503);
  }

  // Cria state assinado e persiste hash
  const payload: OAuthStatePayload = {
    organizationId: link.organization_id,
    patientId: link.patient_id,
    nonce: crypto.randomUUID(),
    issuedAt: Date.now(),
    tokenHash,
  };
  const state = await buildState(clientSecret, payload);
  await pool.query(
    `INSERT INTO google_oauth_states (organization_id, user_id, state_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
    [link.organization_id, link.patient_id, await sha256(state)]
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

/**
 * Callback do OAuth do paciente.
 * Troca código, criptografa refresh_token e grava em `patient_calendar_preferences`.
 * GET /api/patient/calendar/oauth/callback?code=...&state=...
 */
patientCalendarOAuthRoutes.get('/oauth/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  const error = c.req.query('error');
  if (error) return c.json({ error: 'Google OAuth foi cancelado pelo paciente' }, 400);
  if (!code || !state) return c.json({ error: 'Código ou state ausente' }, 400);
  if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.json({ error: 'Google OAuth não configurado no servidor' }, 503);
  }

  const payload = await verifyState(c.env.GOOGLE_CLIENT_SECRET, state);
  const redirectUri = callbackUri(c.env);
  if (!payload || !redirectUri) return c.json({ error: 'State inválido ou expirado' }, 403);

  const pool = createPool(c.env);
  const stateResult = await pool.query(
    `UPDATE google_oauth_states
       SET used_at = NOW()
     WHERE state_hash = $1 AND organization_id = $2 AND user_id = $3
       AND used_at IS NULL AND expires_at > NOW()
     RETURNING id`,
    [await sha256(state), payload.organizationId, payload.patientId]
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
  if (!tokens.refresh_token) {
    return c.json({ error: 'Google não retornou refresh_token (prompt=consent necessário)' }, 502);
  }

  // Criptografa o refresh_token no cofre
  const encrypted = await encryptToken(c.env, tokens.refresh_token, 1);

  const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
  const profile = profileResponse.ok ? await profileResponse.json<{ email?: string }>() : {};

  // Upsert na tabela de preferências do paciente
  await pool.query(
    `INSERT INTO patient_calendar_preferences
        (organization_id, patient_id, mode, status, provider_account_email,
         encrypted_refresh_token, token_key_version, calendar_id, scope,
         consented_at, consent_source)
     VALUES ($1, $2, 'google', 'active', $3,
            $4::jsonb, 1, 'primary', $5,
            NOW(), 'patient_oauth_link')
     ON CONFLICT (organization_id, patient_id) DO UPDATE SET
        mode = 'google',
        status = 'active',
        provider_account_email = EXCLUDED.provider_account_email,
        encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
        token_key_version = 1,
        calendar_id = 'primary',
        scope = EXCLUDED.scope,
        consented_at = NOW(),
        consent_source = 'patient_oauth_link',
        revoked_at = NULL,
        updated_at = NOW()`,
    [
      payload.organizationId,
      payload.patientId,
      profile.email ?? null,
      JSON.stringify(encrypted),
      GOOGLE_SCOPE,
    ]
  );

  // Revoga o link usado (uso único para consentimento)
  await pool.query(
    `UPDATE patient_calendar_links SET revoked_at = NOW() WHERE token_hash = $1`,
    [payload.tokenHash]
  );

  // Redireciona para página de sucesso do paciente
  const frontendUrl = c.env.FRONTEND_URL || 'https://app.moocafisio.com.br';
  const successUrl = new URL('/patient/calendar/sync-success', frontendUrl);
  return c.redirect(successUrl.toString());
});