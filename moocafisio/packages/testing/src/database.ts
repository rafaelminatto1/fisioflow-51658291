import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { Client, Pool } from 'pg'

import { APPOINTMENTS, ISSUER, ORGANIZATIONS, PATIENTS, STAFF } from './fixtures.js'

const MIGRATIONS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'db',
  'migrations',
)

export interface TestDatabase {
  /** Pool do login de STAFF (NOBYPASSRLS). É com ele que a prova de RLS roda. */
  readonly staffPool: Pool
  /** Pool do login de auth resolver. */
  readonly authPool: Pool
  readonly ids: Readonly<Record<string, string>>
  close(): Promise<void>
}

interface SetupOptions {
  /** URL de owner/migrator: aplica migration e semeia. */
  readonly adminUrl: string
  readonly staffUrl: string
  readonly authUrl: string
}

/**
 * Prepara o banco de teste: aplica a migration com o role de migração e semeia
 * fixtures sintéticas com o role administrativo — porque as policies do
 * primeiro slice são read-only e um runtime não consegue (nem deve) inserir.
 *
 * Os testes de isolamento NUNCA usam `adminUrl`: rodam por `staffPool`, com
 * login NOBYPASSRLS. Teste rodado como owner não prova nada.
 */
export async function setupTestDatabase(options: SetupOptions): Promise<TestDatabase> {
  const admin = new Client({ connectionString: options.adminUrl })
  await admin.connect()

  try {
    await admin.query(await readFile(join(MIGRATIONS_DIR, '0001_foundation.down.sql'), 'utf8'))
  } catch {
    // Primeira execução: não há schema para derrubar.
  }

  await admin.query(await readFile(join(MIGRATIONS_DIR, '0001_foundation.up.sql'), 'utf8'))

  const ids = await seed(admin)
  await admin.end()

  const staffPool = new Pool({ connectionString: options.staffUrl, max: 4 })
  const authPool = new Pool({ connectionString: options.authUrl, max: 2 })

  return {
    staffPool,
    authPool,
    ids,
    async close() {
      await staffPool.end()
      await authPool.end()
    },
  }
}

async function seed(admin: Client): Promise<Record<string, string>> {
  const ids: Record<string, string> = {}

  await admin.query('SET ROLE app_owner')

  for (const organization of ORGANIZATIONS) {
    const result = await admin.query<{ id: string }>(
      'INSERT INTO app.organizations (legal_name, display_name) VALUES ($1, $2) RETURNING id',
      [organization.legalName, organization.displayName],
    )
    ids[organization.key] = result.rows[0]!.id
  }

  for (const staff of STAFF) {
    const identity = await admin.query<{ id: string }>(
      `INSERT INTO app.identities (issuer, subject, kind, display_name)
       VALUES ($1, $2, 'staff', $3) RETURNING id`,
      [ISSUER, staff.subject, staff.displayName],
    )
    ids[`identity_${staff.key}`] = identity.rows[0]!.id

    const membership = await admin.query<{ id: string }>(
      `INSERT INTO app.organization_memberships
         (organization_id, identity_id, status, approved_at, revoked_at)
       VALUES ($1, $2, $3,
               CASE WHEN $3 = 'pending' THEN NULL ELSE now() END,
               CASE WHEN $3 = 'revoked' THEN now() ELSE NULL END)
       RETURNING id`,
      [ids[staff.organization], identity.rows[0]!.id, staff.membershipStatus],
    )
    ids[staff.key] = membership.rows[0]!.id

    for (const role of staff.roles) {
      await admin.query(
        'INSERT INTO app.membership_roles (organization_id, membership_id, role) VALUES ($1, $2, $3)',
        [ids[staff.organization], membership.rows[0]!.id, role],
      )
    }
  }

  for (const patient of PATIENTS) {
    const result = await admin.query<{ id: string }>(
      `INSERT INTO app.patients (organization_id, full_name, phone_e164, email_normalized)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [ids[patient.organization], patient.fullName, patient.phone, patient.email],
    )
    ids[patient.key] = result.rows[0]!.id
  }

  for (const appointment of APPOINTMENTS) {
    const result = await admin.query<{ id: string }>(
      `INSERT INTO app.appointments
         (organization_id, patient_id, professional_membership_id, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        ids[appointment.organization],
        ids[appointment.patient],
        ids[appointment.professional],
        appointment.startsAt,
        appointment.endsAt,
      ],
    )
    ids[appointment.key] = result.rows[0]!.id
  }

  await admin.query('RESET ROLE')
  return ids
}
