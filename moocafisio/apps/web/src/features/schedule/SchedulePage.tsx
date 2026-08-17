import { useEffect, useState } from 'react'

import { apiGet, ApiError } from '../../api/client.js'
import type { AppointmentPage, AppointmentSummary } from '../../api/types.js'
import { useSession } from '../auth/SessionContext.js'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: readonly AppointmentSummary[] }
  | { kind: 'denied' }
  | { kind: 'error' }

function dayWindow(reference: Date): { from: string; to: string } {
  const start = new Date(reference)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

/** Tela que abre logo após o login: agenda da clínica inteira (DEC-022). */
export function SchedulePage() {
  const { token, actor } = useSession()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [day] = useState(() => new Date())

  useEffect(() => {
    if (token === null) {
      return
    }

    const { from, to } = dayWindow(day)
    let cancelled = false

    apiGet<AppointmentPage>(
      `/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      token,
    )
      .then((page) => {
        if (!cancelled) {
          setState({ kind: 'ready', items: page.items })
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
  }, [token, day])

  return (
    <main>
      <h1>Agenda de {actor?.organization.displayName ?? 'hoje'}</h1>

      {state.kind === 'loading' && <p>Carregando a agenda…</p>}
      {state.kind === 'denied' && (
        <p role="alert">Você não tem permissão para ver a agenda.</p>
      )}
      {state.kind === 'error' && (
        <p role="alert">Não foi possível carregar a agenda. Tente novamente.</p>
      )}
      {state.kind === 'ready' && state.items.length === 0 && (
        <p>Nenhum atendimento marcado para hoje.</p>
      )}
      {state.kind === 'ready' && state.items.length > 0 && (
        <table>
          <caption>Atendimentos de hoje na clínica</caption>
          <thead>
            <tr>
              <th scope="col">Horário</th>
              <th scope="col">Paciente</th>
              <th scope="col">Profissional</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {state.items.map((appointment) => (
              <tr key={appointment.id}>
                <td>
                  {new Date(appointment.startsAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </td>
                <td>{appointment.patient.displayName}</td>
                <td>{appointment.professional.displayName}</td>
                <td>{appointment.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}
