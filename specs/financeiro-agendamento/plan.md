# Financeiro do agendamento — fechamento das lacunas

> Varredura em 2026-08-17 (frontend + API + Neon staging/produção).

## Diagnóstico

A varredura partiu de uma pergunta simples — "o pagamento do modal da agenda
está atrelado ao financeiro e ao perfil do paciente?" — e revelou que a camada
financeira do agendamento **nunca funcionou ponta a ponta**. Números de
produção no momento da varredura:

| Métrica | Valor |
| --- | --- |
| Agendamentos (não deletados) | 14.603 |
| ...com `payment_status <> 'pending'` | 0 |
| ...com `package_id` preenchido | 0 |
| Pacotes de paciente (`patient_packages`) | 0 |
| Débitos de pacote (`package_usage`) | 0 |
| Lançamentos (`financial_accounts`) | 0 |
| Atendimentos `atendido` sem receita lançada | 11.481 |

A causa-raiz é sempre a mesma classe de defeito: **contrato quebrado entre
camadas** — a UI coleta o dado, mas ele morre antes do banco, ou volta do banco
com um nome/valor que o cliente não reconhece. Nenhum desses erros produz
exceção; tudo falha em silêncio.

## Falhas

### F1 — `/patient-packages` devolve camelCase, clientes leem snake_case
`GET /api/financial/patient-packages` seleciona `remainingSessions`,
`usedSessions`, `totalSessions`, `patientId`. Todos os consumidores
(`mapPatientPackage` em `usePackages.ts`, `InternalDashboard`,
`PatientAnalytics`) leem `remaining_sessions`, `used_sessions`, etc.

Efeito: `remaining` resolve para `0`, o pacote é classificado como `depleted` e
**a opção "Pacote" do modal nunca encontra pacote ativo** — mostra "Nenhum
pacote ativo" mesmo com saldo. Dois dashboards mostram 0 sessões restantes.

Correção: alinhar a rota ao snake_case usado pelas rotas irmãs do mesmo arquivo
(`/accounts` já faz isso). Corrige três telas de uma vez.

### F2 — `package_id` do agendamento nunca é gravado
A coluna `appointments.package_id` existe desde sempre; o cliente envia
`session_package_id`; a rota de agendamentos nunca mapeou nem no create nem no
update (`grep packageId` não retornava nada).

Correção: mapear no insert e no update, e devolver em `normalizeAppointmentRow`.

### F3 — débito do pacote só acontece na edição, e no cliente
`consumeSession` só roda quando já existe `appointmentId` — ou seja, nunca na
criação. Além disso roda no cliente, depois do agendamento já criado: se falhar,
a sessão fica registrada sem débito.

Correção: mover o débito para o servidor, dentro da rota de agendamentos,
idempotente por `package_usage.appointment_id`, e remover a chamada do cliente
para não debitar duas vezes.

### F4 — sessão paga aparece como "pendente" no perfil do paciente
`PatientFinancialTab` testa `payment_status === "paid_single" | "paid_package"`,
mas banco e API usam o enum `payment_status` (`pending | paid | partial |
refunded`). Toda sessão paga entra em "total pendente".

Correção: reconhecer `paid` (mantendo os valores de formulário por retrocompat).

### F5 — pagamento no modal não gera lançamento financeiro
Marcar "Sessão paga" grava em `appointments`, mas não cria linha em
`financial_accounts`. Só o `PaymentRegistrationModal` (QuickView) lança. Dois
caminhos paralelos e incoerentes: pelo modal o dinheiro aparece nos relatórios
analíticos (que leem `appointments.payment_amount`) mas não no livro-caixa.

Correção: no servidor, ao criar/atualizar um agendamento pago, criar o
lançamento em `financial_accounts` — idempotente por `appointment_id`, com
`payment_method`, `installments` nas notas e vínculo ao paciente. Pagamento por
pacote não gera receita nova (a receita foi na venda do pacote).

## Fora de escopo (registrado, não corrigido)

- `packages.ts` e `financial.ts` escrevem `patient_packages.status` com
  vocabulários diferentes (`ativo`/`esgotado` vs `active`/`used`). Como a tabela
  está vazia, não há conflito de dados hoje — mas as duas rotas precisam
  convergir antes de haver volume.
- Os 11.481 atendimentos históricos sem receita não são backfillados: não há
  como inferir valor e forma de pagamento retroativamente.

## Ordem de execução

1. F1 (isolada, corrige 3 telas)
2. F2 + F3 (mesma rota, mesmo fluxo)
3. F4 (uma linha)
4. F5 (depende de F2)
5. Testes + deploy web/api

---

# Rodada 2 — varredura sistemática (2026-08-17)

A primeira rodada corrigiu casos encontrados a mão. Esta rodada automatizou a
busca pelas *classes* de defeito por trás deles e varreu `apps/api/src` inteiro
contra o schema real do Neon. Três verificadores novos, em `scripts/`:

| Script | Classe de defeito | Motivador |
| --- | --- | --- |
| `check-enum-literals.mjs` | literal fora do enum da coluna | `status = 'ativo'` num enum `active\|expired\|used\|...` |
| `check-insert-columns.mjs` | INSERT omite coluna NOT NULL sem default | `/packages/sell` omitia `name` e `remaining_sessions` |
| `check-sql-columns.mjs` | coluna qualificada que não existe | agenda pública filtrava por `appointment_date` (é `date`) |

Todos falham em silêncio: passam no typecheck, não quebram build, e só se
manifestam como "a tela está vazia" ou "não gravou".

## Corrigido nesta rodada

### Pacotes de sessão (`routes/packages.ts`) — rota inteira quebrada
`package_status` é enum (`active | expired | used | cancelled | depleted`) e o
código escrevia `'ativo'`, `'esgotado'`, `'expirado'`: erro 22P02 em runtime.
Além disso `/sell` omitia `name` e `remaining_sessions` (NOT NULL sem default),
`/use` nunca decrementava `remaining_sessions`, e o log de uso ia para
`package_session_log` enquanto o resto do sistema lê `package_usage`.
Validado por transação com rollback no staging: venda → 10 usos → `used`.

### Agenda pública (`routes/publicBooking.ts`) — risco de overbooking
`getBookedSlots` filtrava por `appointment_date`, coluna inexistente. A query
estourava e um `catch` devolvia lista vazia com o comentário "colunas ausentes
-> devolve nenhum horário ocupado": **todo horário aparecia livre**. O `catch`
agora propaga o erro. O INSERT da solicitação omitia `slug` (NOT NULL), então
nenhuma solicitação pública jamais foi gravada. Status `'falta'` (inexistente)
trocado pelos `faltou*` reais.

### Relatório de ciclo de tratamento (`routes/treatmentCycles.ts`)
Selecionava `s.session_date`, `s.subjective`, `s.assessment`, `s.plan` — nenhuma
existe em `sessions`. Com `.catch(() => ({ rows: [] }))`, o relatório saía sem
evolução clínica nenhuma e sem erro. Mapeado para `date`, `observacao`, `notes`;
`exercise_plans.title` → `name`; `exercise_plan_items.reps` → `repetitions`.

### Outros INSERTs que falhavam 100% das vezes
- `flowsBookingCompletion.ts`: `INSERT INTO patients (organization_id, name, ...)`
  — `patients.name` não existe e `full_name` é NOT NULL. Paciente criado a
  partir da fila de espera do WhatsApp nunca era gravado.
- `reengagementWorkflow.ts`: `tarefas (title, description, priority)` — as
  colunas são `titulo`, `descricao`, `prioridade`, e `created_by` é NOT NULL. A
  tarefa de ligar para paciente inativo nunca chegava à recepção.
- `sessionSummary.ts`: `wiki_pages` sem `slug` (NOT NULL) — a captura automática
  de conhecimento nunca gravou nada.
- `knowledge.ts`: `knowledge_articles` sem `article_id` (NOT NULL) e com `group`
  sem aspas (palavra reservada).
- `whatsapp-webhook.ts`: `identity_history (contact_id, org_id, ...)` — a coluna
  é `organization_id`.
- `whatsapp-rbac.ts`: `wa_assignments.team` → `assigned_team`.
- `marketing.ts`: `referral_redemptions.referral_code_id` → `referral_id`.

## Backlog — precisa de decisão, não de rename

Estes o verificador aponta, mas a correção não é mecânica: o código pressupõe um
schema que não existe. Corrigir exige decidir entre criar as colunas (migration)
ou remover o código.

| Onde | Falta | Natureza |
| --- | --- | --- |
| ~~`services/sla-service.ts`~~ | — | **Resolvido na rodada 3.** |
| `routes/partnerships.ts`, `routes/patients.ts` | `patients.partnership_id`, `patients.partnership_role` | Feature de parcerias sem schema. |
| `routes/enterprise-bi.ts` | `organizations.parent_id` | Hierarquia de organizações não modelada. |
| `routes/exercisePlans.ts` | `exercise_plans.organization_id`, `patients.diagnosis` | `exercise_plans` não é multi-tenant por coluna própria (só via paciente). |
| `cron.ts` | `patients.whatsapp` | Provavelmente `phone`; confirmar semântica antes de trocar. |
| `queue.ts` | `exercises.title` | Provavelmente `name`; confirmar. |

Falsos positivos conhecidos do `check-sql-columns.mjs`: alias reaproveitado
entre CTEs diferentes (em `clinicMetrics.ts`, `p` é `profiles` numa CTE e
`payments` em outra). O script resolve aliases por statement, não por escopo de
CTE — vale ler o SQL antes de agir em cima do aviso.

## Como rodar

```
PGURL="$(neon connection-string <branch> --project-id <id> \
  --role-name neondb_owner --database-name neondb)" \
  node scripts/check-enum-literals.mjs
```

Idem para `check-insert-columns.mjs` e `check-sql-columns.mjs`. Os três saem com
código 1 quando acham algo, então servem em CI.


---

# Rodada 3 — SLA do WhatsApp (2026-08-17)

`sla-service.ts` (238 linhas, 5 funções exportadas) consultava `org_id`,
`priority`, `started_at`, `active`, `resolution_minutes`, `business_start_hour`
e `breach_notified_*`. **Nenhuma dessas colunas existe** — nenhuma query rodaria.
O defeito nunca apareceu porque o arquivo não é importado em lugar nenhum: as 5
funções têm zero referências no repositório inteiro.

O `drizzle/0002` mostra que as tabelas `wa_sla_config` e `wa_sla_tracking` estão
exatamente como foram projetadas. Quem divergiu foi só o serviço, escrito contra
um schema imaginado.

## O que mudou

Nenhuma coluna precisou ser criada: as colunas `*_breached` já cumprem o papel
que o código atribuía aos `breach_notified_*` (evitar renotificar). O mapeamento:

| Código antigo | Schema real |
| --- | --- |
| `c.org_id` | `st.organization_id` (dispensa o JOIN) |
| `breach_notified_first/next/resolution` | `first_response_breached` / `next_response_breached` / `resolution_breached` |
| `active` | `is_active` |
| `resolution_minutes` | `resolution_hours` (× 60) |
| `business_start_hour` / `business_end_hour` / `business_days` | `business_hours` jsonb (`{start, end, days}`) |
| `priority`, `started_at` em `wa_sla_tracking` | não existem — a prioridade vive na config, referenciada por `sla_config_id` |

Uma migration foi necessária: **0185**, índice único em
`wa_sla_tracking(conversation_id)`. O upsert usa `ON CONFLICT (conversation_id)`,
que exige constraint UNIQUE — só havia índice comum, então mesmo com os nomes
certos o upsert falharia. As duas branches estavam com 0 linhas e 0 duplicados.

Também blindei `calculateBusinessTarget` contra laço infinito: com
`businessDays` vazio ou turno de duração zero, o `while` original nunca
terminava. Agora há teto de voltas, e há teste para os dois casos.

## Verificação

- Queries reais executadas contra o staging em transação com rollback: leitura
  de config, upsert repetido (1 linha, sem duplicar), varredura de estouro,
  marcação de notificado (não reencontra), `markFirstResponse`/`markResolved`.
- 9 testes novos para `calculateBusinessTarget` (transbordo de turno, fim de
  semana, domingo como 7, expediente vazio, turno zero).

## Continua desligado — de propósito

O serviço agora está correto, mas **nada o chama**. Ligá-lo é decisão de
produto: passaria a emitir alertas `whatsapp_sla_breach` por WebSocket, e exige
popular `wa_sla_config` (hoje com 0 linhas nas duas branches). Existe um SLA
paralelo já funcionando em `cron.ts` (`dispatchLeadSlaEscalations`), baseado em
`organizations.settings.crm_whatsapp.concierge.slaMinutes` — decidir se os dois
coexistem ou se um substitui o outro faz parte de ligar este aqui.

Pendência conhecida para o dia em que for ligado: `calculateBusinessTarget` usa
o fuso do runtime (UTC no Worker), então "8h às 18h" viraria 5h–15h em São
Paulo. O horário comercial precisa ser resolvido no fuso da clínica.


---

# Rodada 4 — backlog zerado (2026-08-18)

Os três verificadores saem limpos nas duas branches. O que restava:

### Campanha de reativação nunca disparava (`cron.ts`)
`SELECT p.whatsapp` — a coluna não existe (`patients` só tem `phone`). A query
estourava e nenhum paciente inativo era contactado. O código ainda fazia
`patient.whatsapp || patient.phone`, sugerindo intenção de ter um número de
WhatsApp separado; até existir a coluna, usa `phone`.

### PDF/e-mail do plano de exercícios (`queue.ts`)
`json_build_object('name', ex.title, ...)` — a coluna de `exercises` é `name`.
O resto da mesma query já usava `ep.name` e `i.repetitions` corretamente.

### Planos de exercício (`routes/exercisePlans.ts`)
`exercise_plans` não tem `organization_id` — quatro queries filtravam por ela.
O tenant vem do paciente, que é exatamente o que a policy de RLS da tabela já
faz (`EXISTS (SELECT 1 FROM patients p WHERE p.id = exercise_plans.patient_id
AND p.organization_id = current_setting('app.org_id'))`). As queries agora
seguem o mesmo caminho. Também removido `p.diagnosis` (é `main_condition`).

Vale registrar o que **não** era problema: a listagem `GET /` não tem filtro de
organização no SQL, o que parecia vazamento entre clínicas. Não é — RLS está
`ENABLED` e `FORCED` na tabela, e a policy faz o escopo. A checagem foi feita
antes de concluir.

### Hierarquia de organizações (`routes/enterprise-bi.ts`)
`organizations.parent_id` não existia; as duas rotas do arquivo estouravam.
Migration **0186** cria a coluna (nullable, FK para `organizations`, CHECK
impedindo auto-referência, índice parcial). Com uma organização só, a rota
devolve "sem filiais configuradas" — o comportamento correto. No mesmo arquivo,
`sessions.session_date` → `date`.

### Drift entre staging e produção
`patients.partnership_id` e `patients.partnership_role` existiam **em produção
mas não em staging** — ou seja, `partnerships.ts` funcionava em produção e
quebrava em staging, o inverso do que se espera e a razão de o drift ter
passado despercebido. Migration **0187** alinha (idempotente; em produção não
faz nada). O `.down.sql` não remove as colunas de propósito: em produção elas
antecedem a migration e podem ter dados.

### Verificador de colunas mais preciso
Aliases ambíguos (o mesmo `p` apontando para `profiles` numa CTE e `payments`
noutra, em `clinicMetrics.ts`) agora são descartados em vez de resolvidos por
palpite, e `USING` passou a ser reconhecido como ligação de tabela. Os dois
falsos positivos conhecidos sumiram sem esconder nenhum achado real.

## Estado final

| Verificador | staging | produção |
| --- | --- | --- |
| `check-enum-literals` | OK | OK |
| `check-insert-columns` | OK | OK |
| `check-sql-columns` | OK | OK |

Limites que continuam valendo: os scripts só leem SQL cru literal — SQL montado
em runtime (`${...}`), queries via Drizzle e tabelas do D1 ficam fora do
alcance. Colunas sem qualificação só são verificadas quando a query toca uma
tabela só.

---

# Rodada 5 — schema Drizzle × banco (2026-08-18)

Os três verificadores anteriores só liam SQL cru. Tudo que passa pelo Drizzle
ficava fora — e é por ali que a maior parte do código roda. O novo
`scripts/check-drizzle-schema.mjs` fecha a lacuna comparando
`packages/db/src/schema` com o `information_schema`. **80 divergências.**

O detalhe que torna isso grave: `db.select()` sem colunas explícitas pede
TODAS as colunas declaradas no schema TS. Uma única coluna inexistente na
declaração derruba qualquer query naquela tabela, não só quem lê o campo.

## Tabelas com nome físico errado (PT-BR no banco, EN no schema)

Mesmo padrão do `tarefas` da rodada 2. Corrigido trocando o nome físico e
mantendo a propriedade TS, para os chamadores não mudarem:

| Tabela | Usos no código | Colunas corrigidas |
| --- | --- | --- |
| `nfse` | 107 | numero, serie, tipo, valor, data_emissao, data_prestacao, destinatario, prestador, servico, chave_acesso, protocolo, verificacao |
| `vouchers` | 29 | nome, descricao, tipo, sessoes, validade_dias, preco, ativo |
| `user_vouchers` | 27 | sessoes_restantes, sessoes_totais, data_compra, data_expiracao, ativo, valor_pago |
| `nfse_config` | 5 | ambiente, municipio_codigo, cnpj_prestador, inscricao_municipal, aliquota_iss, auto_emissao |
| `patient_objective_assignments` | — | prioridade, notas |

Em `organizations`, a migration 0097 criou `pix_key` e `city`, mas o schema
declarava `pix_city`; e `is_active` era `active` no banco.

## Tabelas modeladas que nunca foram criadas

`trusted_device_leases` tem **27 usos e a rota `/api/trusted-devices` montada
em `index.ts`** — a feature inteira respondia erro. Junto dela,
`note_sync_operations`, `patient_risk_scores`, `patient_risk_score_events` e
`restore_audit_logs` (auditoria LGPD de restauração). Migrations **0188** e
**0191** criam as cinco, com o mesmo padrão de RLS por organização.

## Critério usado nas colunas faltantes

- **Código usa o campo → cria a coluna** (migration 0189): `organizations.type`
  (a 0074 declarava mas nunca rodou), `exercise_prescriptions
  .target_weekly_frequency` e `.has_home_exercises` (gravados por
  `clinical/resources.ts`), `protocol_exercises.updated_at`.
- **Ninguém usa → alinha o schema TS ao banco**: `audit_logs.description`,
  `clinical_test_templates.display_subtitle`.
- **Feature modelada mas não construída → cria a coluna** (migration 0190,
  aditiva e nullable): portal do paciente, logs de exercício, turmas,
  pré-cadastro. Apagar do schema descartaria desenho já feito; criar custa nada.
- `group_checkins.session_id` e `.patient_id` são NOT NULL no banco e não
  estavam declaradas — aí foi o TS que ganhou as colunas.

## Mais drift entre staging e produção

A rodada 4 já tinha achado um caso; este verificador achou outros três:

| Faltava em | O quê | Origem |
| --- | --- | --- |
| staging | ~32 colunas de biomecânica | migration 0165 nunca aplicada |
| staging | `partnerships` | migration 0167 nunca aplicada |
| staging | `patient_protocols` | migration 0169 nunca aplicada |

Todas aplicadas. **As duas branches agora reportam divergência zero nos quatro
verificadores.**

## CI

`.github/workflows/schema-drift.yml` roda os quatro em push e PR para `main`,
usando o secret `DATABASE_URL` que o `db-backup.yml` já usa. Sem o secret, o job
avisa e passa — não trava fork nem PR externo. Também há `pnpm check:schema`
para rodar local.

## Verificação

Um SELECT por tabela tocada, nas duas branches, provando que cada nome físico
novo resolve de verdade — 21 tabelas, zero falhas. Mais 207 arquivos / 1322
testes da API e typecheck da API limpo.

Sobre o frontend: `tsc` acusa 3443 erros, mas são **pré-existentes**. Confirmei
guardando minhas mudanças no stash e recontando: 148 erros `TS2305` antes e 148
depois. Nenhum erro novo veio daqui.

## Aberto de propósito

- **Teste instável**: falhou uma vez, passou em 7 execuções seguidas. Não
  consegui capturar qual — o relatório não nomeou o arquivo.
- **SLA do WhatsApp**: correto e testado, mas desligado; ligar é decisão de
  produto (ver rodada 3), e o fuso horário precisa ser resolvido antes.
- **Backfill financeiro**: os 11.481 atendimentos históricos sem receita não têm
  como ser reconstruídos — não há valor nem forma de pagamento registrados.
- **`patients.whatsapp`**: o código sugeria um número de WhatsApp separado do
  telefone. Hoje usa `phone`; criar a coluna é decisão de produto.

---

# Rodada 6 — órfãos: filho vivo com pai apagado (2026-08-18)

O teste E2E rodando contra produção achou o que os verificadores de estrutura
não pegavam: **excluir um atendimento pago deixava a receita no caixa**. Cinco
lançamentos de dinheiro inexistente (R$ 920) ficaram em produção até alguém
olhar o estado depois da limpeza.

A classe é: *apagar o pai não desfaz o que ele gerou*. Os três verificadores
anteriores olham **estrutura** (coluna existe? enum bate?); este olha **dado**.

## `scripts/check-orphans.mjs`

Percorre as relações e conta, para cada uma, quantas linhas filhas vivas
apontam para um pai que sumiu ou está com `deleted_at`.

Duas descobertas ao construí-lo, ambas sobre o próprio verificador:

**1. Só FK declarada era cego onde o bug estava.** `financial_accounts` não tem
*nenhuma* chave estrangeira — `appointment_id` e `patient_id` são referências
lógicas. Com apenas as FKs do catálogo, o script não teria achado o defeito que
o motivou. Estendido para inferir referência lógica pelo nome da coluna: passou
de 384 para 688 relações verificadas.

**2. Inferir pelo nome erra.** `evidence_resources.article_id` foi mapeado para
`articles` e acusou 19 órfãos. Falso: `article_id` é um id compartilhado com
`organization_evidence`, e o conteúdo vive em `evidence_articles` por `pmid`.
O script agora exige que **ao menos uma linha case** com o pai suposto antes de
acusar — sem isso, o palpite é que está errado, não o dado.

## Resultado em produção

| Relação | Linhas | Veredito |
| --- | --- | --- |
| `financial_accounts.appointment_id` | 0 | corrigido nesta rodada |
| `wiki_page_versions.page_id` | 68 | esperado — histórico permite restaurar |
| `appointment_reminder_log.appointment_id` | 2 | esperado — registra o que foi disparado |
| `whatsapp_contacts.patient_id` | 1 | esperado — excluir paciente é **arquivar**, por exigência legal |
| `wa_tags.organization_id` | 8 | **dado morto** |
| `exercise_protocols.organization_id` | 3 | **dado morto** |

As três esperadas foram registradas em `ESPERADOS`, com justificativa. Cada
entrada ali cega o verificador um pouco — por isso exige motivo escrito.

## Limpeza das 11 linhas mortas (autorizada)

Antes de apagar, conferi o que eram — e a conferência mudou o risco da
operação:

- **3 `exercise_protocols`** chamados "Protocolo 1776809779817": nomes com
  timestamp, resíduo de teste de abril.
- **8 `wa_tags`** com nomes úteis (Agendamento, Financeiro, Lead, Urgente...).
  Estes preocupavam: apagar configuração real seria perda. Mas a organização
  verdadeira **já tem as mesmas 8 tags, com nomes idênticos** — as fantasmas
  eram duplicatas exatas, criadas com o id de org errado.

Também confirmei que nada as referenciava: 0 usos em `wa_conversation_tags`,
0 exercícios ligados aos protocolos.

Removidas em transação, com contagem conferida antes do COMMIT
(`scripts/limpar-orfaos-org-fantasma.mjs`, idempotente). As 8 tags da
organização real seguem intactas.

Em staging apareceu mais um caso: `backup_appointments_therapist_20260730`,
uma tabela de backup. Retrato congelado aponta para o que existia quando foi
tirado — cobrar integridade dele não faz sentido. Backups agora são ignorados
por padrão de nome, não caso a caso.

**As duas branches estão zeradas**, e o passo do CI virou `--strict`: qualquer
órfão novo trava o build. Verificado por canário — com a árvore limpa sai 0,
com um achado real sai 1.
