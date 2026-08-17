import { describe, expect, it } from 'vitest'

import { loadOpenApiDocument, validateAgainstSchema } from './index.js'

describe('contrato OpenAPI', () => {
  it('expõe os paths do primeiro slice', () => {
    const paths = Object.keys(loadOpenApiDocument().paths)
    expect(paths).toContain('/api/v1/me')
    expect(paths).toContain('/api/v1/appointments')
    expect(paths).toContain('/api/v1/patients')
    expect(paths).toContain('/api/v1/patients/{patientId}')
  })

  it('não expõe seleção de contexto pelo cliente (DEC-022/DEC-031)', () => {
    expect(Object.keys(loadOpenApiDocument().paths)).not.toContain('/api/v1/auth/context')
  })

  it('valida um agendamento bem formado', () => {
    const result = validateAgainstSchema('AppointmentSummary', {
      id: '11111111-1111-4111-8111-111111111111',
      startsAt: '2026-09-01T13:00:00.000Z',
      endsAt: '2026-09-01T14:00:00.000Z',
      status: 'scheduled',
      patient: { id: '22222222-2222-4222-8222-222222222222', displayName: 'Ana Amostra' },
      professional: {
        membershipId: '33333333-3333-4333-8333-333333333333',
        displayName: 'Fabi Fisio',
      },
      version: 1,
    })

    expect(result.valid ? [] : result.errors).toEqual([])
  })

  it('reprova campo extra vazado na resposta', () => {
    const result = validateAgainstSchema('AppointmentSummary', {
      id: '11111111-1111-4111-8111-111111111111',
      startsAt: '2026-09-01T13:00:00.000Z',
      endsAt: '2026-09-01T14:00:00.000Z',
      status: 'scheduled',
      patient: { id: '22222222-2222-4222-8222-222222222222', displayName: 'Ana Amostra' },
      professional: {
        membershipId: '33333333-3333-4333-8333-333333333333',
        displayName: 'Fabi Fisio',
      },
      version: 1,
      // DEC-020: valor de sessão não pertence ao contrato de agenda.
      sessionPrice: 180,
    })

    expect(result.valid).toBe(false)
  })

  it('exige traceId em todo Problem', () => {
    const result = validateAgainstSchema('Problem', {
      type: 'https://moocafisio.invalid/problems/permission_denied',
      title: 'Membership ou permission insuficiente',
      status: 403,
      code: 'permission_denied',
    })

    expect(result.valid).toBe(false)
  })
})
