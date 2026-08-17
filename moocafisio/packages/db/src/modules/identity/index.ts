import type { PoolClient } from 'pg'

export interface ResolvedStaffContext {
  readonly identityId: string
  readonly membershipId: string
  readonly organizationId: string
  readonly organizationDisplayName: string
  readonly organizationTimezone: string
  readonly authorizationVersion: number
  readonly roles: readonly string[]
}

interface ResolveStaffContextRow {
  identity_id: string
  membership_id: string
  organization_id: string
  organization_display_name: string
  organization_timezone: string
  authorization_version: number
  roles: string[]
}

/**
 * DEC-022/DEC-031: o servidor resolve a membership ativa a partir do subject
 * autenticado. O cliente nunca envia organizationId nem membershipId.
 *
 * Roda no login `fisioflow_auth_login`, único com EXECUTE em
 * `app.resolve_staff_context`, e fora de qualquer contexto de RLS já aberto.
 *
 * Sem membership ativa → `null`, que a API traduz em 403. Nunca organização
 * default, nunca role viewer.
 */
export async function resolveStaffContext(
  client: PoolClient,
  issuer: string,
  subject: string,
): Promise<ResolvedStaffContext | null> {
  const result = await client.query<ResolveStaffContextRow>(
    `SELECT identity_id, membership_id, organization_id, organization_display_name,
            organization_timezone, authorization_version, roles
       FROM app.resolve_staff_context($1, $2)`,
    [issuer, subject],
  )

  const row = result.rows[0]
  if (row === undefined) {
    return null
  }

  // Uma clínica única: mais de uma membership ativa é violação de invariante,
  // não um menu de escolha para o usuário.
  if (result.rows.length > 1) {
    throw new Error('multiple_active_memberships')
  }

  return {
    identityId: row.identity_id,
    membershipId: row.membership_id,
    organizationId: row.organization_id,
    organizationDisplayName: row.organization_display_name,
    organizationTimezone: row.organization_timezone,
    authorizationVersion: row.authorization_version,
    roles: row.roles,
  }
}
