/**
 * Cursor opaco de paginação.
 *
 * O cursor carrega o tenant e o hash dos filtros/ordenação, de modo que um
 * cursor emitido para a Org A não pode ser reaproveitado na Org B nem com
 * filtros diferentes — reutilizar um cursor alheio é erro de validação, não
 * uma janela para enumerar dados.
 */
export interface Cursor {
  readonly organizationId: string
  readonly scopeHash: string
  /** Chave de ordenação da última linha da página anterior. */
  readonly after: readonly string[]
}

export class InvalidCursorError extends Error {
  constructor(reason: string) {
    super(`cursor inválido: ${reason}`)
    this.name = 'InvalidCursorError'
  }
}

function toBase64Url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url')
}

function fromBase64Url(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8')
}

export function encodeCursor(cursor: Cursor): string {
  return toBase64Url(
    JSON.stringify({ o: cursor.organizationId, s: cursor.scopeHash, a: cursor.after }),
  )
}

export function decodeCursor(
  raw: string,
  expected: { organizationId: string; scopeHash: string },
): Cursor {
  let parsed: unknown
  try {
    parsed = JSON.parse(fromBase64Url(raw))
  } catch {
    throw new InvalidCursorError('não decodificável')
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new InvalidCursorError('formato inesperado')
  }

  const { o, s, a } = parsed as { o?: unknown; s?: unknown; a?: unknown }

  if (typeof o !== 'string' || typeof s !== 'string' || !Array.isArray(a)) {
    throw new InvalidCursorError('campos ausentes')
  }
  if (!a.every((entry): entry is string => typeof entry === 'string')) {
    throw new InvalidCursorError('chave de ordenação inválida')
  }
  if (o !== expected.organizationId) {
    throw new InvalidCursorError('emitido para outra organização')
  }
  if (s !== expected.scopeHash) {
    throw new InvalidCursorError('filtros ou ordenação divergentes')
  }

  return { organizationId: o, scopeHash: s, after: a }
}
