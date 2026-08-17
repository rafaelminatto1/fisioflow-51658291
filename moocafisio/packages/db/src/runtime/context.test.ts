import type { PoolClient } from 'pg'
import { describe, expect, it } from 'vitest'

import { withStaffContext, type StaffContext } from './context.js'

const CONTEXT: StaffContext = {
  identityId: '11111111-1111-4111-8111-111111111111',
  membershipId: '22222222-2222-4222-8222-222222222222',
  organizationId: '33333333-3333-4333-8333-333333333333',
  authorizationVersion: 7,
  roles: ['physiotherapist'],
  requestId: 'req-synthetic-0001',
}

function fakeClient(): { client: PoolClient; calls: string[] } {
  const calls: string[] = []
  const client = {
    async query(text: string, values?: unknown[]) {
      calls.push(values === undefined ? text : `${text} :: ${JSON.stringify(values)}`)
      return { rows: [], rowCount: 0 }
    },
  } as unknown as PoolClient
  return { client, calls }
}

describe('withStaffContext', () => {
  it('aplica todos os GUCs como transaction-local dentro da transação', async () => {
    const { client, calls } = fakeClient()

    await withStaffContext(client, CONTEXT, async () => 'ok')

    expect(calls[0]).toBe('BEGIN')
    expect(calls.at(-1)).toBe('COMMIT')

    // O terceiro argumento `true` de set_config é o que torna o GUC local à
    // transação. Sem ele, o contexto vazaria para a próxima requisição que
    // reusasse a conexão do pool.
    const settings = calls.filter((call) => call.includes('set_config'))
    expect(settings).toHaveLength(5)
    for (const setting of settings) {
      expect(setting).toContain('set_config($1, $2, true)')
    }

    expect(calls.join('\n')).toContain('"app.org_id"')
    expect(calls.join('\n')).toContain('"app.identity_id"')
    expect(calls.join('\n')).toContain('"app.membership_id"')
    expect(calls.join('\n')).toContain('"app.authorization_version"')
    expect(calls.join('\n')).toContain('"app.request_id"')
  })

  it('faz ROLLBACK e propaga o erro quando o trabalho falha', async () => {
    const { client, calls } = fakeClient()

    await expect(
      withStaffContext(client, CONTEXT, async () => {
        throw new Error('falha de domínio')
      }),
    ).rejects.toThrow('falha de domínio')

    expect(calls.at(-1)).toBe('ROLLBACK')
    expect(calls).not.toContain('COMMIT')
  })

  it('não emite nenhum SET de sessão que sobreviva à transação', async () => {
    const { client, calls } = fakeClient()

    await withStaffContext(client, CONTEXT, async () => 'ok')

    for (const call of calls) {
      expect(call).not.toMatch(/^SET\s+(?!LOCAL)/i)
    }
  })
})
