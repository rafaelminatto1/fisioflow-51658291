import type { PoolClient } from 'pg'

export type PatientStatus = 'active' | 'inactive' | 'deceased'

export interface PatientSummary {
  readonly id: string
  readonly displayName: string
  readonly preferredName: string | null
  readonly status: PatientStatus
  readonly version: number
}

export interface PatientDetail extends PatientSummary {
  readonly birthDate: string | null
  readonly phone: string | null
  readonly email: string | null
}

export interface ListPatientsParams {
  readonly limit: number
  /** Chave da última linha da página anterior: [full_name, id]. */
  readonly after?: readonly [string, string]
  readonly query?: string
  readonly status?: PatientStatus
}

export interface PatientPage {
  readonly items: readonly PatientSummary[]
  readonly hasMore: boolean
  readonly lastKey: readonly [string, string] | null
}

interface PatientRow {
  id: string
  full_name: string
  preferred_name: string | null
  status: PatientStatus
  version: number
  birth_date: string | null
  phone_e164: string | null
  email_normalized: string | null
}

/**
 * Lista pacientes da organização do contexto. Nenhum filtro por
 * `organization_id` aparece no SQL: a policy `patients_staff_tenant_read` é a
 * fronteira, e o teste de isolamento prova isso na conexão NOBYPASSRLS.
 *
 * Ordenação (full_name, id) casa com `patients_org_status_name_idx`.
 */
export async function listPatients(
  client: PoolClient,
  params: ListPatientsParams,
): Promise<PatientPage> {
  const values: unknown[] = []
  const where: string[] = []

  if (params.status !== undefined) {
    values.push(params.status)
    where.push(`status = $${values.length}`)
  }
  if (params.query !== undefined) {
    values.push(`%${params.query}%`)
    where.push(`full_name ILIKE $${values.length}`)
  }
  if (params.after !== undefined) {
    values.push(params.after[0], params.after[1])
    where.push(`(full_name, id) > ($${values.length - 1}, $${values.length}::uuid)`)
  }

  // limit + 1 detecta a próxima página sem um COUNT separado.
  values.push(params.limit + 1)

  const result = await client.query<PatientRow>(
    `SELECT id, full_name, preferred_name, status, version,
            birth_date, phone_e164, email_normalized
       FROM app.patients
      ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY full_name, id
      LIMIT $${values.length}`,
    values,
  )

  const hasMore = result.rows.length > params.limit
  const rows = hasMore ? result.rows.slice(0, params.limit) : result.rows
  const last = rows[rows.length - 1]

  return {
    items: rows.map(toSummary),
    hasMore,
    lastKey: last === undefined ? null : [last.full_name, last.id],
  }
}

/**
 * Retorna `null` quando o paciente não existe OU pertence a outro tenant — a
 * API responde 404 nos dois casos, para não confirmar a existência de um ID
 * alheio (anti-enumeração).
 */
export async function getPatientById(
  client: PoolClient,
  patientId: string,
): Promise<PatientDetail | null> {
  const result = await client.query<PatientRow>(
    `SELECT id, full_name, preferred_name, status, version,
            birth_date, phone_e164, email_normalized
       FROM app.patients
      WHERE id = $1::uuid`,
    [patientId],
  )

  const row = result.rows[0]
  if (row === undefined) {
    return null
  }

  return {
    ...toSummary(row),
    birthDate: row.birth_date,
    phone: row.phone_e164,
    email: row.email_normalized,
  }
}

function toSummary(row: PatientRow): PatientSummary {
  return {
    id: row.id,
    displayName: row.full_name,
    preferredName: row.preferred_name,
    status: row.status,
    version: row.version,
  }
}
