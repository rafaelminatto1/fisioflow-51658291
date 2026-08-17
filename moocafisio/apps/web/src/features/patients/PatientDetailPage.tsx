import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

import { apiGet, ApiError } from '../../api/client.js'
import type { PatientDetail } from '../../api/types.js'
import { useSession } from '../auth/SessionContext.js'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; patient: PatientDetail }
  | { kind: 'missing' }
  | { kind: 'denied' }
  | { kind: 'error' }

/** Detalhe somente leitura. Nenhuma escrita existe no primeiro slice. */
export function PatientDetailPage() {
  const { token } = useSession()
  const { patientId } = useParams<{ patientId: string }>()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  useEffect(() => {
    if (token === null || patientId === undefined) {
      return
    }

    let cancelled = false

    apiGet<PatientDetail>(`/patients/${patientId}`, token)
      .then((patient) => {
        if (!cancelled) {
          setState({ kind: 'ready', patient })
        }
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return
        }
        if (caught instanceof ApiError) {
          setState(
            caught.problem.status === 404
              ? { kind: 'missing' }
              : caught.problem.status === 403
                ? { kind: 'denied' }
                : { kind: 'error' },
          )
          return
        }
        setState({ kind: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [token, patientId])

  if (state.kind === 'loading') {
    return <main><p>Carregando paciente…</p></main>
  }
  if (state.kind === 'missing') {
    return <main><p role="alert">Paciente não encontrado.</p></main>
  }
  if (state.kind === 'denied') {
    return <main><p role="alert">Você não tem permissão para ver este paciente.</p></main>
  }
  if (state.kind === 'error') {
    return <main><p role="alert">Não foi possível carregar o paciente.</p></main>
  }

  const { patient } = state

  return (
    <main>
      <h1>{patient.displayName}</h1>
      <dl>
        <dt>Nome preferido</dt>
        <dd>{patient.preferredName ?? '—'}</dd>
        <dt>Situação</dt>
        <dd>{patient.status}</dd>
        <dt>Nascimento</dt>
        <dd>
          {patient.birthDate === null
            ? '—'
            : new Date(patient.birthDate).toLocaleDateString('pt-BR')}
        </dd>
        <dt>Telefone</dt>
        <dd>{patient.contact.phone ?? '—'}</dd>
        <dt>E-mail</dt>
        <dd>{patient.contact.email ?? '—'}</dd>
      </dl>
    </main>
  )
}
