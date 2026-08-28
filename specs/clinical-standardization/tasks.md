# Tasks: Padronização Clínica FisioFlow

## T001-T005: Catálogo Mestre (Database)

- [ ] **T001** Criar migração `0202_procedure_catalog.sql` com tabela `procedure_catalog` + índices + RLS
- [ ] **T002** Criar migração `0203_exercise_catalog.sql` com tabela `exercise_catalog` + índices + RLS
- [ ] **T003** Popular `procedure_catalog` com 80+ códigos (5 categorias × ~16 subcategorias)
- [ ] **T004** Popular `exercise_catalog` com 120+ códigos (6 grupos × ~20 exercícios)
- [ ] **T005** Adicionar colunas `version`, `lexicon_version` nas tabelas para versionamento

## T006-T012: Parser TypeScript (scripts/)

- [ ] **T006** Criar estrutura `scripts/parse-clinical-notes/` com package.json, tsconfig
- [ ] **T007** Criar `scripts/lexicon/procedures.yaml` — dicionário modalidades + regiões + lateralidades
- [ ] **T008** Criar `scripts/lexicon/exercises.yaml` — dicionário exercícios + equipamentos + dosagens
- [ ] **T009** Implementar `parsers/procedureParser.ts` — regex para extrair procedures do texto
- [ ] **T010** Implementar `parsers/exerciseParser.ts` — regex para extrair exercises do texto
- [ ] **T011** Implementar `mappers/catalogMapper.ts` — mapear texto extraído → códigos do catálogo
- [ ] **T012** Implementar `cli.ts` com comandos: `dry-run`, `batch`, `report`, `migrate`

## T013-T017: Validação e Dry-run

- [ ] **T013** Executar dry-run em 100 sessões aleatórias (org_id target)
- [ ] **T014** Gerar relatório JSON: extrações, confiança, amostras por categoria
- [ ] **T015** Revisar false positives/negatives com fisioterapeuta (checklist manual)
- [ ] **T016** Ajustar lexicon v1.1 baseado na revisão
- [ ] **T017** Criar script de validação automatizada (precision/recall por categoria)

## T018-T022: Migração Completa

- [ ] **T018** Criar script `migrate-batches.ts` — processa 500 sessões/batch, idempotente
- [ ] **T019** Executar migração completa (11.947 sessões) em ~24 batches
- [ ] **T020** Verificar integridade: contagem procedures/exercises por sessão vs extrações
- [ ] **T021** Popular `clinical_extractions` via parser (method='parser', lexicon_version='v1.1')
- [ ] **T022** Backup e rollback testado (TRUNCATE + UPDATE sessions)

## T023-T028: Frontend Components

- [ ] **T023** Criar `src/hooks/useProcedures.ts` — hook React Query para procedure_catalog
- [ ] **T024** Criar `src/components/evolution/ProcedureAutocomplete.tsx` — busca fuzzy PT/EN
- [ ] **T025** Criar `src/components/evolution/SessionProceduresPanel.tsx` — painel igual ao de exercícios
- [ ] **T026** Integrar ambos painéis no `SessionEvolutionForm.tsx` (ou componente equivalente)
- [ ] **T027** Adicionar testes: ProcedureAutocomplete (unit), SessionProceduresPanel (integration)
- [ ] **T028** Storybook stories para novos componentes

## T029-T031: Qualidade e Documentação

- [ ] **T029** Testes unitários parser: 50+ casos de teste cobrindo todos os padrões da spec
- [ ] **T030** Documentar API do parser no README (scripts/parse-clinical-notes/README.md)
- [ ] **T031** Atualizar AGENTS.md com convenções do novo catálogo e parser