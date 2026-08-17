import type { PoolClient } from 'pg'

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'attended'
  | 'no_show'
  | 'cancelled'

export interface AppointmentSummary {
  readonly id: string
  readonly startsAt: string
  readonly endsAt: string
  readonly status: AppointmentStatus
  readonly patient: { readonly id: string; readonly displayName: string }
  readonly professional: { readonly membershipId: string; readonly displayName: string }
  readonly version: number
}

export interface ListAppointmentsParams {
  readonly from: Date
  readonly to: Date
  readonly limit: number
  /** Chave da última linha da página anterior: [starts_at ISO, id]. */
  readonly after?: readonly [string, string]
  readonly status?: AppointmentStatus
}

export interface AppointmentPage {
  readonly items: readonly AppointmentSummary[]
  readonly hasMore: boolean
  readonly lastKey: readonly [string, string] | null
}

interface AppointmentRow {
  id: string
  starts_at: Date
  ends_at: Date
  status: AppointmentStatus
  version: number
  patient_id: string
  patient_display_name: string
  professional_membership_id: string
  professional_display_name: string
}

/**
 * Agenda da clínica inteira na janela [from, to) — DEC-022.
 *
 * Sem filtro por `organization_id` e sem filtro por profissional: a policy
 * `appointments_staff_tenant_read` delimita o tenant, e todo staff ativo vê a
 * agenda completa da clínica. Nenhuma coluna de valor ou pagamento é
 * selecionada aqui; a tabela sequer as possui (DEC-020).
 *
 * O join com memberships/identities respeita as policies de cada tabela: a
 * identity do profissional só é legível pelo próprio staff, então o nome vem de
 * uma view/join lateral restrito — ver nota abaixo.
 */
export async function listAppointments(
  client: PoolClient,
  params: ListAppointmentsParams,
): Promise<AppointmentPage> {
  const values: unknown[] = [params.from, params.to]
  const where: string[] = ['appointment.starts_at >= $1', 'appointment.starts_at < $2']

  if (params.status !== undefined) {
    values.push(params.status)
    where.push(`appointment.status = $${values.length}`)
  }
  if (params.after !== undefined) {
    values.push(params.after[0], params.after[1])
    where.push(
      `(appointment.starts_at, appointment.id) > ($${values.length - 1}::timestamptz, $${values.length}::uuid)`,
    )
  }

  values.push(params.limit + 1)

  const result = await client.query<AppointmentRow>(
    `SELECT appointment.id,
            appointment.starts_at,
            appointment.ends_at,
            appointment.status,
            appointment.version,
            appointment.patient_id,
            patient.full_name AS patient_display_name,
            appointment.professional_membership_id,
            app.professional_display_name(appointment.professional_membership_id) AS professional_display_name
       FROM app.appointments appointment
       JOIN app.patients patient
         ON patient.organization_id = appointment.organization_id
        AND patient.id = appointment.patient_id
      WHERE ${where.join(' AND ')}
      ORDER BY appointment.starts_at, appointment.id
      LIMIT $${values.length}`,
    values,
  )

  const hasMore = result.rows.length > params.limit
  const rows = hasMore ? result.rows.slice(0, params.limit) : result.rows
  const last = rows[rows.length - 1]

  return {
    items: rows.map(
      (row): AppointmentSummary => ({
        id: row.id,
        startsAt: row.starts_at.toISOString(),
        endsAt: row.ends_at.toISOString(),
        status: row.status,
        version: row.version,
        patient: { id: row.patient_id, displayName: row.patient_display_name },
        professional: {
          membershipId: row.professional_membership_id,
          displayName: row.professional_display_name,
        },
      }),
    ),
    hasMore,
    lastKey: last === undefined ? null : [last.starts_at.toISOString(), last.id],
  }
}
