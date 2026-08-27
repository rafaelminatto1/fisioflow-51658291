# Tarefas

## P1 — Protocolo ativo e patologia primária na listagem

- [x] T001 Migração `0195_protocolo_por_patologia.sql` + `.down.sql`:
      `pathology_id` em `patient_protocols`, normalização das primárias
      duplicadas, índice único parcial e trigger de troca automática.
- [x] T002 Espelhar no schema Drizzle (`protocols.ts`, `clinical.ts`).
- [x] T003 CTE `protocol_agg` na listagem e `is_primary` no `pathology_agg`
      (`apps/api/src/routes/patients.ts`).
- [x] T004 `activeProtocolName`/`activeProtocolPhase` no normalizador de linha e
      em `PatientRow` (`src/types/workers`).
- [x] T005 Teste da regra de exibição (`activeProtocolLabel`): protocolo vence
      patologia, fase vazia não vira rótulo, fallback preservado.
- [x] T006 Coluna "Protocolo ativo" em `PatientsTable`.

## P2 — Protocolo aponta a patologia que trata

- [x] T007 `pathologyId` no POST/PATCH de `/api/patients/:id/protocols`, com o
      trigger de coerência rejeitando patologia de outro paciente.

## P3 — Histórico de patologias no painel

- [x] T008 Seção "Patologias" em `PatientPeekPanel`, separando em tratamento de
      anteriores.

## Descoberto ao verificar produção

A base tinha **0 patologias marcadas como primária** e **0 protocolos
atribuídos**: `is_primary` nunca teve UI em `src/` (zero ocorrências). Sem um
caminho para marcar, a regra "a principal é decisão clínica" nasceria inerte.

- [x] T009 `is_primary` no POST/PUT de `/patients/:id/pathologies` e no
      normalizador de linha (`shared.ts`).
- [x] T010 Marcar a patologia em tratamento clicando no chip do painel lateral
      (`usePatientPathologies` + `PatientPeekPanel`).
- [x] T011 Seletor de patologia tratada no `ApplyProtocolModal`, limpo ao
      trocar de paciente.

## Pendente (bloqueado)

- [x] T012 Aplicar a 0195 em branch Neon. Feito via MCP do Neon em
      `br-dawn-pond-ac80mdzb`: up, reaplicação e down validados, 6 asserções de
      comportamento passando. (A connection string do repositório é `app_rls`,
      que não é dona das tabelas; o MCP tem ADMIN e resolveu.)
- [x] T013 Aplicar em produção (`purple-union-72678311`). Feito em 26/08/2026
      via MCP Neon; objetos e grants confirmados após aplicar.

## Reconciliação com a sessão paralela (27/08/2026)

Outra sessão recebeu o MESMO pedido e mexeu nos mesmos 4 arquivos de front.
Além disso, um `git stash` ("WIP: unstaged changes before push") levou 115
arquivos não-commitados, incluindo todo o backend deste trabalho, e não foi
restaurado.

- [x] T014 Restaurar do stash os 7 arquivos de backend/tipos. Confirmado antes
      que o stash NÃO toca nenhum dos 4 arquivos que a outra sessão editou, então
      a restauração não desfez o trabalho dela.
- [x] T015 Renumerar 0195→0200 e 0196→0201: a sessão paralela criou uma 0195 e
      uma 0196 com outros nomes. A 0200 já estava aplicada em produção sob o
      número antigo — registrado no MIGRATIONS_STATUS.
