import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { apiGet, ApiError } from '../../api/client.js'
import type { PatientPage, PatientSummary } from '../../api/types.js'
import { useSession } from '../auth/SessionContext.js'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: readonly PatientSummary[]; nextCursor: string | null }
  | { kind: 'denied' }
  | { kind: 'error' }

export function PatientListPage() {
  const { token } = useSession()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [cursor, setCursor] = useState<string | null>(null)

  useEffect(() => {
    if (token === null) {
      return
    }

    let cancelled = false
    const suffix = cursor === null ? '' : `?cursor=${encodeURIComponent(cursor)}`

    apiGet<PatientPage>(`/patients${suffix}`, token)
      .then((page) => {
        if (!cancelled) {
          setState({ kind: 'ready', items: page.items, nextCursor: page.page.nextCursor })
        }
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return
        }
        setState(
          caught instanceof ApiError && caught.problem.status === 403
            ? { kind: 'denied' }
            : { kind: 'error' },
        )
      })

    return () => {
      cancelled = true
    }
  }, [token, cursor])

  return (
    <main>
      <h1>Pacientes</h1>

      {state.kind === 'loading' && <p>Carregando pacientes…</p>}
      {state.kind === 'denied' && (
        <p role="alert">Você não tem permissão para ver a lista de pacientes.</p>
      )}
      {state.kind === 'error' && (
        <p role="alert">Não foi possível carregar os pacientes. Tente novamente.</p>
      )}
      {state.kind === 'ready' && state.items.length === 0 && (
        <p>Nenhum paciente cadastrado ainda.</p>
      )}
      {state.kind === 'ready' && state.items.length > 0 && (
        <>
          <ul>
            {state.items.map((patient) => (
              <li key={patient.id}>
                <Link to={`/pacientes/${patient.id}`}>{patient.displayName}</Link>
              </li>
            ))}
          </ul>
          {state.nextCursor !== null && (
            <button type="button" onClick={() => setCursor(state.nextCursor)}>
              Carregar mais
            </button>
          )}
        </>
      )}
    </main>
  )
}
