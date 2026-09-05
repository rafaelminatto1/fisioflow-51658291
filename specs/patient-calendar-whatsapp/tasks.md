# Tasks — Calendário do paciente via WhatsApp

## Wave 0 — Segurança

- [ ] T001 Rotacionar/revogar segredo OAuth exposto no Google.
- [x] T002 Remover segredo literal de `apps/api/wrangler.toml`.
- [x] T003 Auditar `apps/api/src/routes/calendar.ts` e fixar callback/state/autenticação.
- [x] T004 Capturar baseline de testes/type-check sem mascarar exit code.

## Wave A — Domínio/API

- [x] T010 RED testes da migration `0225`.
- [x] T011 GREEN migrations up/down com RLS.
- [x] T012 RED/GREEN tokens opacos e hash.
- [x] T013 RED/GREEN serializer ICS privativo.
- [x] T014 RED/GREEN serviço idempotente.
- [x] T015 RED/GREEN rota pública e registro em `apps/api/src/index.ts`.
- [x] T016 Aplicar migration apenas em branch Neon/staging e verificar tabelas/RLS/policies.

## Wave B — Web

- [x] T020 RED/GREEN página pública `/c/:token`.
- [x] T021 RED/GREEN resumo do compromisso e estados de erro.
- [x] T022 RED/GREEN Google pontual, `.ics` e copiar detalhes.
- [x] T023 Tela explicativa da sincronização automática.
- [x] T024 Wiring em `src/routes/index.tsx`/`src/routes/router.tsx`.

## Wave C — App do paciente

- [x] T030 RED/GREEN serviço `expo-calendar`.
- [x] T031 RED/GREEN ações no detalhe/card de sessão.
- [x] T032 Tratar permissão negada e fallback.
- [x] T033 Integrar deep/universal links.

## Wave D — WhatsApp

- [x] T040 RED/GREEN payload Meta com URL button.
- [x] T041 Registrar template `sessao_agendada_calendario_v1` em dry-run.
- [x] T042 Submeter template real e ler status até `APPROVED`.
- [x] T043 RED/GREEN criação idempotente do link em `appointment.created`.
- [x] T044 RED/GREEN remarcação/cancelamento pós-commit.
- [x] T045 Confirmar opt-in antes do envio.

## Wave E — Automático

- [x] T050 RED/GREEN cofre AES-GCM.
- [x] T051 RED/GREEN OAuth do paciente separado.
- [x] T052 RED/GREEN upsert/delete Google idempotente.
- [x] T053 RED/GREEN feed iCal privado e revogável.
- [x] T054 RED/GREEN consumidor `patient-calendar.sync`.
- [ ] T055 Rotas autenticadas de preferência/revogação.

## Wave F — Qualidade e rollout

- [ ] T060 Telemetria sem PII.
- [ ] T061 Suítes API/web/mobile/type-check/lint/build verdes.
- [ ] T062 Code review independente de segurança/LGPD.
- [ ] T063 Deploy staging com flag desligada.
- [ ] T064 E2E Meta + ICS + app + Google com dados fictícios.
- [ ] T065 Deploy produção com flag desligada.
- [ ] T066 Habilitar piloto Mooca Fisio e monitorar 48 h.

## Critério de conclusão

O recurso só está concluído quando salvar gera uma única confirmação com botão aprovado, ação pontual funciona em web/app, remarcação e cancelamento não duplicam eventos, o automático é consentido/revogável, todos os dados são isolados por organização e staging/produção têm smoke tests reais.
