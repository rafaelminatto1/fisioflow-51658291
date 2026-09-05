# Plano técnico: sync clínico ZenFisio → MoocaFisio

## Estado atual
- Extração usa Chrome local/CDP na porta 9223.
- `scripts/sync-zenfisio-daily.mjs` já possui timeout e checkpoint clínico.
- Importador relacional existente não deve ser substituído durante a validação.
- Staging JSONB 0224 já foi criado no código e validado em branch Neon descartável.
- O repositório possui alterações preexistentes não relacionadas; cada commit deve conter somente arquivos da tarefa.

## Arquitetura final
1. Chrome/CDP extrai calendário e histórico clínico.
2. Snapshot bruto fica em diretório temporário fora do Git.
3. Normalizador gera IDs, datas, status e fingerprint.
4. Staging JSONB grava payload, metadados e run.
5. Reconciliação relacional aplica pacientes/appointments.
6. Extrator clínico resolve links de evolução e grava sessões.
7. Verificador lê o destino e produz contagens de invariantes.
8. Checkpoint só avança após todas as etapas críticas.
9. Cron experimental roda em horário separado; cron existente permanece fallback.

## Ordem de implementação
- T001: verificar dependências e corrigir execução Node/pnpm sem restaurar deleções alheias.
- T002: estabilizar normalizador/status/fingerprint com TDD.
- T003: aplicar 0224 na branch Neon de validação e verificar RLS/índices.
- T004: executar staging sintético e teste de idempotência.
- T005: integrar staging opt-in ao orquestrador.
- T006: corrigir parser clínico para links de `/appointments/details/<id>` e `/evolutions/edit/<id>`.
- T007: adicionar reconciliação staging→appointment e appointment_id.
- T008: validar status/data/paciente/appointment/session e ausência de financeiro.
- T009: executar dry-run real, depois apply controlado do intervalo autorizado.
- T010: instalar cron JSONB shadow; somente promover após dois runs sem divergência.

## Gates
- Nunca habilitar modo autoritativo ou soft-delete.
- Nunca importar financeiro.
- Nunca imprimir payload clínico.
- Nunca aplicar migration de produção sem branch/backup e leitura de confirmação.
- Novo cron deve ser interativo e depender de Chrome logado.
