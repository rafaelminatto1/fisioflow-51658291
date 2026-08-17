/**
 * Catálogo de permissions do primeiro slice.
 *
 * Regras de `02-personas-e-permissoes.md` que este módulo implementa:
 * - permission nova nasce NEGADA para todos até inclusão explícita (regra 4);
 * - role é agrupamento, nunca fonte única de autorização (a API checa a
 *   permission concreta, não o nome do cargo);
 * - DEC-020: fisioterapeuta e estagiário não recebem `finance.report.read`.
 */

export const PERMISSIONS = [
  'actor.context.read',
  'schedule.read',
  'patient.directory.read',
  'patient.demographics.read',
  'patient.contact.read',
  'finance.report.read',
] as const

export type Permission = (typeof PERMISSIONS)[number]

export const STAFF_ROLES = [
  'clinic_admin',
  'clinical_lead',
  'reception',
  'physiotherapist',
  'intern',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

/**
 * Grants por cargo. O que NÃO está listado é negado.
 *
 * `finance.report.read` aparece só em clinic_admin: DEC-020 tira relatórios,
 * faturamento, comissões, fluxo de caixa e painéis financeiros de
 * fisioterapeuta e estagiário. O que esses dois cargos veem de dinheiro é
 * valor por sessão e pago/não-pago daquele paciente — outra permission, de
 * outra onda, não esta.
 */
const ROLE_GRANTS: Readonly<Record<StaffRole, readonly Permission[]>> = {
  clinic_admin: [
    'actor.context.read',
    'schedule.read',
    'patient.directory.read',
    'patient.demographics.read',
    'patient.contact.read',
    'finance.report.read',
  ],
  clinical_lead: [
    'actor.context.read',
    'schedule.read',
    'patient.directory.read',
    'patient.demographics.read',
    'patient.contact.read',
  ],
  reception: [
    'actor.context.read',
    'schedule.read',
    'patient.directory.read',
    'patient.demographics.read',
    'patient.contact.read',
  ],
  physiotherapist: [
    'actor.context.read',
    'schedule.read',
    'patient.directory.read',
    'patient.demographics.read',
    'patient.contact.read',
  ],
  intern: [
    'actor.context.read',
    'schedule.read',
    'patient.directory.read',
    'patient.demographics.read',
  ],
}

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value)
}

/** União explícita dos grants dos cargos ativos. Cargo desconhecido é ignorado. */
export function permissionsForRoles(roles: readonly string[]): ReadonlySet<Permission> {
  const granted = new Set<Permission>()
  for (const role of roles) {
    if (!isStaffRole(role)) {
      continue
    }
    for (const permission of ROLE_GRANTS[role]) {
      granted.add(permission)
    }
  }
  return granted
}

export function can(
  permissions: ReadonlySet<Permission>,
  permission: Permission,
): boolean {
  return permissions.has(permission)
}
