# Plano técnico — Estagiário no atendimento

## Banco (migration 0193)

- `appointments.intern_id UUID NULL` + índice parcial `(organization_id, intern_id, date)`.
- `sessions.intern_id UUID NULL` + índice parcial `(intern_id)`.
- `.down.sql` derruba colunas e índices (mudança aditiva, drop é seguro).

Drizzle: `packages/db/src/schema/appointments.ts` e `sessions.ts` ganham `internId`.

## API (`apps/api/src`)

- `routes/profile.ts`: novo `GET /interns` — mesma query de `/therapists` trocando o
  papel por `estagiario` (cobre `role` e o array `roles`).
- `routes/appointments.ts`: aceita `intern_id`/`internId` em create e update (valida
  UUID, string vazia vira `NULL`), devolve `intern_id` em `normalizeAppointmentRow`.
- `routes/sessions.ts`: autosave aceita `intern_id` no insert e no update.

## Front (`src/`)

- `hooks/useInterns.ts` — espelha `useTherapists`, reaproveitando `TherapistOption`.
- `api/v2/system.ts` — `listInterns()`.
- Modal de agendamento: `AppointmentInfoTab` ganha o select; `useAppointmentForm`
  carrega/normaliza/persiste `intern_id`; `appointmentFormSchema` e
  `AppointmentFormData` ganham o campo.
- Evolução: `EvolutionHeader` ganha o select; `usePatientEvolutionState` mantém
  `selectedInternId` (semeado do rascunho ou do agendamento);
  `usePatientEvolutionHandlers` e `PatientEvolution.tsx` enviam `intern_id`.

## Constitution Check

- Multi-tenant: toda leitura de estagiários filtra por `organization_id`; escrita de
  `intern_id` passa pelos handlers já com `withTenant`.
- Sem glassmorphism: o select novo copia as classes do select de fisioterapeuta.
- PT-BR na UI.
- Migration aditiva com `.down.sql`.
