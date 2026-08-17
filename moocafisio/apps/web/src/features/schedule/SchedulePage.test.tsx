import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { App } from '../../App.js'
import { SessionProvider, useSession } from '../auth/SessionContext.js'
import type { CurrentActor } from '../../api/types.js'

const ACTOR: CurrentActor = {
  identityId: '11111111-1111-4111-8111-111111111111',
  organization: {
    id: '33333333-3333-4333-8333-333333333333',
    displayName: 'Clínica Sintética A',
    timezone: 'America/Sao_Paulo',
  },
  membership: {
    id: '22222222-2222-4222-8222-222222222222',
    status: 'active',
    roles: ['physiotherapist'],
    authorizationVersion: 1,
  },
  permissions: ['schedule.read'],
}

function SignedIn({ children }: { children: React.ReactElement }) {
  const { token, signIn } = useSession()
  if (token === null) {
    signIn('token-sintetico', ACTOR)
    return null
  }
  return children
}

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(response: { status: number; body: unknown }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify(response.body), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  )
}

describe('agenda como destino pós-login (DEC-022)', () => {
  it('a raiz autenticada leva à agenda, sem passo de escolher clínica', async () => {
    stubFetch({ status: 200, body: { items: [], page: { hasMore: false, nextCursor: null } } })

    render(
      <MemoryRouter initialEntries={['/']}>
        <SessionProvider>
          <SignedIn>
            <App />
          </SignedIn>
        </SessionProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading')).toHaveTextContent('Agenda')
    })
    expect(screen.queryByText(/escolher clínica/i)).toBeNull()
  })

  it('mostra estado vazio quando não há atendimentos', async () => {
    stubFetch({ status: 200, body: { items: [], page: { hasMore: false, nextCursor: null } } })

    render(
      <MemoryRouter initialEntries={['/agenda']}>
        <SessionProvider>
          <SignedIn>
            <App />
          </SignedIn>
        </SessionProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Nenhum atendimento marcado/i)).toBeTruthy()
    })
  })

  it('mostra mensagem de sem-permissão no 403, não tela quebrada', async () => {
    stubFetch({
      status: 403,
      body: { title: 'proibido', status: 403, code: 'permission_denied', traceId: 't' },
    })

    render(
      <MemoryRouter initialEntries={['/agenda']}>
        <SessionProvider>
          <SignedIn>
            <App />
          </SignedIn>
        </SessionProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/não tem permissão/i)
    })
  })
})

describe('rota protegida', () => {
  it('sem sessão, a raiz manda para o login', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading')).toHaveTextContent('Entrar no moocafisio')
  })
})
