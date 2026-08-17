import { Pool } from 'pg'

export interface RuntimePoolConfig {
  /** Connection string do login de runtime. NUNCA de owner nem de migrator. */
  readonly connectionString: string
  readonly max?: number
  readonly statementTimeoutMs?: number
}

/**
 * Pool do runtime da API. A connection string precisa apontar para um login
 * NOBYPASSRLS (fisioflow_staff_login / fisioflow_patient_login); usar owner ou
 * migrator aqui invalidaria toda a prova de isolamento.
 */
export function createRuntimePool(config: RuntimePoolConfig): Pool {
  const pool = new Pool({
    connectionString: config.connectionString,
    max: config.max ?? 5,
    statement_timeout: config.statementTimeoutMs ?? 5_000,
    idle_in_transaction_session_timeout: 10_000,
  })

  return pool
}
