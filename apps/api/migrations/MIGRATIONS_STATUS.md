# Status das Migrations — FisioFlow

> Atualizado em: 2026-06-25  
> Responsável: Tech Lead  
> Path: `apps/api/migrations/` (migrations manuais de feature — distinto do `/drizzle/` gerenciado pelo Drizzle Kit)

## Legenda

| Símbolo | Significado                           |
| ------- | ------------------------------------- |
| ✅      | Aplicada e confirmada                 |
| ⏳      | Pendente de aplicação                 |
| ❓      | Status desconhecido — verificar no DB |
| ⚠️      | Aplicada mas sem script down          |

---

## Histórico de Migrations

| Arquivo                                             | Descrição                                                                      | Staging | Prod | Down | Observações                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------ | ------- | ---- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| `0032_boards.sql`                                   | Sistema de Boards (Kanban)                                                     | ✅      | ✅   | ❌   | Confirmado: tabelas `boards`, `board_columns` + colunas `board_id`/`column_id` em `tarefas` presentes              |
| `0033_rls_policies.sql`                             | RLS básico multi-tenant                                                        | ✅      | ✅   | ❌   | Confirmado: políticas `org_isolation_*` ativas em ~80 tabelas                                                      |
| `0034_commissions.sql`                              | Tabela de comissões de terapeutas                                              | ✅      | ✅   | ❌   | Confirmado: tabela `therapist_commissions` presente                                                                |
| `0035_nfse.sql`                                     | Tabela NFS-e                                                                   | ✅      | ✅   | ❌   | Confirmado: tabelas `nfse_records`, `nfse_config` presentes                                                        |
| `0036_missing_tables.sql`                           | Tabelas diversas (332 linhas)                                                  | ✅      | ✅   | ❌   | Confirmado indiretamente: tabelas dependentes presentes                                                            |
| `0037_treatment_sessions_nullable_appointment.sql`  | `appointment_id` nullable em sessions                                          | ✅      | ✅   | ❌   | Confirmado indiretamente: tabela sessions operacional                                                              |
| `0038_nfse_focus_ref.sql`                           | Referência Focus NFe em NFS-e                                                  | ✅      | ✅   | ❌   | Confirmado: colunas NFS-e presentes                                                                                |
| `0039_session_packages.sql`                         | Pacotes de sessões                                                             | ✅      | ✅   | ❌   | Confirmado: tabelas `session_packages`, `session_package_templates`, `patient_packages`, `package_usage` presentes |
| `0040_whatsapp_improvements.sql`                    | WhatsApp automation rules + snooze                                             | ✅      | ✅   | ❌   | Confirmado: tabela `wa_automation_rules` presente                                                                  |
| _(gap 0041–0048)_                                   | —                                                                              | —       | —    | —    | Aplicadas via path antigo `workers/migrations/` antes da reestruturação do monorepo                                |
| `0049_entity_linking.sql`                           | Entity linking em tarefas + time_entries                                       | ✅      | ✅   | ❌   | Confirmado: colunas `linked_entity_type`, `linked_entity_id` em `tarefas` presentes                                |
| `0050_auth_profile_lookup_indexes.sql`              | Índices de lookup de perfil                                                    | ✅      | ✅   | ❌   | Confirmado indiretamente: sistema auth operacional                                                                 |
| `0051_add_min_colaboradores_to_eventos.sql`         | Min colaboradores em eventos                                                   | ✅      | ✅   | ❌   | Confirmado indiretamente: tabela `eventos` operacional                                                             |
| `0052_ai_config.sql`                                | Configuração de AI (147 linhas)                                                | ✅      | ✅   | ❌   | Confirmado: tabelas `ai_config`, `ai_models`, `ai_usage_logs` presentes                                            |
| `0053_nfse_sp_direct.sql`                           | Emissão direta NFS-e SP (Observação Livre)                                     | ✅      | ✅   | ❌   | Confirmado: colunas `razao_social`, `tp_opcao_simples`, `cnae` em `nfse_config` presentes                          |
| `0054_patient_directory_filters.sql`                | Filtros estruturados de pacientes                                              | ✅      | ✅   | ✅   | Confirmado: colunas `care_profiles`, `sports_practiced` em `patients` presentes. Renomeado 2026-04-28              |
| `0055_ensure_tarefas_projects.sql`                  | Garante tabelas tarefas/projects                                               | ✅      | ✅   | ✅   | Confirmado: tabelas `projects`, `tarefas` presentes. Renomeado 2026-04-28                                          |
| `0056_roles_rls_security.sql`                       | Roles `app_runtime` + RLS segurança                                            | ✅      | ✅   | ✅   | Confirmado: role `app_runtime` presente em `pg_roles`. Renomeado 2026-04-28                                        |
| `0057_rls_complete.sql`                             | RLS completo para todas as tabelas                                             | ✅      | ✅   | ✅   | Confirmado: políticas `org_isolation_*` em ~80 tabelas. Renomeado 2026-04-28                                       |
| `0058_public_profile.sql`                           | slug + is_public em profiles; checkin_token em appointments                    | ✅      | ✅   | ✅   | Aplicada 2026-05-05 via Neon MCP                                                                                   |
| `0059_patient_streaks_gamification.sql`             | Tabela `patient_streaks`; colunas source+metadata em xp_transactions           | ✅      | ✅   | ✅   | Aplicada 2026-05-05 via Neon MCP                                                                                   |
| `0061_ai_usage.sql`                                 | Tabela `ai_usage_logs`                                                         | ✅      | ✅   | ✅   | Confirmado: tabela presente                                                                                        |
| `0062_user_agenda_appearance.sql`                   | Tabela `user_agenda_appearance`                                                | ✅      | ✅   | ✅   | Confirmado: tabela presente                                                                                        |
| `0063_appointment_status_settings.sql`              | Tabela `appointment_status_settings`                                           | ✅      | ✅   | ✅   | Confirmado: tabela presente                                                                                        |
| `0064_nfse_accounting.sql`                          | Colunas contabilidade em nfse_config; enviado_contabilidade_at em nfse_records | ✅      | ✅   | ❌   | Aplicada 2026-05-05 via Neon MCP                                                                                   |
| `0065_nfse_robustness.sql`                          | tentativas_envio, ultimo_erro, workflow_id em nfse_records                     | ✅      | ✅   | ❌   | Aplicada 2026-05-05 via Neon MCP                                                                                   |
| `0066_groups.sql`                                   | Tabelas `group_sessions`, `group_enrollments`, `group_waitlist`                | ✅      | ✅   | ✅   | Confirmado: tabelas presentes                                                                                      |
| `0067_staff_schedules.sql`                          | Tabela `staff_schedules`                                                       | ✅      | ✅   | ❌   | Confirmado: tabela presente                                                                                        |
| `0068_wearable_oauth.sql`                           | Tabela `wearable_oauth_tokens`                                                 | ✅      | ✅   | ❌   | Confirmado: tabela presente                                                                                        |
| `0069_session_package_templates.sql`                | Templates padrão de pacotes de sessão                                          | ⏳      | ⏳   | ❌   | Novo: Dados de seed para impulsionar adoção                                                                        |
| `0070_clinical_evolution_templates.sql`             | Templates de evolução clínica                                                  | ✅      | ✅   | ❌   | Confirmado: tabela presente em prod                                                                                |
| `0071_patient_media.sql`                            | Tabelas `patient_photos`, `patient_videos`, `medical_requests` + RLS           | ✅      | ✅   | ❌   | Confirmado 2026-05-12 via psql — tabelas e índices presentes                                                       |
| `0080_fix_schema_mismatches.sql`                    | Corrige divergências de schema usadas por rotas Workers                        | ✅      | ✅   | ✅   | Aplicada 2026-05-13 via psql; idempotente, vários objetos já existiam                                              |
| `0100_fix_capacity_and_hyphenated_rls_policies.sql` | Corrige políticas de RLS com hífens (schedule_capacity e outras)               | ⏳      | ⏳   | ✅   | Criada para resolver falha de salvamento de capacidade da agenda                                                   |
| `0118_sessions_last_edited_device.sql`              | Adiciona last_edited_device_id em sessions para conflitos de autosave          |
| `0130_whatsapp_raw_event_observability.sql`        | Observabilidade de eventos WA (processing_state, failure_reason, etc.)     | —       | ✅   | ✅   | Aplicada em 2026-06-25. Novas colunas e 3 índices confirmados em produção                                          | ✅      | ✅   | ✅   | Aplicada via psql na master em 2026-06-16                                                                          |
| `0140_tarefas_integracoes.sql`                     | Integrações de tarefas (Jira/Asana/Monday parity)                              | —       | ✅   | ✅   | Aplicada ~2026-07-09                                                                                               |
| `0141_kb_index_chunks.sql`                          | Contagem de chunks por doc p/ limpeza determinística do reindex de RAG        | —       | ✅   | ✅   | Aplicada via Neon MCP em 2026-07-23 (purple-union). Tabela `kb_index_chunks` confirmada em prod                    |
| `0146_exercise_evidence_status.sql`            | Adiciona coluna `status` para workflow de curadoria clínica (US-L3) | ⏳ | ⏳ | ⏳ | Adiciona coluna status ('pending'/'approved'/'rejected') para controle de aprovação clínica antes de persistir referências em produção |

| `0145_exercise_evidence_table.sql`            | Cria tabela `exercise_evidence` com evidências por exercício (US-L2)       | ⏳      | ⏳   | ✅   | Criação da tabela para curadoria de literatura com evidence_level (Oxford CEBM), DOI/PMID e recomendação clínica |

---

## Status Resumido (Auditoria via Neon MCP — 2026-05-05)

**Todas as 29 migrations confirmadas como aplicadas em produção.** Última verificação 2026-05-05 via queries diretas ao Neon PostgreSQL.

| Área                                                                   | Status                    |
| ---------------------------------------------------------------------- | ------------------------- |
| Tabelas de feature (boards, commissions, nfse, packages, whatsapp, ai) | ✅ Todas presentes        |
| RLS multi-tenant (`org_isolation_*`)                                   | ✅ Ativo em ~80 tabelas   |
| Role `app_runtime`                                                     | ✅ Presente em `pg_roles` |
| Colunas de pacientes (care_profiles, sports_practiced)                 | ✅ Presentes              |
| Colunas NFS-e SP direto (razao_social, cnae)                           | ✅ Presentes              |

---

## Problemas Identificados (Auditoria 2026-04-28)

### Corrigidos nesta auditoria

- ✅ `0034_rls_complete.sql` renomeado para `0057_rls_complete.sql` (conflito de prefixo com `0034_commissions.sql`)
- ✅ `0053_patient_directory_filters.sql` renomeado para `0054_patient_directory_filters.sql` (conflito de prefixo com `0053_nfse_sp_direct.sql`)
- ✅ `ensure_tarefas_projects.sql` renomeado para `0055_ensure_tarefas_projects.sql` (sem número de sequência)
- ✅ `roles_rls_security.sql` renomeado para `0056_roles_rls_security.sql` (sem número de sequência)

### Pendentes

- ⚠️ **18 migrations sem script `.down.sql`** — adicionar stubs de rollback nas próximas pendentes
- ⚠️ **Gap 0041–0048** — verificar se existiam no path antigo `workers/migrations/`; documentar se foram aplicadas manualmente
- ⚠️ **Status ❓ em 15 migrations** — confirmar via `SELECT * FROM information_schema.tables` e `SELECT * FROM pg_policies` no Neon Console

---

## Como Verificar Status de uma Migration

```sql
-- Verificar se tabela existe
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('boards', 'board_columns', 'therapist_commissions', 'nfse_records');

-- Verificar políticas RLS
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;

-- Verificar roles
SELECT rolname FROM pg_roles WHERE rolname = 'app_runtime';
```

---

## Próximas Migrations

Nenhuma migration pendente. Todas confirmadas aplicadas em 2026-04-28.

Para novas migrations, seguir o processo documentado abaixo e rodar `bash scripts/check-migrations.sh` antes de abrir o PR.

---

## Processo de Apply

```bash
# 1. Validar nomenclatura antes de qualquer apply
bash scripts/check-migrations.sh

# 2. Apply em staging (via Neon Console ou psql com connection string staging)
psql "$NEON_STAGING_URL" -f apps/api/migrations/0054_patient_directory_filters.sql

# 3. Verificar resultado
psql "$NEON_STAGING_URL" -c "\d patients" | grep -E "care_profiles|sports_practiced"

# 4. Se OK, aplicar em prod
psql "$NEON_PROD_URL" -f apps/api/migrations/0054_patient_directory_filters.sql
```

---

## Aplicadas fora da tabela do histórico

| Arquivo | Descrição | Prod | Down | Observações |
| --- | --- | --- | --- | --- |
| `0149_fix_clinical_embeddings_dim.sql` | `clinical_embeddings.embedding` de `vector(1536)` para `vector(1024)` + HNSW recriado | ✅ 31/07/2026 | ✅ | Coluna estava incompatível com `@cf/baai/bge-m3` (1024d): todo INSERT falhava e era engolido por `catch`. Tabela estava vazia (0 linhas), sem perda. A migration aborta sozinha se houver linhas. |
| `0150_clinical_extractions.sql` | Camada derivada das evoluções em texto (conduta/região/dosagem/carga/EVA) com trilha de origem e RLS | ✅ 31/07/2026 | ✅ | Reconstruível: pode ser truncada e regerada pelo parser. `sessions.observacao` nunca é alterado. Índice único por (origem, categoria, código, offset) garante backfill idempotente. |
| `0151_clinical_extractions_exercicio.sql` | Categorias `exercicio` e `plano` | ✅ 31/07/2026 | ✅ | `PQD` (paraquedista) é exercício, não músculo — não cabia em nenhuma categoria existente. |
| `0152_clinical_extractions_alta_linha_base.sql` | Categorias `linha_base` e `alta` | ✅ 31/07/2026 | ✅ | `LB:` é convenção criada pela própria clínica (510 evoluções). Menções de alta são indício para revisão, não registro. |
| `0153_discharge_events.sql` | Alta como evento datado, com taxonomia e proveniência | ✅ 31/07/2026 | ✅ | `abandono` NÃO existe na taxonomia: é sempre inferido por inatividade. Down descarta dados não reconstruíveis — exportar antes. |
| `0154_patient_goals_icf_class.sql` | Classe CIF no objetivo terapêutico | ✅ 31/07/2026 | ✅ | Classe do objetivo prediz desfecho (OR 1,80 p/ atividade/participação; vago prediz pior) — FYSIOPRIM N=2.591. |
| `0155_clinical_extractions_avaliacao.sql` | Categorias de avaliação (hipótese diagnóstica, anamnese, antecedente, exame físico, plano terapêutico) | ✅ 31/07/2026 | ✅ | As 531 avaliações ZenFisio vêm em DUAS formas: blob único (269) e campos JSON separados (262). O parser normaliza as duas. |
| `0156_sessions_fulltext_pt.sql` | `sessions.observacao_tsv` (coluna gerada) + índice GIN | ✅ 31/07/2026 | ✅ | Coluna GERADA, não trigger: não há como esquecer de atualizar. Compõe a busca híbrida — o léxico acerta o jargão local (TFS, IQT, QDP) onde o embedding erra. |
| `0164_clinical_extractions_plateau_index.sql` | Índices parciais para a detecção de platô | ✅ 03/08/2026 | ✅ | 510 ms → 127 ms em produção. Sem eles, Seq Scan em 363.858 linhas e sort em disco (10 MB) — pago a cada abertura da lista de pacientes, porque o painel conta platô junto. Os índices só são usados porque os subselects de carga/EVA passaram a filtrar `source_table` e `rejected`, que faltavam. |
| `0165_biomechanics_pose_provenance.sql` | Procedência de métrica biomecânica + travas contra número sintético em laudo assinado | ✅ 05/08/2026 | ✅ | `deterministicBiomechanicsMetrics()` produzia métricas SINTÉTICAS e `POST /:id/pdf` não checava status — o caminho entre número inventado e laudo com CREFITO estava aberto. O DEFAULT de `provenance` é `synthetic_demo` de propósito: insert sem declarar procedência cai em quarentena. Dois triggers como última linha de defesa (valem mesmo contornando a API): assinar com métrica sintética levanta `BIO_SYNTHETIC_METRIC_IN_SIGNED_REPORT`; métrica de laudo assinado vira imutável. Testado no branch `br-dawn-thunder-acem064k` (up, down, reaplicação idempotente) e as 4 asserções das travas foram reexecutadas EM PRODUÇÃO após aplicar, com rollback proposital — enum criado, 2 triggers ativos, 0 linhas residuais. Todas as tabelas `biomechanics_*` estão vazias em prod (exceto 5 protocolos de seed), então o backfill é trivial. |
| `0166_lgpd_export_requests.sql` | Registro de pedidos de portabilidade/acesso de dados (LGPD art. 18 V e VI) | ✅ 06/08/2026 | ✅ | Espelha `lgpd_deletion_requests` |
| `0167_partnerships.sql` | Tabela `partnerships` + colunas `partnership_id` e `partnership_role` em `patients` | ✅ 07/08/2026 | ✅ | Aplicada com sucesso no Neon PostgreSQL (purple-union-72678311). Tabela e colunas confirmadas via information_schema. |
| `0193_estagiario_no_atendimento.sql` | `intern_id` em `appointments` e `sessions` + indices parciais | ✅ 25/08/2026 | ✅ | Aplicada em producao (purple-union-72678311) via MCP Neon. Colunas e os 2 indices confirmados; 15.082 atendimentos e 11.734 sessoes com `intern_id` NULL, como esperado. Nao precisou de `GRANT`: os grants de `appointments`/`sessions` sao table-level, entao `app_rls` ja recebeu SELECT/INSERT/UPDATE na coluna nova (48 colunas apos a migration). `therapist_id` casa com `profiles.id` nos 15.082 registros — `intern_id` segue o mesmo padrao. |
| `0194_auth_email_fallback_exige_verificacao.sql` | Fallback por e-mail do login passa a exigir `emailVerified` | ✅ 26/08/2026 | ✅ | SEGURANCA. `auth_resolve_perfil` casava o perfil por e-mail e `auth.ts` reescrevia o `user_id` do perfil para a conta que logou, sem nenhuma checagem de verificacao (nem na funcao, nem em auth.ts, nem no ProtectedRoute) e com cadastro aberto. Registrar-se com o e-mail de um profissional concedia o perfil dele: organizacao, papel e prontuario. Ficou explorável quando a equipe migrou de `nome@sem-acesso.invalid` para `nome@moocafisio.com.br`, endereco derivavel de informacao publica. O caminho por `user_id` ficou intacto. Aplicada sem risco de lockout: so existiam 3 contas em `neon_auth."user"`, todas do admin, e o perfil dele casa por `user_id`. Testado em producao apos aplicar: admin entra por `user_id`; e-mail nao verificado nao casa. |
| `0195_convite_vinculado_a_perfil.sql` | `profile_id` em `user_invitations` | ✅ 27/08/2026 | ✅ | O webhook `user.created` SEMPRE inseria perfil novo; o convite so resolvia o PAPEL, por e-mail. No primeiro cadastro dos 14 perfis importados, o webhook criaria um perfil NOVO e vazio com o mesmo e-mail, e `auth_resolve_perfil` casaria por `user_id` (que tem precedencia sobre e-mail) entregando justamente o vazio — 5.874 atendimentos da Amanda ficariam orfaos, em silencio. Com `profile_id`, o signup LIGA a conta ao perfil existente. Efeito colateral desejado: a identidade passa a vir do token, nao do e-mail — a pessoa se cadastra com o e-mail que quiser e trocar depois deixa de ser arriscado. Casar por NOME seria a versao insegura disso (nome de profissional e publico). Aplicada em producao. |
| `0199_tabela_de_precos_por_clinica.sql` | Tabela `clinic_pricing` (precos padrao por organizacao, em centavos) + RLS | ✅ 27/08/2026 (`dev-local`) | ✅ 27/08/2026 | Producao aplicada pelo SQL Editor do console (8 statements, 70ms); o `DROP POLICY IF EXISTS` emitiu o NOTICE esperado de "does not exist, skipping" numa tabela recem-criada. Conferido depois em producao: dono `neondb_owner`, RLS ligado e forcado, 1 policy, 10 colunas, e `app_rls` com SELECT/INSERT/UPDATE. ATENCAO ao papel: aplicar como `app_migration`, como o cabecalho do `apply-sql-migration.mjs` sugere, produziria uma tabela que a API nao consegue ler nem escrever. Os `DEFAULT PRIVILEGES` deste banco estao definidos com `neondb_owner` como criador (`app_rls=arwd/neondb_owner`), e toda tabela existente pertence a ele — criar com outro papel nao herda esses grants, e a migration nao tem `GRANT` nenhum. Aplicada como `neondb_owner`; conferido depois: RLS ligado e forcado, 1 policy, dono `neondb_owner`, e `app_rls` com SELECT/INSERT/UPDATE. Aditiva e sem risco: cria tabela nova com `IF NOT EXISTS`, defaults iguais aos literais que ja estavam no codigo, e tem `.down.sql` — nao toca em nenhum dado existente. O codigo que a consome ja foi publicado em `fee595623`. A LEITURA (`GET /settings/pricing`) degrada sozinha: o `catch` devolve vazio e o front cai nos defaults de `src/config/pricing.ts`, entao nada quebra visivelmente sem a tabela. A ESCRITA nao tem esse fallback — o `INSERT INTO clinic_pricing` do POST/PUT falha enquanto a tabela nao existir, deixando o botao de salvar da tela de precos quebrado. Por isso producao tambem precisa dela, nao so a branch de desenvolvimento. Alvos: `dev-local` (`br-rapid-dew-acq6lqa7`, o endpoint do `.env.local`) e `production` (`br-dawn-block-acf1bzzv`), ambas no projeto `purple-union-72678311`. |
| `0201_rls_org_id_sem_erro.sql` | 8 policies de RLS trocam `current_setting('app.org_id')` pela forma com fallback | ✅ 27/08/2026 | ✅ | Sete policies de biomecânica (da 0165) e `patient_pathologies` chamavam `current_setting` SEM o segundo argumento, então levantavam `unrecognized configuration parameter` quando `app.org_id` não estava setado, em vez de devolver NULL. O isolamento é idêntico nas duas formas (NULL faz a comparação virar NULL e a linha some); muda só o modo de falha, de erro para lista vazia. É o padrão que `withOrganizationPolicy()` já gerava — o schema Drizzle estava certo, o banco divergiu porque estas oito vieram de SQL manual. Usa `ALTER POLICY`, não DROP+CREATE, para não abrir janela sem policy. Testada no branch `br-dawn-pond-ac80mdzb`: a forma antiga estoura, a nova devolve NULL, e o `NULLIF` cobre a variável setada vazia; zero policies defeituosas restantes. Papéis preservados (todas são FOR ALL TO PUBLIC) e o OR de `biomechanics_protocols` mantido, senão os 5 protocolos de seed sumiriam. Aplicada em produção via MCP Neon: 8 policies corrigidas, 0 defeituosas restantes, e o OR conferido depois de aplicar. |
| `0227_backfill_session_appointment_link.sql` | Vincula sessões órfãs (`appointment_id NULL`) ao agendamento correspondente | ✅ 07/09/2026 | ✅ 07/09/2026 | A aba Evolução hidrata o editor por `appointment_id` (`GET /api/sessions?appointmentId=...`, ver `useDraftSoapRecordByAppointment`), enquanto o Histórico lista por paciente — sessão sem vínculo aparecia no Histórico e o editor abria VAZIO, com risco de o fisioterapeuta reescrever por cima. Origem: `scripts/import-clinical-final.mjs` inseria sem `appointment_id` (corrigido no mesmo commit). Backfill conservador, só vínculos 1:1: passo 1 = data + horário exatos; passo 2 = agendamento único do paciente no dia. Ambos exigem que o agendamento ainda não tenha sessão. Aplicada via MCP Neon em transação. Produção: 133 exatos + 1 por dia único; 399 → 265 órfãs. dev-local: 18 exatos (a branch é de 28/08, anterior à importação). Das 265 restantes, 145 não têm NENHUM agendamento na data e 115 caem em dia cujo agendamento já tem outra sessão (prováveis duplicatas da importação) — nenhuma é vinculável com segurança, ficam como estão de propósito. O que foi alterado está em `sessions_appointment_backfill_0227`, e o `.down.sql` reverte exatamente esses vínculos (não desfaz vínculo de outra origem). Conferido depois: agendamento `77bd036d` (01/09 11:00) ↔ sessão nº19 de 01/09 11:00, e `d05108d9` (03/09 12:00) ↔ sessão nº18 de 03/09 12:00. |
| `0228_limpa_lixo_de_ui_nas_evolucoes.sql` | Remove o modal de assinatura do ZenFisio colado no fim de evoluções importadas | ✅ 08/09/2026 (0 linhas — branch anterior à importação) | ✅ 08/09/2026 | O extrator capturava o chrome da página junto da nota: 259 sessões terminavam com "Envelopes / Fechar / Criar novo envelope / ... / Criar envelope" — ruído dentro de registro clínico que o profissional assina. O corte é inequívoco: nos 259 a âncora `Envelopes` aparece UMA vez e o texto SEMPRE termina em `Criar envelope`; o WHERE reafirma isso linha a linha e quem foge do padrão não é tocado. Produção: 259 limpas, 53.918 chars removidos (média 208). Conferências depois de aplicar: 0 sessões restantes com o lixo; vazias 12 antes → 12 depois (nenhuma esvaziada); soma de caracteres 7.765.367 → 7.711.449, diferença EXATAMENTE igual aos 53.918 auditados — nada além da cauda saiu; e 259/259 revertíveis (`original LIKE atual || '%'`). Texto original guardado em `sessions_ui_trailer_cleanup_0228`; o `.down.sql` só restaura onde a evolução não foi editada depois. A origem foi corrigida junto: `cleanClinicalText` existia em `scripts/import-clinical-final.mjs` mas NUNCA era chamada (gravava `conteudo_texto` cru) — agora é chamada e corta nos STOP_MARKERS, que também foram adicionados a `scripts/clean-zenfisio-boilerplate.mjs`. NÃO resolve os 2 registros truncados na origem (Fernanda 01/09 11:00, Ana Júlia 31/08 19:30): o texto completo não existe em nenhuma fonte local nem em `zenfisio_calendar_events`/`clinical_extractions` — só reextraindo do ZenFisio. |

---

## Sistema de Duas Faixas de Migrations

| Sistema         | Path                   | Gerenciamento                       | Quando usar                                                                    |
| --------------- | ---------------------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| **Drizzle Kit** | `/drizzle/`            | Automático (`drizzle-kit generate`) | Mudanças de schema (ADD TABLE, ADD COLUMN via ORM)                             |
| **Manual**      | `apps/api/migrations/` | Manual (SQL handwritten)            | RLS, roles, índices especiais, dados de seed, features sem equivalente Drizzle |
