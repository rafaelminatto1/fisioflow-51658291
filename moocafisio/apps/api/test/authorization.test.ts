import { validateAgainstSchema } from '@moocafisio/contracts'
import { beforeAll, describe, expect, it } from 'vitest'

import { createApp } from '../src/app.js'
import {
  bindings,
  createSigner,
  fakePool,
  PATIENT_AUDIENCE,
  resolverEmpty,
  resolverReturning,
  type SignedIdentity,
} from './helpers.js'

const app = createApp()
let signer: SignedIdentity

beforeAll(async () => {
  signer = await createSigner()
})

function env(roles: readonly string[] | 'none', staffHandler = resolverReturning([])) {
  const authPool = fakePool(roles === 'none' ? resolverEmpty : resolverReturning(roles))
  return bindings({ jwks: signer.jwks, authPool, staffPool: fakePool(staffHandler) })
}

async function get(path: string, token: string | null, roles: readonly string[] | 'none' = ['clinic_admin']) {
  return app.fetch(
    new Request(`https://api.invalid${path}`, {
      headers: token === null ? {} : { Authorization: `Bearer ${token}` },
    }),
    env(roles),
  )
}

describe('matriz de autenticação', () => {
  it('sem token → 401', async () => {
    const response = await get('/api/v1/me', null)
    expect(response.status).toBe(401)
    expect(response.headers.get('Content-Type')).toContain('application/problem+json')
  })

  it('token expirado → 401', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a', expiresInSeconds: -60 })
    expect((await get('/api/v1/me', token)).status).toBe(401)
  })

  it('token de paciente apresentado na audience de staff → 401', async () => {
    const token = await signer.sign({ sub: 'synthetic-patient', aud: PATIENT_AUDIENCE })
    expect((await get('/api/v1/me', token)).status).toBe(401)
  })

  it('token de outro issuer → 401', async () => {
    const token = await signer.sign({ sub: 'x', iss: 'https://intruso.invalid' })
    expect((await get('/api/v1/me', token)).status).toBe(401)
  })

  it('token válido SEM membership ativa → 403, nunca org default', async () => {
    const token = await signer.sign({ sub: 'synthetic-pending-a' })
    const response = await get('/api/v1/me', token, 'none')

    expect(response.status).toBe(403)
    const body = (await response.json()) as { code: string; traceId: string }
    expect(body.code).toBe('no_active_membership')
    expect(body.traceId).not.toBe('')
  })

  it('membership ativa sem nenhum cargo conhecido → 403', async () => {
    const token = await signer.sign({ sub: 'synthetic-unknown-role' })
    const response = await get('/api/v1/me', token, ['cargo_inexistente'])
    expect(response.status).toBe(403)
  })
})

describe('GET /me', () => {
  it('responde no formato do contrato e sem no-store ausente', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get('/api/v1/me', token, ['clinic_admin'])

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')

    const body = await response.json()
    const result = validateAgainstSchema('CurrentActor', body)
    expect(result.valid ? [] : result.errors).toEqual([])
  })

  it('não devolve organizationId escolhido pelo cliente', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await app.fetch(
      new Request('https://api.invalid/api/v1/me?organizationId=99999999-9999-4999-8999-999999999999', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env(['clinic_admin']),
    )

    const body = (await response.json()) as { organization: { id: string } }
    expect(body.organization.id).toBe('33333333-3333-4333-8333-333333333333')
  })
})

describe('DEC-020 — painel financeiro por cargo', () => {
  it('fisioterapeuta recebe 403', async () => {
    const token = await signer.sign({ sub: 'synthetic-fisio-a' })
    expect((await get('/api/v1/reports/financial', token, ['physiotherapist'])).status).toBe(403)
  })

  it('estagiário recebe 403', async () => {
    const token = await signer.sign({ sub: 'synthetic-intern-a' })
    expect((await get('/api/v1/reports/financial', token, ['intern'])).status).toBe(403)
  })

  it('clinic_admin passa da checagem de permission', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get('/api/v1/reports/financial', token, ['clinic_admin'])
    expect(response.status).not.toBe(403)
  })
})

describe('GET /appointments — validação da janela', () => {
  it('exige from e to', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get('/api/v1/appointments', token)
    expect(response.status).toBe(400)
    expect(((await response.json()) as { code: string }).code).toBe('window_required')
  })

  it('recusa janela invertida', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get(
      '/api/v1/appointments?from=2026-09-02T00:00:00Z&to=2026-09-01T00:00:00Z',
      token,
    )
    expect(response.status).toBe(400)
  })

  it('recusa janela maior que o limite do servidor', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get(
      '/api/v1/appointments?from=2020-01-01T00:00:00Z&to=2026-01-01T00:00:00Z',
      token,
    )
    expect(response.status).toBe(400)
    expect(((await response.json()) as { code: string }).code).toBe('window_too_large')
  })
})

describe('anti-enumeração', () => {
  it('ID de paciente malformado responde 404, não 400', async () => {
    const token = await signer.sign({ sub: 'synthetic-admin-a' })
    const response = await get('/api/v1/patients/nao-e-uuid', token)
    expect(response.status).toBe(404)
  })
})
