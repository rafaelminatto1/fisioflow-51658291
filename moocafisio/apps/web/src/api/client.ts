export interface Problem {
  readonly title: string
  readonly status: number
  readonly code: string
  readonly traceId: string
}

export class ApiError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.title)
    this.name = 'ApiError'
  }
}

/**
 * Cliente HTTP do web. Não sabe o que é organização: nenhum organizationId sai
 * daqui, porque quem resolve o tenant é o servidor (DEC-022).
 */
export async function apiGet<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'same-origin',
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as Problem | null
    throw new ApiError(
      body ?? {
        title: 'Falha inesperada',
        status: response.status,
        code: 'unknown',
        traceId: '',
      },
    )
  }

  return (await response.json()) as T
}
