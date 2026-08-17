import { Hono } from 'hono'

import { getPatientById, listPatients, type PatientStatus } from '@moocafisio/db/modules/patients'
import { decodeCursor, encodeCursor, withStaffContext } from '@moocafisio/db/runtime'

import { badRequest, notFound } from '../../http/problem.js'
import { requirePermission } from '../../middleware/context.js'
import { scopeHash } from '../../http/scope.js'
import type { AppEnv } from '../../types.js'

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 100
const PATIENT_STATUSES: readonly PatientStatus[] = ['active', 'inactive', 'deceased']

export const patientRoutes = new Hono<AppEnv>()

patientRoutes.get('/patients', requirePermission('patient.directory.read'), async (c) => {
  const staff = c.get('staff')

  const limitParam = c.req.query('limit')
  const limit = limitParam === undefined ? DEFAULT_LIMIT : Number(limitParam)
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return badRequest(c, 'invalid_limit', `limit deve estar entre 1 e ${MAX_LIMIT}`)
  }

  const status = c.req.query('status')
  if (status !== undefined && !PATIENT_STATUSES.includes(status as PatientStatus)) {
    return badRequest(c, 'invalid_status')
  }

  const query = c.req.query('query')
  if (query !== undefined && (query.length < 2 || query.length > 100)) {
    return badRequest(c, 'invalid_query')
  }

  const scope = scopeHash({ resource: 'patients', status, query, limit })
  const rawCursor = c.req.query('cursor')

  let after: readonly [string, string] | undefined
  if (rawCursor !== undefined) {
    try {
      const cursor = decodeCursor(rawCursor, {
        organizationId: staff.organizationId,
        scopeHash: scope,
      })
      const [name, id] = cursor.after
      if (name === undefined || id === undefined) {
        return badRequest(c, 'invalid_cursor')
      }
      after = [name, id]
    } catch {
      return badRequest(c, 'invalid_cursor')
    }
  }

  const client = await c.env.staffPool.connect()
  try {
    const page = await withStaffContext(client, staff, (tx) =>
      listPatients(tx, {
        limit,
        ...(after === undefined ? {} : { after }),
        ...(query === undefined ? {} : { query }),
        ...(status === undefined ? {} : { status: status as PatientStatus }),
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

patientRoutes.get(
  '/patients/:patientId',
  requirePermission('patient.demographics.read'),
  async (c) => {
    const staff = c.get('staff')
    const patientId = c.req.param('patientId')

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(patientId)) {
      // ID malformado também é 404: 400 aqui já diferenciaria "existe" de "não existe".
      return notFound(c)
    }

    const client = await c.env.staffPool.connect()
    try {
      const patient = await withStaffContext(client, staff, async (tx) => {
        const found = await getPatientById(tx, patientId)
        // Auditoria de acesso clínico é append-only e acontece na mesma
        // transação da leitura, inclusive quando o acesso é negado.
        await tx.query('SELECT app.record_staff_audit($1, $2, $3, $4, $5)', [
          'patient.detail.read',
          'patient',
          patientId,
          found === null ? null : patientId,
          found === null ? 'denied' : 'allowed',
        ])
        return found
      })

      if (patient === null) {
        return notFound(c)
      }

      const canSeeContact = c.get('permissions').has('patient.contact.read')

      return c.json(
        {
          id: patient.id,
          displayName: patient.displayName,
          preferredName: patient.preferredName,
          status: patient.status,
          version: patient.version,
          birthDate: patient.birthDate,
          contact: {
            phone: canSeeContact ? patient.phone : null,
            email: canSeeContact ? patient.email : null,
          },
        },
        200,
        {
          'Cache-Control': 'private, no-store',
          ETag: `W/"${patient.id}-${patient.version}"`,
        },
      )
    } finally {
      client.release()
    }
  },
)
