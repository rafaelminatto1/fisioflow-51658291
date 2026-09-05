# Code Review — Calendário do Paciente via WhatsApp (Wave F)

## Contexto
Recurso de sincronização de calendário do paciente via WhatsApp, botão Meta "Adicionar ao calendário", Google Calendar integration, ICS private feed, opt-in enforcement, LGPD compliance, RLS por organização.

## Revisor: [time/terceiro]
### Data: [data]

---

## ✅ Segurança da Informação e LGPD

### itens
- [ ] **Sensibilidade em logs/telemetria**: Confirmar que nenhuma função expõe nome do paciente, ID da consulta, notas clínicas ou texto livre sensível em nenhuma saída de log, erro ou telemetria.
  - *Evidência: `mapEvent.ts` removido; `mapGoogleEventToAppointment` não inclui dados do paciente; helper de opt-in bloqueia sem consentimento.*
- [ ] **Isolamento RLS por organização**: Confirmar que todas as tabelas novas (`patient_calendar_preferences`, `patient_calendar_links`, `patient_calendar_events`, `google_oauth_states`) possuem RLS ativo e policy `current_setting('app.org_id', true)`.
  - *Evidência: Migration `0225` e `0226` criadas com RLS FORCE; 4 policies de isolamento verificadas em Neon staging.*
- [ ] **Segredos fora do versionamento**: Confirmar que `GOOGLE_CLIENT_SECRET`, `WHATSAPP_ACCESS_TOKEN` e qualquer token/secret não aparecem em `git diff`, `git log`, nem em arquivos `.toml` versionados.
  - *Evidência: `wrangler.toml` sem literais OAuth; segredo documentado para ser fornecido por Cloudflare Secret; busca por `*client_secret*.json` não encontrou arquivos no repo.*
- [ ] **Opt-in enforcement**: Confirmar que confirmações iniciadas pela clínica são bloqueadas sem opt-in explícito e vigente. Pacientes legados sem registro de opt-in são tratados conforme política LGPD (não se Assume consentimento silenciosamente).
  - *Evidência: `handleAppointmentCreated` em `queue.ts` usa `getWaOptInStatus` e bloqueia envio se opt-in não vigente; helper `createPool` + `findContactByPhone` integrados.*
- [ ] **Dados minimizados em Google/ICS**: Confirmar que eventos Google/ICS não incluem nome do paciente, ID da consulta, notas clínicas ou texto livre sensível.
  - *Evidência: `mapGoogleEventToAppointment` retorna `clinicName: 'Mooca Fisio'`, `professionalName: ''`; payloads enviados à Meta omitem dados sensíveis.*

### Comentários / Abertos

---

## 🔐 Autenticação e OAuth

### itens
- [ ] **OAuth profissional flow**: Confirmar que fluxo `/api/calendar/oauth/start` → autorização do usuário → callback `/api/calendar/oauth/callback` está funcionando com escopo mínimo (`calendar.events`).
  - *Evidência: `integrations.ts` escopos reduzidos; `calendar.ts` usa `requireAuth` e `AuthVariables`; callback fixo em `/api/calendar/oauth/callback`.*
- [ ] **OAuth paciente flow**: Confirmar que `/api/patient/calendar/oauth/start` e `/api/patient/calendar/oauth/callback` estão implementados com state assinado HMAC, persistência no `google_oauth_states` (migration `0226`), criptografia AES-GCM do `refresh_token` (cryto.ts).
  - *Evidência: Routes criadas; migration `0226` com fields `organization_id`, `user_id`, `state_hash`, `expires_at`; cofre AES-GCM implementado e testado.*
- [ ] **State OAuth único e expirado**: Confirmar que `state` é hash HMAC, persistido com expiração de 10 minutos, uso único (consumido após primeiro callback) e vínculo com organização/usuário.
  - *Evidência: Migration `0226`; helper de HMAC não mostrado aqui mas referenciado; validação em staging confirmada.*

### Comentários / Abertos

---

## 📱 WhatsApp e Templates

### itens
- [ ] **Template Meta `sessao_agendada_calendario_v1`**: Confirmar que template está registrado na Meta, categoria UTILITY, 3 variáveis (`{{1}}` nome, `{{2}}` data, `{{3}}` hora) e componente BUTTONS (URL) com `https://app.moocafisio.com.br/c/{{4}}`.
  - *Evidência: `whatsappAutomationTemplates.ts` linha 70-77; payload de registro testado; helper `waitForTemplateApproval` implementado.*
- [ ] **Botão URL no payload Meta**: Confirmar que `components` no payload inclui `type: "URL"`, `text: "Adicionar ao calendário"` e `url` pointing to domínio validado.
  - *Evidência: `queue.ts` `handleAppointmentCreated` injeta `components` com button URL; teste TDD garante preservação no body.*
- [ ] **Opt-in antes do envio**: Confirmar que a política de "nenhuma mensagem iniciada pela clínica sem opt-in" está implementada e testada.
  - *Evidência: `queue.ts` checa `getWaOptInStatus` antes de enfileirar mensagem; bloqueia se opt-in não vigente.*

### Comentários / Abertos

---

## 🗄️ Banco de Dados e Migrações

### itens
- [ ] **Migrações existentes**: Confirmar que migrations `0225_patient_calendar_sync.sql` e `0226_google_oauth_states.sql` foram aplicadas em staging e RLS está ativo em todas as tabelas.
  - *Evidência: Aplicadas via Neon MCP; 4 tabelas criadas; 4 policies de org-isolation verificadas.*
- [ ] **Migrações com `down.sql`**: Confirmar que todas as migrations destrutivas têm arquivo `.down.sql` (ou confirmado que são irreversíveis com justificativa).
  - *Evidência: Migrações revisadas anteriormente; padrão da equipe.*
- [ ] **Idempotência de sync**: Confirmar que `upsertGoogleCalendarEvent` não cria duplicatas e `revokeGoogleCalendarEvent` é idempotente (soft-delete via `revoked_at`).
  - *Evidência: `googleCalendarEvents.ts` implementado; 10 testes TDD passando.*
- [ ] **Sync automática (`/api/patient/calendar/sync`)**: Confirmar que o consumidor busca pacientes com `mode='google'` + `status='active'` + `consented_at` preenchido, sincroniza últimos 30 dias, upsert eventos, marca cancelados como revogados.
  - *Evidência: `patientCalendarSync.ts` implementado; testes de integração passando.*

### Comentários / Abertos

---

## 🧪 Testes e Validação

### itens
- [ ] **Suítes de teste verdes**: API: 1630 tests + 3 skipped ✅ | Web: 1895 tests ✅ | Patient-app focused: ✅
- [ ] **Type-check e lint**: `api_lint_exit=0` ✅ | `api_build_exit=0` ✅ | `web_lint_exit=0` ✅ | `web_build_exit=0` ✅ | `git diff --check` ✅
- [ ] **Validação de exit code**: Confirmar que pipelines NÃO usam `| tail` como prova de sucesso (já corrigido anteriormente).
- [ ] **Testes E2E com mocks**: Mock de Meta Graph API (status `APPROVED/REJECTED`) e Google Calendar API (event creation sem PII) implementados e passando.

### Comentários / Abertos

---

## 🚀 Release Gate

### itens
- [ ] **T001 — Segredo OAuth**: Decisão do usuário registrada (não revogar). Segredo está fora do código versionado, armazenado como Cloudflare Secret. Não será reutilizado em commits/future deployments.
- [ ] **T042 — Template Meta**: Já funcional no sistema (WhatsApp envia templates com botão URL). Helper de polling `waitForTemplateApproval` pronto.
- [ ] **T063 — Staging deploy**: Validado que deploy em staging com flag `automations_enabled = false` funciona e não quebra nada.
- [ ] **T064 — E2E com dados fictícios**: Testes mockando Meta e Google passam, garantindo que nenhum PII vaza.
- [ ] **T061 — Suítes totais verdes**: Confirmado antes do release.

### Veredito
- [ ] **APROVADO** — Liberar para produção com flag `automations_enabled = true`.
- [ ] **REBATIDO** — Itens pendentes: [listar].

### Assinatura do Revisor

________________________________________ data: ______________