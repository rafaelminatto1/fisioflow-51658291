import type { Context } from 'hono'

/** RFC 7807 — todo erro da API sai neste formato, com traceId. */
export interface Problem {
  type: string
  title: string
  status: number
  code: string
  traceId: string
  detail?: string
}

const TITLES: Record<number, string> = {
  400: 'Requisição inválida',
  401: 'Sessão ausente ou inválida',
  403: 'Membership ou permission insuficiente',
  404: 'Recurso inexistente ou fora do escopo visível',
  409: 'Conflito',
  503: 'Dependência crítica indisponível',
}

export function problem(
  c: Context,
  status: number,
  code: string,
  detail?: string,
): Response {
  const body: Problem = {
    type: `https://moocafisio.invalid/problems/${code}`,
    title: TITLES[status] ?? 'Erro',
    status,
    code,
    traceId: c.get('requestId'),
    ...(detail === undefined ? {} : { detail }),
  }

  return c.json(body, status as 400, {
    'Content-Type': 'application/problem+json',
    'Cache-Control': 'private, no-store',
  })
}

/**
 * Recurso de outro tenant responde 404, igual a inexistente: confirmar a
 * existência de um ID alheio já é vazamento (anti-enumeração).
 */
export function notFound(c: Context, code = 'resource_not_found'): Response {
  return problem(c, 404, code)
}

export function forbidden(c: Context, code = 'permission_denied'): Response {
  return problem(c, 403, code)
}

export function unauthorized(c: Context, code = 'unauthenticated'): Response {
  return problem(c, 401, code)
}

export function badRequest(c: Context, code: string, detail?: string): Response {
  return problem(c, 400, code, detail)
}
