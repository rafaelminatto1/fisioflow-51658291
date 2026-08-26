# Tasks — Estagiário no atendimento

## US1 — Escolher o estagiário no agendamento (P1)

- [x] T001 Migration `0193_estagiario_no_atendimento.sql` + `.down.sql`
- [x] T002 `internId` nos schemas Drizzle de `appointments` e `sessions`
- [x] T003 `GET /api/profile/interns`
- [x] T004 `intern_id` em create/update/retorno de `routes/appointments.ts`
- [x] T005 `listInterns()` em `api/v2/system.ts` + hook `useInterns`
- [x] T006 Campo `intern_id` em `appointmentFormSchema` e `AppointmentFormData`
- [x] T007 Select de estagiário em `AppointmentInfoTab` + plumbing do modal
- [x] T008 Load/persist de `intern_id` em `useAppointmentForm`

## US2 — Escolher/trocar o estagiário na evolução (P1)

- [x] T009 `intern_id` no autosave de `routes/sessions.ts`
- [x] T010 `selectedInternId` em `usePatientEvolutionState` (seed rascunho/agendamento)
- [x] T011 Select de estagiário em `EvolutionHeader`
- [x] T012 Envio de `intern_id` em `usePatientEvolutionHandlers` e `PatientEvolution.tsx`

## US3 — Estagiário edita a conduta (P2)

- [x] T013 Conferir acesso do papel `estagiario` à rota de evolução
- [x] T014 Testes: hook `useInterns` e persistência de `intern_id` no modal

## Notas

- T013: a rota `/patient-evolution/:appointmentId` usa `<ProtectedRoute>` sem
  `allowedRoles`, então o estagiário autenticado já acessa e salva. Sem mudança.
- A migration 0193 ainda **não foi aplicada** no Neon — rodar antes do deploy.

## Fase 2

- [x] T015 `resolveInternId` — valida org + papel + ativo (`lib/interns.ts`) + testes
- [x] T016 Validação aplicada em create/update de agendamento e no autosave da evolução
- [x] T017 `?internId=` no `GET /api/appointments`
- [x] T018 Select de estagiário no `AppointmentQuickView` (troca inline otimista)
- [x] T019 Select de estagiário no `AppointmentQuickEditModal`
- [x] T020 `intern_id` no `AppointmentService` (create + update)
- [x] T021 Filtro "Estagiários" em `AdvancedFilters` + aplicação nos hooks de agenda

## Fase 3

- [x] T022 `resolveInternId` aceita Drizzle (`.execute`) e `Pool` do `pg` (`.query`)
- [x] T023 `intern_id` no upsert de `POST /api/evolution/treatment-sessions`
- [x] T024 Coluna "Responsável" no PDF do prontuário (fisio + `exec.: estagiário`)
- [x] T025 `usePatientEvolutionReport` resolve o nome do estagiário
- [x] T026 Atalho "Só os meus atendimentos" no `AdvancedFilters` (por papel do usuário)

## Fase 4 — assinatura profissional nos relatórios

- [x] T027 Dropdown de fisioterapeuta responsável no `EvolutionHeaderV3` (não existia)
- [x] T028 `therapistName`/`therapistCrefito` derivados do fisio escolhido (eram `""` fixos)
- [x] T029 PDF do prontuário: coluna "Responsável" = fisio + CREFITO, sem estagiário
- [x] T030 Dropdown "Fisioterapeuta Responsável" + CREFITO no `RelatorioMedicoEditor`
- [x] T031 Emissor do relatório médico/convênio só é pré-preenchido se for fisioterapeuta

## Fase 5 — produção

- [x] T032 Migration 0193 APLICADA em produção (purple-union-72678311) via MCP Neon
- [x] T033 `MIGRATIONS_STATUS.md` atualizado com a 0193
- [x] T034 `/therapists` devolve também quem já é responsável, com flag `selectable`
- [x] T035 `/interns` recebe o mesmo tratamento (bug simétrico, ainda latente)
- [x] T036 `selectable` em `useTherapists`/`useInterns` + `(inativo)` no rótulo
- [x] T037 `disabled={selectable === false}` nos 5 seletores de fisio e 4 de estagiário
- [x] T038 `useTherapists.test.tsx` (ordenação, rótulo, retrocompat) — 8 casos
- [x] T039 `ResponsibleTherapistSelect` extraído e usado no médico e no convênio
- [x] T040 `GET /api/analytics/interns` — carga horária e produtividade
- [x] T041 `InternProductivitySection` na tela de Performance da Equipe
