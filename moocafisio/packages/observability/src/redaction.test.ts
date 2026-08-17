import { describe, expect, it } from 'vitest'

import { assertNoSensitiveKeys, createLogger } from './index.js'

describe('canário de redaction', () => {
  it('recusa campos que carregam PII/PHI', () => {
    for (const key of ['fullName', 'patientEmail', 'phone', 'birthDate', 'clinicalNote']) {
      expect(() => assertNoSensitiveKeys({ [key]: 'x' })).toThrow(/campo sensível/)
    }
  })

  it('recusa credenciais em log', () => {
    expect(() => assertNoSensitiveKeys({ authorization: 'Bearer x' })).toThrow()
    expect(() => assertNoSensitiveKeys({ accessToken: 'x' })).toThrow()
  })

  it('aceita apenas identificadores opacos e métricas', () => {
    const lines: string[] = []
    const logger = createLogger((line) => lines.push(line))

    logger.log('info', 'request.completed', {
      requestId: 'req-1',
      route: '/api/v1/patients',
      method: 'GET',
      status: 200,
      durationMs: 12,
      organizationId: '33333333-3333-4333-8333-333333333333',
    })

    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('request.completed')
  })
})
