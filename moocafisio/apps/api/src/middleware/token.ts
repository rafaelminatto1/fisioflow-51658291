/**
 * Verificação do token de staff emitido pelo Better Auth (DEC-008).
 *
 * O que este módulo garante: issuer e audience conferidos ANTES de qualquer
 * consulta ao banco, e assinatura validada contra a JWKS. `sub` só vira
 * identidade depois disso; nada em `claims` autoriza organização — quem resolve
 * o tenant é `resolveStaffContext`, no servidor.
 *
 * A audience de staff é separada da de paciente: um token de paciente
 * apresentado aqui falha na checagem de audience, não vira staff.
 */

export interface StaffTokenClaims {
  readonly issuer: string
  readonly subject: string
}

export interface VerifyOptions {
  readonly issuer: string
  readonly audience: string
  /** JWKS em JSON, servida pelo Worker de auth. */
  readonly jwks: string
}

interface JwtPayload {
  iss?: unknown
  sub?: unknown
  aud?: unknown
  exp?: unknown
  nbf?: unknown
}

function decodeSegment(segment: string): unknown {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  return JSON.parse(atob(padded)) as unknown
}

function audienceMatches(aud: unknown, expected: string): boolean {
  return Array.isArray(aud) ? aud.includes(expected) : aud === expected
}

export async function verifyStaffToken(
  token: string,
  options: VerifyOptions,
): Promise<StaffTokenClaims | null> {
  const parts = token.split('.')
  if (parts.length !== 3) {
    return null
  }
  const [headerSegment, payloadSegment, signatureSegment] = parts as [string, string, string]

  let header: { alg?: unknown; kid?: unknown }
  let payload: JwtPayload
  try {
    header = decodeSegment(headerSegment) as { alg?: unknown; kid?: unknown }
    payload = decodeSegment(payloadSegment) as JwtPayload
  } catch {
    return null
  }

  if (header.alg !== 'RS256' && header.alg !== 'ES256') {
    return null
  }

  const key = await importMatchingKey(options.jwks, header.kid, header.alg)
  if (key === null) {
    return null
  }

  const signature = base64UrlToBytes(signatureSegment)
  const data = new TextEncoder().encode(`${headerSegment}.${payloadSegment}`)
  const algorithm =
    header.alg === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5' }
      : { name: 'ECDSA', hash: 'SHA-256' }

  const signatureIsValid = await crypto.subtle.verify(algorithm, key, signature, data)
  if (!signatureIsValid) {
    return null
  }

  const now = Math.floor(Date.now() / 1000)
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    return null
  }
  if (typeof payload.nbf === 'number' && payload.nbf > now) {
    return null
  }
  if (payload.iss !== options.issuer) {
    return null
  }
  if (!audienceMatches(payload.aud, options.audience)) {
    return null
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    return null
  }

  return { issuer: options.issuer, subject: payload.sub }
}

function base64UrlToBytes(segment: string): Uint8Array {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

async function importMatchingKey(
  jwks: string,
  kid: unknown,
  alg: 'RS256' | 'ES256',
): Promise<CryptoKey | null> {
  let keys: (JsonWebKey & { kid?: string })[]
  try {
    keys = (JSON.parse(jwks) as { keys?: (JsonWebKey & { kid?: string })[] }).keys ?? []
  } catch {
    return null
  }

  const jwk = keys.find((candidate) => (kid === undefined ? true : candidate.kid === kid))
  if (jwk === undefined) {
    return null
  }

  const algorithm =
    alg === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' }

  try {
    return await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify'])
  } catch {
    return null
  }
}
