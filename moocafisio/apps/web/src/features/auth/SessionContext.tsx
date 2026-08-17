import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

import type { CurrentActor } from '../../api/types.js'

interface SessionValue {
  readonly token: string | null
  readonly actor: CurrentActor | null
  signIn(token: string, actor: CurrentActor): void
  signOut(): void
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [actor, setActor] = useState<CurrentActor | null>(null)

  const value = useMemo<SessionValue>(
    () => ({
      token,
      actor,
      signIn(nextToken, nextActor) {
        setToken(nextToken)
        setActor(nextActor)
      },
      signOut() {
        setToken(null)
        setActor(null)
      },
    }),
    [token, actor],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (value === null) {
    throw new Error('useSession fora de SessionProvider')
  }
  return value
}
