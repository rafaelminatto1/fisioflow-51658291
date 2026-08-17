/**
 * Hash determinístico dos filtros/ordenação de uma listagem.
 *
 * Vai dentro do cursor: se o cliente muda o filtro e reusa o cursor antigo, o
 * hash não bate e a requisição falha, em vez de paginar sobre um conjunto
 * diferente do que o cursor foi emitido para percorrer.
 */
export function scopeHash(scope: Record<string, unknown>): string {
  const normalized = Object.keys(scope)
    .sort()
    .filter((key) => scope[key] !== undefined)
    .map((key) => `${key}=${String(scope[key])}`)
    .join('&')

  let hash = 2166136261
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}
