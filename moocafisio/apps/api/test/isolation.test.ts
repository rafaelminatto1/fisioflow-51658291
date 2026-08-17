/**
 * Prova de isolamento entre organizações.
 *
 * Estes testes rodam por conexão DIRETA com o login de runtime, que é
 * NOBYPASSRLS e não é owner. Rodar como owner não prova nada — é exatamente o
 * bug que a reconstrução existe para não repetir.
 *
 * Exigem um Postgres real. Sem as três URLs abaixo, a suíte é pulada em vez de
 * passar em silêncio:
 *   TEST_DB_ADMIN_URL  — owner/migrator: aplica migration e semeia
 *   TEST_DB_STAFF_URL  — fisioflow_staff_login (NOBYPASSRLS)
 *   TEST_DB_AUTH_URL   — fisioflow_auth_login  (NOBYPASSRLS)
 */
import { listAppointments } from '@moocafisio/db/modules/scheduling'
import { getPatientById, listPatients } from '@moocafisio/db/modules/patients'
import { withStaffContext, type StaffContext } from '@moocafisio/db/runtime'
import { setupTestDatabase, type TestDatabase } from '@moocafisio/testing/database'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const adminUrl = process.env.TEST_DB_ADMIN_URL
const staffUrl = process.env.TEST_DB_STAFF_URL
const authUrl = process.env.TEST_DB_AUTH_URL
const enabled = adminUrl !== undefined && staffUrl !== undefined && authUrl !== undefined

describe.skipIf(!enabled)('isolamento Org A vs Org B (role NOBYPASSRLS)', () => {
  let db: TestDatabase

  beforeAll(async () => {
    db = await setupTestDatabase({
      adminUrl: adminUrl!,
      staffUrl: staffUrl!,
      authUrl: authUrl!,
    })
  }, 60_000)

  afterAll(async () => {
    await db?.close()
  })

  function contextFor(staffKey: string, orgKey: 'org_a' | 'org_b'): StaffContext {
    return {
      identityId: db.ids[`identity_${staffKey}`]!,
      membershipId: db.ids[staffKey]!,
      organizationId: db.ids[orgKey]!,
      authorizationVersion: 1,
      roles: ['clinic_admin'],
      requestId: 'req-isolation-0001',
    }
  }

  it('o login de runtime não é owner nem tem BYPASSRLS', async () => {
    const client = await db.staffPool.connect()
    try {
      const result = await client.query<{
        rolbypassrls: boolean
        rolsuper: boolean
        is_owner: boolean
      }>(
        `SELECT rolbypassrls, rolsuper,
                pg_has_role(current_user, 'app_owner', 'member') AS is_owner
           FROM pg_roles WHERE rolname = current_user`,
      )
      expect(result.rows[0]?.rolbypassrls).toBe(false)
      expect(result.rows[0]?.rolsuper).toBe(false)
      expect(result.rows[0]?.is_owner).toBe(false)
    } finally {
      client.release()
    }
  })

  it('Org A lista apenas os próprios pacientes', async () => {
    const client = await db.staffPool.connect()
    try {
      const page = await withStaffContext(client, contextFor('admin_a', 'org_a'), (tx) =>
        listPatients(tx, { limit: 50 }),
      )
      const names = page.items.map((patient) => patient.displayName)
      expect(names).toContain('Ana Amostra')
      expect(names).not.toContain('Carla Controle')
    } finally {
      client.release()
    }
  })

  it('Org A não lê paciente da Org B nem sabendo o UUID exato', async () => {
    const client = await db.staffPool.connect()
    try {
      const found = await withStaffContext(client, contextFor('admin_a', 'org_a'), (tx) =>
        getPatientById(tx, db.ids.paciente_b1!),
      )
      expect(found).toBeNull()
    } finally {
      client.release()
    }
  })

  it('Org A não vê agendamento da Org B na mesma janela', async () => {
    const client = await db.staffPool.connect()
    try {
      const page = await withStaffContext(client, contextFor('admin_a', 'org_a'), (tx) =>
        listAppointments(tx, {
          from: new Date('2026-09-01T00:00:00Z'),
          to: new Date('2026-09-02T00:00:00Z'),
          limit: 50,
        }),
      )
      const ids = page.items.map((appointment) => appointment.id)
      expect(ids).toContain(db.ids.consulta_a1)
      expect(ids).not.toContain(db.ids.consulta_b1)
    } finally {
      client.release()
    }
  })

  it('SELECT cru na tabela, sem passar pelo módulo, também não atravessa o tenant', async () => {
    const client = await db.staffPool.connect()
    try {
      const rows = await withStaffContext(client, contextFor('admin_a', 'org_a'), async (tx) => {
        const result = await tx.query<{ count: string }>(
          'SELECT count(*)::text AS count FROM app.patients WHERE organization_id = $1',
          [db.ids.org_b],
        )
        return result.rows[0]?.count
      })
      expect(rows).toBe('0')
    } finally {
      client.release()
    }
  })

  it('membership revogada não enxerga nada, mesmo com GUCs preenchidos', async () => {
    const client = await db.staffPool.connect()
    try {
      const page = await withStaffContext(
        client,
        { ...contextFor('revogado_a', 'org_a'), roles: ['reception'] },
        (tx) => listPatients(tx, { limit: 50 }),
      )
      expect(page.items).toHaveLength(0)
    } finally {
      client.release()
    }
  })

  it('authorization_version antiga invalida o contexto', async () => {
    const client = await db.staffPool.connect()
    try {
      const page = await withStaffContext(
        client,
        { ...contextFor('admin_a', 'org_a'), authorizationVersion: 999 },
        (tx) => listPatients(tx, { limit: 50 }),
      )
      expect(page.items).toHaveLength(0)
    } finally {
      client.release()
    }
  })

  it('requisição sem contexto não lê nada e não herda GUC da anterior', async () => {
    const client = await db.staffPool.connect()
    try {
      // Mesma conexão que acabou de servir um contexto válido.
      await withStaffContext(client, contextFor('admin_a', 'org_a'), (tx) =>
        listPatients(tx, { limit: 1 }),
      )

      const leaked = await client.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM app.patients',
      )
      expect(leaked.rows[0]?.count).toBe('0')

      const guc = await client.query<{ value: string | null }>(
        "SELECT current_setting('app.org_id', true) AS value",
      )
      expect(guc.rows[0]?.value ?? '').toBe('')
    } finally {
      client.release()
    }
  })

  it('GUC não sobrevive a uma transação que deu rollback', async () => {
    const client = await db.staffPool.connect()
    try {
      await expect(
        withStaffContext(client, contextFor('admin_a', 'org_a'), async () => {
          throw new Error('falha proposital')
        }),
      ).rejects.toThrow('falha proposital')

      const guc = await client.query<{ value: string | null }>(
        "SELECT current_setting('app.org_id', true) AS value",
      )
      expect(guc.rows[0]?.value ?? '').toBe('')
    } finally {
      client.release()
    }
  })
})
