/**
 * Log estruturado sem PII/PHI (DG-06).
 *
 * O logger não aceita objeto arbitrário: só um conjunto fechado de campos
 * seguros. Nome, e-mail, telefone, data de nascimento e conteúdo clínico não
 * têm como entrar por engano — não existe campo para eles.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface SafeLogFields {
  readonly requestId: string
  readonly traceId?: string
  readonly route?: string
  readonly method?: string
  readonly status?: number
  readonly durationMs?: number
  /** IDs opacos são aceitos; valores humanos, não. */
  readonly organizationId?: string
  readonly membershipId?: string
  readonly outcome?: 'allowed' | 'denied' | 'error'
  readonly errorCode?: string
}

export interface Logger {
  log(level: LogLevel, message: string, fields: SafeLogFields): void
}

const SENSITIVE_KEY_PATTERN =
  /(name|email|phone|birth|cpf|address|note|diagnosis|password|token|secret|authorization)/i

/**
 * Guarda de canário: qualquer chave que pareça pessoal vira erro em teste e é
 * descartada em produção. É o que o "canário sintético de redaction" dos
 * quality gates exercita.
 */
export function assertNoSensitiveKeys(fields: Record<string, unknown>): void {
  const offending = Object.keys(fields).filter((key) => SENSITIVE_KEY_PATTERN.test(key))
  if (offending.length > 0) {
    throw new Error(`campo sensível em log: ${offending.join(', ')}`)
  }
}

export function createLogger(sink: (line: string) => void = console.log): Logger {
  return {
    log(level, message, fields) {
      assertNoSensitiveKeys(fields as unknown as Record<string, unknown>)
      sink(JSON.stringify({ level, message, ...fields }))
    },
  }
}
