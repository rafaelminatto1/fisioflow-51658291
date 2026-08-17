import type { Pool } from 'pg'

import type { Permission } from '@moocafisio/permissions'

export interface StaffRequestContext {
  readonly identityId: string
  readonly membershipId: string
  readonly organizationId: string
  readonly organizationDisplayName: string
  readonly organizationTimezone: string
  readonly authorizationVersion: number
  readonly roles: readonly string[]
  readonly requestId: string
}

export interface AppBindings {
  readonly AUTH_ISSUER: string
  readonly AUTH_STAFF_AUDIENCE: string
  readonly AUTH_JWKS: string
  /** Pool do login de staff (NOBYPASSRLS). */
  readonly staffPool: Pool
  /** Pool do login de auth resolver (NOBYPASSRLS, EXECUTE no resolver). */
  readonly authPool: Pool
}

export interface AppVariables {
  requestId: string
  staff: StaffRequestContext
  permissions: ReadonlySet<Permission>
}

export interface AppEnv {
  Bindings: AppBindings
  Variables: AppVariables
}
