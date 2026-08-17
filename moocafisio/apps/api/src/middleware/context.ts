import type { MiddlewareHandler } from 'hono'

import { resolveStaffContext } from '@moocafisio/db/modules/identity'
import { permissionsForRoles, type Permission } from '@moocafisio/permissions'

import { forbidden, unauthorized } from '../http/problem.js'
import type { AppEnv } from '../types.js'
import { verifyStaffToken } from './token.js'

/**
 * Estabelece o contexto autorizado da requisição.
 *
 * Ordem obrigatória, e nesta ordem:
 *  1. valida issuer/audience/assinatura do token;
 *  2. resolve a membership ATIVA no servidor (DEC-022) — o cliente não envia
 *     organizationId nem membershipId, e se enviar é ignorado;
 *  3. deriva permissions dos cargos;
 *  4. só então as rotas podem abrir transação com os GUCs de RLS.
 *
 * Token válido sem membership ativa → 403. Nunca organização default, nunca
 * role viewer, nunca acesso parcial.
 */
export const staffContext: MiddlewareHandler<AppEnv> = async (c, next) => {
  const header = c.req.header('Authorization')
  if (header === undefined || !header.startsWith('Bearer ')) {
    return unauthorized(c)
  }

  const claims = await verifyStaffToken(header.slice('Bearer '.length), {
    issuer: c.env.AUTH_ISSUER,
    audience: c.env.AUTH_STAFF_AUDIENCE,
    jwks: c.env.AUTH_JWKS,
  })
  if (claims === null) {
    return unauthorized(c, 'invalid_token')
  }

  const authClient = await c.env.authPool.connect()
  let resolved
  try {
    resolved = await resolveStaffContext(authClient, claims.issuer, claims.subject)
  } finally {
    authClient.release()
  }

  if (resolved === null) {
    return forbidden(c, 'no_active_membership')
  }

  const permissions = permissionsForRoles(resolved.roles)
  if (permissions.size === 0) {
    return forbidden(c, 'no_effective_permissions')
  }

  c.set('staff', {
    identityId: resolved.identityId,
    membershipId: resolved.membershipId,
    organizationId: resolved.organizationId,
    organizationDisplayName: resolved.organizationDisplayName,
    organizationTimezone: resolved.organizationTimezone,
    authorizationVersion: resolved.authorizationVersion,
    roles: resolved.roles,
    requestId: c.get('requestId'),
  })
  c.set('permissions', permissions)

  await next()
  return undefined
}

/** Autorização é server-side por permission concreta, não por nome de cargo. */
export function requirePermission(permission: Permission): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!c.get('permissions').has(permission)) {
      return forbidden(c)
    }
    await next()
    return undefined
  }
}
