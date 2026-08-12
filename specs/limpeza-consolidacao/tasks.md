# Tasks — Limpeza e consolidação

Ordem é dependência, não preferência: cada fase usa a rede montada pela anterior.

## F0 — Ligar a rede de proteção ✅ (10/ago, branch `chore/consolidacao-fase1-gate`)

- [x] T001 `apps/web/package.json`: `type-check` apontando para `tsconfig.app.json` real com `--max-old-space-size=8192` (era `tsconfig.json` com `"files": []` → 0 arquivos, exit 0 em 0,5 s)
- [x] T002 `scripts/predeploy-check.sh`: gate do web passa a ser `pnpm typecheck:ratchet` (falha só em regressão; o `type-check` cru falharia sempre com a dívida legada)
- [x] T003 Corrigir `../DuplicateAppointmentDialog` → `../../` em `AppointmentModal/hooks/useAppointmentForm.ts:25`
- [x] T004 Corrigir `../EquipmentSelector` e `../AppointmentReminder` → `../../` em `AppointmentModal/hooks/useAppointmentModalState.ts:3-4`
- [x] T005 `src/lib/services/vector-search.ts`: `@/types/clinical` não existe em lugar nenhum — declarar `Evolution` localmente e remover o `as unknown as`
- [x] T006 Baseline atualizado: 3478 → 3475
- [x] T007 Rodar `pnpm typecheck:ratchet` também no CI do GitHub Actions (10/ago)

## F0.1 — Revisões após consulta à documentação atual (10/ago)

Checagem contra docs Cloudflare e Drizzle. Muda três premissas do plano.

- [ ] T008 **Validação sem depender de staging.** `createTestHarness()` (Wrangler, jul/2026)
      roda **os dois Workers juntos** a partir do build de produção, localmente, com dispatch
      de rota entre eles e suporte a Playwright. Já disponível no wrangler 4.114.0 instalado
      (`typeof require("wrangler").createTestHarness === "function"`). Isso é melhor resposta
      que consertar `STAGING_BASE_URL`: desacopla a validação pré-merge de existir um ambiente
      de staging vivo. A Cloudflare recomenda `createTestHarness()` no lugar de
      `unstable_startWorker()` / `unstable_dev()`.
- [ ] T009 **RLS pode viver no schema Drizzle.** `pgPolicy` e `pgRole` são suportados
      nativamente, e `.existing()` permite ligar policy/role a tabelas que o Drizzle não
      modela. Isso reduz o "bloco SQL curado à mão" do baseline (F5). **Porém**: a doc também
      lista RLS entre os casos de `generate --custom`, e a introspecção de policies tem
      histórico de bug (drizzle-team/drizzle-orm#3495). Verificar empiricamente no branch de
      snapshot antes de confiar; manter o diff de `pg_dump` como aceitação de qualquer forma.
- [ ] T010 **Dependências atrasadas.** `@cloudflare/workers-types` está uma **major** atrás
      (4.20260609.1 → 5.20260810.1); `wrangler` 4.114.0 → 4.120.1; `hono` 4.12.18 → 4.13.1;
      `react` 19.2.0 → 19.2.8. `drizzle-orm` 0.45.2, `drizzle-kit` 0.31.10 e `vite` 8.2.1 já
      estão na última. Subir workers-types vai expor erros de tipo — fazer deliberadamente,
      em commit próprio, não junto de deleção.
- [ ] T011 `compatibility_date` está em `2026-06-06` nos dois `wrangler.toml`; a Cloudflare
      recomenda mantê-lo na data corrente. Avaliar subir junto do bump de workers-types.
- [ ] T012 **`CLAUDE.md` está errado**: afirma `compatibility_date = 2026-05-14`. O valor real
      é `2026-06-06`. Corrigir.
- [ ] T013 Best practices Workers (fev/2026) que o repo viola: `Env` é escrito à mão em
      `src/types/env.ts` — a recomendação é gerar com `wrangler types`.

## F0.2 — Recuperar previews verificáveis (11/ago, em validação na PR #243)

- [x] T014 Corrigir `db:generate` e `db:migrate`: ambos passam a carregar o
      `drizzle.config.ts` da raiz, em vez de executar em `packages/db/`, onde o config não existe.
- [x] T015 Tornar o ciclo de branch Neon de preview idempotente com as ações oficiais
      `neondatabase/create-branch-action@v6` e `delete-branch-action@v3`.
- [ ] T016 Confirmar no Actions que o preview reutiliza `preview/pr-243`, aplica migrations
      e publica o Worker; se falhar, corrigir a causa observada antes do merge.
- [x] T017 Substituir a suite E2E dependente de `STAGING_BASE_URL` morto por integração local
      com `createTestHarness()` do Wrangler (11/ago).
- [ ] T018 Confirmar no GitHub Actions a suíte local de integração e manter Playwright de staging
      como workflow manual separado quando houver uma URL viva e fixtures isoladas.

## F1 — Isolamento de dados ⛔ BLOQUEADO: exige decisão do dono

Mexe em produção com dado de paciente. Fazer em branch Neon antes, com verificação de
paridade de leitura por rota.

- [ ] T010 [BLOCKING] Dono aprova o plano de RLS e a janela de aplicação
- [ ] T011 Criar branch Neon a partir de `production` para ensaio
- [ ] T012 Classificar as 52 tabelas sem RLS: quais têm `organization_id` (policy padrão), quais são globais legítimas (`exercise_categories`, `pathologies`, `evidence_articles`, `conduct_library`) e quais são lixo
- [ ] T013 Migration de RLS para as tabelas com tenant — prioridade nas clínicas: `pain_maps`, `pain_map_points`, `goals`, `patient_goals`, `patient_objectives`, `patient_objective_assignments`, `surgeries`, `messages`, `exercise_prescriptions`, `prescribed_exercises`, `patient_session_metrics`, `standardized_test_results`, `organizations`, `partnerships`
- [ ] T014 Decidir destino de `backup_appointments_therapist_20260730`, `backup_sessions_therapist_20260730`, `zenfisio_artifact_cleanup_backup_20260730` — cópias de dado de paciente sem RLS no schema público
- [ ] T015 Rodar a suíte E2E contra a branch Neon antes de aplicar em produção
- [ ] T016 Aplicar e registrar em `schema_migration_ledger`

## F2 — Deleção pura (~5.400 linhas, nenhum import a tocar)

Um commit por grupo. Depois de cada um: `pnpm typecheck:ratchet` + testes da área.

- [ ] T020 Pastas fatiadas mortas: `src/hooks/{smart-dashboard,chatbot,offline-storage}/`
- [ ] T021 `src/lib/monitoring/PerformanceMonitor.tsx`, `src/lib/performance/PerformanceMonitor.ts`, `src/lib/monitoring/initPerformanceMonitoring.ts` (o vivo é `src/lib/monitoring/performance.ts`)
- [ ] T022 `useThrottle` ×2, `useSpeechToText` ×2, `useIntersectionObserver` (monólito), `lib/query/queryConfig.ts`, `performance/useVirtualizedList.ts`
- [ ] T023 `src/lib/featureFlags/remoteConfig.ts` + `index.ts` (mortos; **não** tocar nos 3 sistemas vivos)
- [ ] T024 Árvore `src/test/` + `src/tests/utils/testHelpers.ts` (3 cópias byte-idênticas)
- [ ] T025 `src/stores/usePrescriptionStore.ts` (idêntico ao de `src/store/`); avaliar unificar `store/` e `stores/`
- [ ] T026 API: `apps/api/src/lib/ai-router/` (4 arquivos, 0 importadores) e `lib/storage/r2StorageService.ts`
- [ ] T027 API: remover as 3 linhas de rota duplicada em `index.ts` (`/api/groups`, `/api/clinic-metrics`, `/api/ai-clinical-search`)
- [ ] T028 Órfãos de `apps/web/src`: `components/blocks/`, `components/biomechanics/`, `components/clinical/`, `pages/admin/`, `lib/offlineSync.ts`

## F3 — Migrar poucos imports, apagar o monólito (~3.400 linhas)

Ordem por retorno sobre esforço.

- [ ] T030 `useAnalyticsExport` → `@/hooks/analytics-export` (1 import em `AdminAnalyticsDashboard.tsx:54`, −957 linhas)
- [ ] T031 `useMedicalChatbot` → `@/hooks/chatbot` (1 import, −811)
- [ ] T032 `useStandardForms` → `@/hooks/standard-forms` (2 imports, −896)
- [ ] T033 `usePatientAnalytics` → `@/hooks/patient-analytics` (5 imports, −700)
- [ ] T034 `routes/postDischargeReactivation.ts` → `lib/whatsapp.ts`; apagar `lib/messaging/` (elimina a colisão de nome `WhatsAppService`)
- [ ] T035 Órfãos de `src/hooks/evolution/` — conferir o barrel (8 consumidores) antes

## F4 — Fronteiras de workspace

- [ ] T040 Mover `apps/web/src/features/notes/` → `src/features/notes/`; corrigir `src/pages/Notes.tsx:27` para `@/features/notes`
- [ ] T041 `lib/semanticSearch.ts` (byte-idêntico nos 2 apps Expo) → `packages/core`
- [ ] T042 `Button`/`Card`/`Input`/`ErrorBoundary` dos apps Expo → `packages/ui` (já tem resolução `.native`)
- [ ] T043 Declarar `@fisioflow/core` no `package.json` do patient-app (hoje funciona por hoisting)
- [ ] T044 Decidir destino de `@fisioflow/ui` (1 importador); remover `@fisioflow/config`, `@fisioflow/shared-api`, `@fisioflow/jules`, `packages/shared`
- [ ] T045 `pnpm-workspace.yaml`: remover `"functions"` (diretório não existe)
- [ ] T046 Mover o `pgTable()` inline de `apps/api/src/routes/templates.ts` para `packages/db/src/schema/templates.ts`

## F5 — Migrations

- [x] T049 Criar branch Neon isolada `maintenance/schema-baseline-2026-08-10`
      (`br-quiet-mouse-ac42hlws`) como referência de baseline (11/ago).
- [ ] T049a Executar `Schema Baseline Snapshot` nessa branch e revisar dump + fingerprint
      antes de gerar a migration squash.
- [ ] T050 Arquivar em tag git e deletar `drizzle/` (raiz) e `workers/migrations/` — nenhum runner os lê
- [ ] T051 Definir dono por tabela para as 20 sobrepostas entre `packages/db/migrations` e `apps/api/migrations`
- [ ] T052 Estender `scripts/check-migrations.sh` para detectar colisão de tabela entre as duas pastas vivas
- [ ] T053 Reconciliar `schema_migration_ledger` (2 linhas) com o que está de fato aplicado, e passar a registrar toda aplicação
- [ ] T054 Avaliar runner de migration em CI

## F6 — Docs e raiz

- [x] T060 Colapsar os 7 docs de análise competitiva (todos do commit de 03/jul) em
      `docs/estrategia/analise-competitiva-2026-07.md`; `QUICKSTART_21DIAS_SPRINT_ROADMAP.md`
      mesclado em `docs/roadmap/roadmap-tecnico-gaps.md`
- [x] T061 Arquivar a cadeia de roadmaps superados em `docs/historico/` (com `README.md`
      explicando o sedimento); mantidos `docs/roadmap/roadmap-tecnico-gaps.md` e `BACKLOG.md`
- [x] T062 Dissolver `docs2026/` (3 arquivos) dentro de `docs/plans/` e `docs/reports/`
- [x] T063 Tirar do índice: 14 screenshots, 6 transcrições de sessão, `.tsbuildinfo`,
      `run_generate.exp`, `whatsapp_phone_number_id`, `tsc-output.txt` e o arquivo com nome
      de comando de shell; `.gitignore` ajustado. (`build.ipa` já não estava no índice.)
- [x] T064 Mover scripts soltos da raiz para `scripts/`; `migrate-pages.js` deletado (mantido o `.ts`)
- [ ] T065 Triar as 4 árvores de design system
- [ ] T066 Fechar os checkboxes dos planos já executados (`agenda-settings-revamp`, `ai-copilot-router-usp-proxy`, `exercise-catalog-backfill`, `exercise-videos-stream-bindings`, `voice-scribe-v2-agents-sdk`)

## F7 — Stubs e telas vazias (produto, não limpeza)

- [ ] T070 `runGemini()` retorna string literal `"Resposta gerada pelo Gemini (Stub)"` e é fallback do `AIRouter` — implementar ou remover o provider
- [ ] T071 Budget de IA: `currentDailyUsage = 0` faz `AI_DAILY_BUDGET_BRL` nunca disparar; log de custo só em `console.log`, nunca em `ai_usage_events` (a tabela existe)
- [ ] T072 `send_email` das automações de CRM não faz nada além de `console.warn`
- [ ] T073 `MedicationsSection.tsx` está órfão — integrar na Anamnese (Task 7 de `medicaments-feature.md`) ou remover
- [ ] T074 Decidir sobre as telas "em desenvolvimento": `EmailNotificationManager` (3 abas), Movement Lab, Document Scanner, view grafo, módulo AR, relatórios de time tracking
