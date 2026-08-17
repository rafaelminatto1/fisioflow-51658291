/**
 * Fixtures 100% SINTÉTICAS.
 *
 * Nenhum nome, telefone, e-mail ou data aqui corresponde a pessoa real. Os
 * telefones usam o prefixo reservado +55 11 9xxxx e os e-mails o domínio
 * `.invalid`, que por RFC 2606 nunca resolve. Nenhum registro do sistema legado
 * foi copiado, transformado ou parafraseado para cá.
 */

export interface SeedOrganization {
  readonly key: 'org_a' | 'org_b'
  readonly legalName: string
  readonly displayName: string
}

export interface SeedStaff {
  readonly key: string
  readonly organization: 'org_a' | 'org_b'
  readonly subject: string
  readonly displayName: string
  readonly roles: readonly string[]
  readonly membershipStatus: 'pending' | 'active' | 'suspended' | 'revoked'
}

export interface SeedPatient {
  readonly key: string
  readonly organization: 'org_a' | 'org_b'
  readonly fullName: string
  readonly phone: string
  readonly email: string
}

export interface SeedAppointment {
  readonly key: string
  readonly organization: 'org_a' | 'org_b'
  readonly patient: string
  readonly professional: string
  readonly startsAt: string
  readonly endsAt: string
}

export const ISSUER = 'https://auth.moocafisio.invalid'

export const ORGANIZATIONS: readonly SeedOrganization[] = [
  { key: 'org_a', legalName: 'Clinica Sintetica A LTDA', displayName: 'Clínica Sintética A' },
  { key: 'org_b', legalName: 'Clinica Sintetica B LTDA', displayName: 'Clínica Sintética B' },
]

export const STAFF: readonly SeedStaff[] = [
  {
    key: 'admin_a',
    organization: 'org_a',
    subject: 'synthetic-admin-a',
    displayName: 'Alex Admin (sintético)',
    roles: ['clinic_admin'],
    membershipStatus: 'active',
  },
  {
    key: 'fisio_a',
    organization: 'org_a',
    subject: 'synthetic-fisio-a',
    displayName: 'Fabi Fisio (sintético)',
    roles: ['physiotherapist'],
    membershipStatus: 'active',
  },
  {
    key: 'estagiario_a',
    organization: 'org_a',
    subject: 'synthetic-intern-a',
    displayName: 'Ivo Interno (sintético)',
    roles: ['intern'],
    membershipStatus: 'active',
  },
  {
    key: 'pendente_a',
    organization: 'org_a',
    subject: 'synthetic-pending-a',
    displayName: 'Pat Pendente (sintético)',
    roles: ['reception'],
    membershipStatus: 'pending',
  },
  {
    key: 'revogado_a',
    organization: 'org_a',
    subject: 'synthetic-revoked-a',
    displayName: 'Rui Revogado (sintético)',
    roles: ['reception'],
    membershipStatus: 'revoked',
  },
  {
    key: 'admin_b',
    organization: 'org_b',
    subject: 'synthetic-admin-b',
    displayName: 'Bia Admin (sintético)',
    roles: ['clinic_admin'],
    membershipStatus: 'active',
  },
]

export const PATIENTS: readonly SeedPatient[] = [
  {
    key: 'paciente_a1',
    organization: 'org_a',
    fullName: 'Ana Amostra',
    phone: '+5511900000001',
    email: 'ana.amostra@exemplo.invalid',
  },
  {
    key: 'paciente_a2',
    organization: 'org_a',
    fullName: 'Bruno Bancada',
    phone: '+5511900000002',
    email: 'bruno.bancada@exemplo.invalid',
  },
  {
    key: 'paciente_b1',
    organization: 'org_b',
    fullName: 'Carla Controle',
    phone: '+5511900000003',
    email: 'carla.controle@exemplo.invalid',
  },
]

export const APPOINTMENTS: readonly SeedAppointment[] = [
  {
    key: 'consulta_a1',
    organization: 'org_a',
    patient: 'paciente_a1',
    professional: 'fisio_a',
    startsAt: '2026-09-01T13:00:00.000Z',
    endsAt: '2026-09-01T14:00:00.000Z',
  },
  {
    key: 'consulta_a2',
    organization: 'org_a',
    patient: 'paciente_a2',
    professional: 'fisio_a',
    startsAt: '2026-09-01T14:00:00.000Z',
    endsAt: '2026-09-01T15:00:00.000Z',
  },
  {
    key: 'consulta_b1',
    organization: 'org_b',
    patient: 'paciente_b1',
    professional: 'admin_b',
    startsAt: '2026-09-01T13:30:00.000Z',
    endsAt: '2026-09-01T14:30:00.000Z',
  },
]
