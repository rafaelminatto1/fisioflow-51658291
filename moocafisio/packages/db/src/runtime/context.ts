/**
 * Contexto de RLS aplicado por transação.
 *
 * Regras que este módulo existe para garantir:
 * - os GUCs são SEMPRE transaction-local (`set_config(..., true)`), então a
 *   devolução da conexão ao pool não deixa contexto residual;
 * - o contexto nunca vem do cliente: quem constrói um `StaffContext` é o
 *   resolver do servidor (`resolveStaffContext`), a partir do token validado;
 * - nenhuma query de domínio roda fora de `withStaffContext`.
 */
import type { PoolClient } from 'pg'

export interface StaffContext {
  readonly identityId: string
  readonly membershipId: string
  readonly organizationId: string
  readonly authorizationVersion: number
  readonly roles: readonly string[]
  readonly requestId: string
}

export interface PatientContext {
  readonly identityId: string
  readonly patientId: string
  readonly organizationId: string
  readonly authorizationVersion: number
  readonly requestId: string
}

const SET_LOCAL = 'SELECT set_config($1, $2, true)'

async function setLocal(client: PoolClient, key: string, value: string): Promise<void> {
  await client.query(SET_LOCAL, [key, value])
}

async function applyStaffGucs(client: PoolClient, context: StaffContext): Promise<void> {
  await setLocal(client, 'app.org_id', context.organizationId)
  await setLocal(client, 'app.identity_id', context.identityId)
  await setLocal(client, 'app.membership_id', context.membershipId)
  await setLocal(client, 'app.authorization_version', String(context.authorizationVersion))
  await setLocal(client, 'app.request_id', context.requestId)
}

async function applyPatientGucs(client: PoolClient, context: PatientContext): Promise<void> {
  await setLocal(client, 'app.org_id', context.organizationId)
  await setLocal(client, 'app.identity_id', context.identityId)
  await setLocal(client, 'app.patient_id', context.patientId)
  await setLocal(client, 'app.authorization_version', String(context.authorizationVersion))
  await setLocal(client, 'app.request_id', context.requestId)
}

async function runInTransaction<T>(
  client: PoolClient,
  apply: (client: PoolClient) => Promise<void>,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  await client.query('BEGIN')
  try {
    await apply(client)
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
}

export function withStaffContext<T>(
  client: PoolClient,
  context: StaffContext,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return runInTransaction(client, (c) => applyStaffGucs(c, context), work)
}

export function withPatientContext<T>(
  client: PoolClient,
  context: PatientContext,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return runInTransaction(client, (c) => applyPatientGucs(c, context), work)
}
