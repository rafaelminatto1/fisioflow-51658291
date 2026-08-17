import type { Pool, PoolClient } from 'pg'

import type { AppBindings } from '../src/types.js'

export const ISSUER = 'https://auth.moocafisio.invalid'
export const STAFF_AUDIENCE = 'moocafisio-staff'
export const PATIENT_AUDIENCE = 'moocafisio-patient'

export interface SignedIdentity {
  readonly jwks: string
  sign(claims: { sub: string; aud?: string; iss?: string; expiresInSeconds?: number }): Promise<string>
}

function toBase64Url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Gera um par de chaves efêmero e a JWKS correspondente para os testes. */
export async function createSigner(): Promise<SignedIdentity> {
  const pair = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair

  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  const jwks = JSON.stringify({ keys: [{ ...publicJwk, kid: 'test-key', alg: 'RS256', use: 'sig' }] })

  return {
    jwks,
    async sign({ sub, aud = STAFF_AUDIENCE, iss = ISSUER, expiresInSeconds = 300 }) {
      const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-key' }))
      const payload = toBase64Url(
        JSON.stringify({
          iss,
          sub,
          aud,
          exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
          iat: Math.floor(Date.now() / 1000),
        }),
      )
      const signature = await crypto.subtle.sign(
        { name: 'RSASSA-PKCS1-v1_5' },
        pair.privateKey,
        new TextEncoder().encode(`${header}.${payload}`),
      )
      return `${header}.${payload}.${toBase64Url(new Uint8Array(signature))}`
    },
  }
}

export interface FakeQueryHandler {
  (text: string, values: unknown[] | undefined): { rows: unknown[] } | null
}

/**
 * Pool falso para testes de rota. Só responde ao que o handler reconhecer;
 * qualquer SQL inesperado falha o teste em vez de devolver linha vazia
 * silenciosamente.
 */
export function fakePool(handler: FakeQueryHandler): Pool {
  const client = {
    async query(text: string, values?: unknown[]) {
      const result = handler(text, values)
      if (result === null) {
        throw new Error(`SQL inesperado no teste: ${text.slice(0, 120)}`)
      }
      return { ...result, rowCount: result.rows.length }
    },
    release() {
      /* noop */
    },
  } as unknown as PoolClient

  return {
    async connect() {
      return client
    },
    async end() {
      /* noop */
    },
  } as unknown as Pool
}

export interface BindingsOptions {
  readonly jwks: string
  readonly staffPool: Pool
  readonly authPool: Pool
}

export function bindings(options: BindingsOptions): AppBindings {
  return {
    AUTH_ISSUER: ISSUER,
    AUTH_STAFF_AUDIENCE: STAFF_AUDIENCE,
    AUTH_JWKS: options.jwks,
    staffPool: options.staffPool,
    authPool: options.authPool,
  }
}

/** Resolver que devolve uma membership ativa com os cargos informados. */
export function resolverReturning(roles: readonly string[]): FakeQueryHandler {
  return (text) => {
    if (text.includes('app.resolve_staff_context')) {
      return {
        rows: [
          {
            identity_id: '11111111-1111-4111-8111-111111111111',
            membership_id: '22222222-2222-4222-8222-222222222222',
            organization_id: '33333333-3333-4333-8333-333333333333',
            organization_display_name: 'Clínica Sintética A',
            organization_timezone: 'America/Sao_Paulo',
            authorization_version: 1,
            roles: [...roles],
          },
        ],
      }
    }
    return null
  }
}

/** Resolver de token válido sem membership ativa. */
export const resolverEmpty: FakeQueryHandler = (text) =>
  text.includes('app.resolve_staff_context') ? { rows: [] } : null
