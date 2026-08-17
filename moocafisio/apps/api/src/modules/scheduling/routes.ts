import { Hono } from 'hono'

import {
  listAppointments,
  type AppointmentStatus,
} from '@moocafisio/db/modules/scheduling'
import { decodeCursor, encodeCursor, withStaffContext } from '@moocafisio/db/runtime'

import { badRequest } from '../../http/problem.js'
import { scopeHash } from '../../http/scope.js'
import { requirePermission } from '../../middleware/context.js'
import type { AppEnv } from '../../types.js'

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 100
const MAX_WINDOW_DAYS = 62
const STATUSES: readonly AppointmentStatus[] = [
  'scheduled',
  'confirmed',
  'attended',
  'no_show',
  'cancelled',
]

export const schedulingRoutes = new Hono<AppEnv>()

/** Agenda da clínica inteira (DEC-022): sem filtro por profissional. */
schedulingRoutes.get('/appointments', requirePermission('schedule.read'), async (c) => {
  const staff = c.get('staff')

  const fromParam = c.req.query('from')
  const toParam = c.req.query('to')
  if (fromParam === undefined || toParam === undefined) {
    return badRequest(c, 'window_required', 'from e to são obrigatórios')
  }

  const from = new Date(fromParam)
  const to = new Date(toParam)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return badRequest(c, 'invalid_window')
  }
  if (to <= from) {
    return badRequest(c, 'invalid_window', 'to deve ser posterior a from')
  }
  // Janela limitada no servidor: sem isso, um from=1970 varre a agenda inteira.
  if (to.getTime() - from.getTime() > MAX_WINDOW_DAYS * 86_400_000) {
    return badRequest(c, 'window_too_large', `janela máxima de ${MAX_WINDOW_DAYS} dias`)
  }

  const limitParam = c.req.query('limit')
  const limit = limitParam === undefined ? DEFAULT_LIMIT : Number(limitParam)
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return badRequest(c, 'invalid_limit', `limit deve estar entre 1 e ${MAX_LIMIT}`)
  }

  const status = c.req.query('status')
  if (status !== undefined && !STATUSES.includes(status as AppointmentStatus)) {
    return badRequest(c, 'invalid_status')
  }

  const scope = scopeHash({
    resource: 'appointments',
    from: from.toISOString(),
    to: to.toISOString(),
    status,
    limit,
  })

  const rawCursor = c.req.query('cursor')
  let after: readonly [string, string] | undefined
  if (rawCursor !== undefined) {
    try {
      const cursor = decodeCursor(rawCursor, {
        organizationId: staff.organizationId,
        scopeHash: scope,
      })
      const [startsAt, id] = cursor.after
      if (startsAt === undefined || id === undefined) {
        return badRequest(c, 'invalid_cursor')
      }
      after = [startsAt, id]
    } catch {
      return badRequest(c, 'invalid_cursor')
    }
  }

  const client = await c.env.staffPool.connect()
  try {
    const page = await withStaffContext(client, staff, (tx) =>
      listAppointments(tx, {
        from,
        to,
        limit,
        ...(after === undefined ? {} : { after }),
        ...(status === undefined ? {} : { status: status as AppointmentStatus }),
      }),
    )

    return c.json(
      {
        items: page.items,
        page: {
          hasMore: page.hasMore,
          nextCursor:
            page.hasMore && page.lastKey !== null
              ? encodeCursor({
                  organizationId: staff.organizationId,
                  scopeHash: scope,
                  after: page.lastKey,
                })
              : null,
        },
      },
      200,
      { 'Cache-Control': 'private, no-store' },
    )
  } finally {
    client.release()
  }
})
