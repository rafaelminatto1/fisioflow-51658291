import type { PoolClient } from 'pg'

export interface OrganizationSummary {
  readonly id: string
  readonly displayName: string
  readonly timezone: string
}

interface OrganizationRow {
  id: string
  display_name: string
  timezone: string
}

/**
 * Retorna a organização do contexto atual. Sem WHERE por organização: a policy
 * `organizations_staff_read` já restringe a linha a `app.current_org_id()`.
 */
export async function getCurrentOrganization(
  client: PoolClient,
): Promise<OrganizationSummary | null> {
  const result = await client.query<OrganizationRow>(
    'SELECT id, display_name, timezone FROM app.organizations',
  )

  const row = result.rows[0]
  return row === undefined
    ? null
    : { id: row.id, displayName: row.display_name, timezone: row.timezone }
}
