import { Hono } from 'hono'

import { requirePermission } from '../../middleware/context.js'
import type { AppEnv } from '../../types.js'

export const identityRoutes = new Hono<AppEnv>()

identityRoutes.get('/me', requirePermission('actor.context.read'), (c) => {
  const staff = c.get('staff')

  return c.json(
    {
      identityId: staff.identityId,
      organization: {
        id: staff.organizationId,
        displayName: staff.organizationDisplayName,
        timezone: staff.organizationTimezone,
      },
      membership: {
        id: staff.membershipId,
        status: 'active' as const,
        roles: staff.roles,
        authorizationVersion: staff.authorizationVersion,
      },
      permissions: [...c.get('permissions')].sort(),
    },
    200,
    { 'Cache-Control': 'private, no-store' },
  )
})
