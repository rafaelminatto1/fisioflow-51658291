export interface CursorPage {
  readonly hasMore: boolean
  readonly nextCursor: string | null
}

export interface CurrentActor {
  readonly identityId: string
  readonly organization: { readonly id: string; readonly displayName: string; readonly timezone: string }
  readonly membership: {
    readonly id: string
    readonly status: 'active'
    readonly roles: readonly string[]
    readonly authorizationVersion: number
  }
  readonly permissions: readonly string[]
}

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'attended'
  | 'no_show'
  | 'cancelled'

export interface AppointmentSummary {
  readonly id: string
  readonly startsAt: string
  readonly endsAt: string
  readonly status: AppointmentStatus
  readonly patient: { readonly id: string; readonly displayName: string }
  readonly professional: { readonly membershipId: string; readonly displayName: string }
  readonly version: number
}

export interface AppointmentPage {
  readonly items: readonly AppointmentSummary[]
  readonly page: CursorPage
}

export type PatientStatus = 'active' | 'inactive' | 'deceased'

export interface PatientSummary {
  readonly id: string
  readonly displayName: string
  readonly preferredName: string | null
  readonly status: PatientStatus
  readonly version: number
}

export interface PatientPage {
  readonly items: readonly PatientSummary[]
  readonly page: CursorPage
}

export interface PatientDetail extends PatientSummary {
  readonly birthDate: string | null
  readonly contact: { readonly phone: string | null; readonly email: string | null }
}
