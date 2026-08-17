import { describe, expect, it } from 'vitest'

import { can, permissionsForRoles, PERMISSIONS, STAFF_ROLES } from './index.js'

describe('DEC-020 — visibilidade financeira por cargo', () => {
  it('nega relatório financeiro a fisioterapeuta', () => {
    expect(can(permissionsForRoles(['physiotherapist']), 'finance.report.read')).toBe(false)
  })

  it('nega relatório financeiro a estagiário', () => {
    expect(can(permissionsForRoles(['intern']), 'finance.report.read')).toBe(false)
  })

  it('nega mesmo quando o cargo é acumulado com outro cargo clínico', () => {
    const permissions = permissionsForRoles(['physiotherapist', 'intern', 'clinical_lead'])
    expect(can(permissions, 'finance.report.read')).toBe(false)
  })

  it('concede a clinic_admin, que vê tudo', () => {
    expect(can(permissionsForRoles(['clinic_admin']), 'finance.report.read')).toBe(true)
  })
})

describe('catálogo de permissions', () => {
  it('nega tudo para lista de cargos vazia', () => {
    expect(permissionsForRoles([]).size).toBe(0)
  })

  it('ignora cargo desconhecido em vez de conceder algo', () => {
    expect(permissionsForRoles(['superadmin', 'platform_admin']).size).toBe(0)
  })

  it('mantém agenda e diretório de pacientes para todo cargo clínico ativo', () => {
    for (const role of STAFF_ROLES) {
      const permissions = permissionsForRoles([role])
      expect(can(permissions, 'schedule.read')).toBe(true)
      expect(can(permissions, 'patient.directory.read')).toBe(true)
    }
  })

  it('não concede nenhuma permission fora do catálogo declarado', () => {
    for (const role of STAFF_ROLES) {
      for (const permission of permissionsForRoles([role])) {
        expect(PERMISSIONS).toContain(permission)
      }
    }
  })

  it('estagiário não lê contato do paciente', () => {
    expect(can(permissionsForRoles(['intern']), 'patient.contact.read')).toBe(false)
  })
})
