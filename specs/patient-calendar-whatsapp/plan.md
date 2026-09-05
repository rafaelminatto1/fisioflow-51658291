# Plano técnico — Calendário do paciente via WhatsApp

## Contexto técnico

- API: Hono/Cloudflare Workers, Postgres/Neon, filas Cloudflare.
- Web: React 19/Vite/React Router.
- Mobile: Expo Router + `expo-calendar`.
- Evento existente: `appointment.created` em `apps/api/src/routes/appointments.ts` → `apps/api/src/queue.ts`.
- Entrega existente: template WhatsApp `consulta_confirmada`.

## Abordagem

Entregar em ondas independentes: (A) token/ICS/API pública, (B) Calendar Action Hub web, (C) ação nativa no app, (D) template Meta e wiring pós-commit, (E) sincronização automática Google/iCal, (F) observabilidade e rollout. O destino do botão será a central pública em domínio já publicado; ela decide entre ação pontual e consentimento automático.

## Constituição

- **I Spec-Driven:** `spec.md`, `plan.md` e `tasks.md` existem antes da integração final.
- **II Multi-plataforma:** contrato único de agendamento; adaptadores web/Expo isolados.
- **III Privacy:** sem PHI; capability token com hash; OAuth cifrado e revogável.
- **IV Test-first:** cada slice segue RED→GREEN; testes direcionados antes da suíte completa.
- **V Observability/Security:** status de entrega/sync e códigos de erro sem PII.

## Modelo

Migration `0225_patient_calendar_sync` cria:

- `patient_calendar_preferences`: modo, status, consentimento e credencial cifrada.
- `patient_calendar_links`: hashes de tokens para ação, subscription e OAuth state.
- `patient_calendar_events`: idempotência `appointment ↔ provider event`.

Todas têm `organization_id`, índices e RLS.

## APIs

- Públicas: `/api/public/calendar/action/:token`, `.ics` pontual e feed subscription.
- Paciente autenticado: `/api/patient-portal/calendar/*`.
- OAuth do paciente separado da integração profissional existente.

## Segurança

1. Rotacionar o segredo OAuth já exposto; removê-lo de `wrangler.toml` e usar Wrangler Secrets.
2. State OAuth assinado, expira em 10 min e é single-use.
3. Scope mínimo (`calendar.app.created` quando viável; justificar fallback).
4. Token público nunca contém UUID/e-mail/telefone e nunca aparece em log.
5. WhatsApp requer opt-in válido e template `UTILITY` aprovado.

## Rollout

Feature flag desligada → migration e deploy staging → template Meta aprovado → E2E com paciente fictício/Gmail real do testador → 48 h de piloto → produção desligada → migration → habilitar somente Mooca Fisio → expansão gradual. Rollback é pela flag, nunca `.down.sql` em produção.

## Referência detalhada

Ver `.hermes/plans/2026-09-04_123846-patient-calendar-whatsapp-flow.md` para contratos, template Meta, SQL proposto e matriz de validação.
