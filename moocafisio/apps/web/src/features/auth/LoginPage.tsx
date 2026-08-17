import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { apiGet, ApiError } from '../../api/client.js'
import type { CurrentActor } from '../../api/types.js'
import { useSession } from './SessionContext.js'

/**
 * Login de staff (só e-mail, DEC-008).
 *
 * Não existe passo de escolher clínica (DEC-022): assim que /me confirma o
 * contexto resolvido no servidor, o destino é a agenda.
 */
export function LoginPage() {
  const { signIn } = useSession()
  const navigate = useNavigate()
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const actor = await apiGet<CurrentActor>('/me', token)
      signIn(token, actor)
      navigate('/agenda', { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.problem.status === 403
          ? 'Sua conta não tem vínculo ativo com a clínica. Procure a administração.'
          : 'Não foi possível entrar. Verifique suas credenciais e tente de novo.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <h1>Entrar no moocafisio</h1>
      <form onSubmit={handleSubmit}>
        <label htmlFor="token">Token de acesso</label>
        <input
          id="token"
          name="token"
          type="password"
          autoComplete="one-time-code"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          required
        />
        <button type="submit" disabled={busy || token.length === 0}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      {error !== null && <p role="alert">{error}</p>}
    </main>
  )
}
