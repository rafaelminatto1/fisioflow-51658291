# Limpeza e consolidação do monorepo

**Criado**: 2026-08-10
**Origem**: auditoria de duplicação + verificação contra o banco de produção (`minatto` / branch `production`)
**Status**: F0 entregue; F1 aguardando decisão do dono

## Contexto

Auditoria por leitura estática (3 agentes + `knip` + `tsc`) cruzada com o schema real de
produção. O cruzamento **invalidou** parte dos achados iniciais e **agravou** outros. Esta
spec parte só do que foi verificado contra o banco.

### Achados invalidados pela verificação (não fazer nada a respeito)

`medical_reports`, `medical_report_templates`, `convenio_reports`, `recibos`,
`pre_registration_tokens`, `pre_registrations` e `clinical_resource_suggestions`
**existem em produção, com RLS ativo**. A ausência de `CREATE TABLE` nos arquivos de
`apps/api/migrations/` não implica ausência no banco — o schema foi construído por
caminhos fora desses arquivos. Os `hasTable()` nas rotas são andaime defensivo.
`/api/recibos` responde 401, não 501.

### Achados confirmados

| Fato | Evidência |
| --- | --- |
| 52 de 343 tabelas do schema `public` sem RLS | `pg_tables WHERE NOT rowsecurity` |
| 3 tabelas de backup com dado de paciente no schema público | `backup_appointments_therapist_20260730`, `backup_sessions_therapist_20260730`, `zenfisio_artifact_cleanup_backup_20260730` |
| Sem rastro confiável de migrations aplicadas | `schema_migration_ledger` tem 2 linhas, ambas de 03/ago, contra 237 arquivos |
| Gate de tipo do predeploy era no-op | `tsc -p apps/web/tsconfig.json` com `"files": []` e sem `-b` → 0 arquivos, exit 0 |
| ~11k linhas de duplicação nomeável | 8 refatorações "fatiar monólito" abandonadas + multiplicidades |
| 20 tabelas tocadas por 2 pastas de migration vivas | `packages/db/migrations` × `apps/api/migrations` |

## User stories

**P1 · Como responsável técnico, quero que o CI barre regressão de tipo**, para que
deleção em massa seja segura. → F0

**P1 · Como responsável pelos dados, quero isolamento por organização no nível do banco**,
para que uma rota que esqueça o filtro não vaze dados entre clínicas. → F1

**P2 · Como quem mantém o código, quero uma única implementação por conceito**, para que
alterações não precisem ser feitas em dois lugares e não se corrija a cópia morta. → F2–F4

**P3 · Como quem planeja, quero um só lugar com o que falta fazer**, para que a próxima
pergunta "o que está pendente?" não custe uma auditoria. → F5–F6

## Acceptance scenarios

1. Um PR que introduza um erro de tipo novo **falha** no predeploy. (F0)
2. `SELECT count(*) FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity` retorna 0,
   descontadas tabelas sem tenant. (F1)
3. Nenhuma tabela `backup_*` ou `*_backup_*` no schema `public`. (F1)
4. `pnpm deadcode` não lista as pastas fatiadas mortas. (F2–F3)
5. Nenhum import cruza fronteira de workspace por caminho relativo. (F4)
6. Uma pasta de migration viva por domínio, com dono declarado por tabela. (F5)

## Fora de escopo

Unificar os 3 sistemas de feature flag vivos, consolidar as 8 camadas de wrapper de AI e
escolher entre as 3 versões de `ProcedureChecklistBlock` — cada um é um projeto próprio,
com risco médio, e não cabe numa limpeza.
