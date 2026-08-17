import { describe, expect, it } from 'vitest'

import { decodeCursor, encodeCursor } from './cursor.js'

const ORG_A = '11111111-1111-4111-8111-111111111111'
const ORG_B = '22222222-2222-4222-8222-222222222222'

describe('cursor opaco', () => {
  it('faz round-trip da chave de ordenação', () => {
    const encoded = encodeCursor({
      organizationId: ORG_A,
      scopeHash: 'abc',
      after: ['Ana Amostra', 'id-1'],
    })

    expect(decodeCursor(encoded, { organizationId: ORG_A, scopeHash: 'abc' }).after).toEqual([
      'Ana Amostra',
      'id-1',
    ])
  })

  it('rejeita cursor emitido para outra organização', () => {
    const encoded = encodeCursor({
      organizationId: ORG_A,
      scopeHash: 'abc',
      after: ['Ana Amostra', 'id-1'],
    })

    expect(() => decodeCursor(encoded, { organizationId: ORG_B, scopeHash: 'abc' })).toThrow(
      /outra organização/,
    )
  })

  it('rejeita cursor reaproveitado com filtros diferentes', () => {
    const encoded = encodeCursor({
      organizationId: ORG_A,
      scopeHash: 'filtro-1',
      after: ['Ana Amostra', 'id-1'],
    })

    expect(() =>
      decodeCursor(encoded, { organizationId: ORG_A, scopeHash: 'filtro-2' }),
    ).toThrow(/divergentes/)
  })

  it('rejeita lixo em vez de silenciosamente paginar do começo', () => {
    expect(() => decodeCursor('nao-e-cursor', { organizationId: ORG_A, scopeHash: 'a' })).toThrow()
  })
})
