# Boards — contrato proposto de versionamento

Status: proposta da Fase 1; não aplicada ao banco. Requer inspeção autorizada do schema de produção e dry-run da migration.

## Objetivo

Evitar perda por autosave concorrente e ordem incorreta por reorders simultâneos sem quebrar clientes atuais.

## Alterações aditivas

```sql
ALTER TABLE boards
  ADD COLUMN IF NOT EXISTS order_version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE tarefas
  ADD COLUMN IF NOT EXISTS task_version BIGINT NOT NULL DEFAULT 0;
```

As colunas possuem default e não tornam campos existentes inválidos. Clientes antigos continuam enviando os payloads atuais durante a janela de compatibilidade.

## Atualização de tarefa

Novo cliente envia:

```json
{
  "expected_task_version": 12,
  "idempotency_key": "uuid-do-request",
  "titulo": "Novo título"
}
```

O servidor executa update tenant-scoped com condição `task_version = expected_task_version`, incrementa a versão e retorna a tarefa canônica. Ausência da versão segue temporariamente o comportamento legado e produz telemetria; depois do rollout completo ela passa a ser obrigatória para a UI nova.

Resultados:

- `200`: `{ data: tarefa, task_version: 13 }`;
- `404`: tarefa inexistente ou inacessível;
- `409`: `{ error, code: "TASK_VERSION_CONFLICT", current_version }`;
- retry com a mesma chave retorna o resultado original e não reaplica a mutation.

## Reorder

Reorder de tarefas:

```json
{
  "board_id": "uuid",
  "expected_order_version": 7,
  "idempotency_key": "uuid-do-request",
  "columns": [
    { "column_id": "uuid", "tasks": [{ "id": "uuid", "order_index": 0 }] }
  ]
}
```

Reorder de colunas:

```json
{
  "board_id": "uuid",
  "expected_order_version": 7,
  "idempotency_key": "uuid-do-request",
  "columns": [{ "id": "uuid", "order_index": 0 }]
}
```

Em uma transação, o servidor:

1. bloqueia o board tenant-scoped (`FOR UPDATE`);
2. compara `order_version`;
3. valida que todos os IDs pertencem ao board e que o conjunto afetado é completo;
4. grava todas as posições;
5. incrementa `order_version` uma vez;
6. registra idempotência e retorna ordem/versão canônicas.

Conflito retorna 409 `BOARD_ORDER_CONFLICT`. Timeout é resultado incerto: o cliente consulta o board antes de aceitar outra operação.

## Idempotência

A implementação precisa de armazenamento tenant-scoped com chave composta por organização, operação e `idempotency_key`, hash do payload, status e resposta. Reutilizar a chave com payload diferente retorna 409. Retenção mínima será definida conforme infraestrutura existente; nenhum segredo ou conteúdo de anexo será armazenado nesse registro.

## Rollout

1. confirmar colunas/tipos atuais no Neon de produção por consulta somente leitura;
2. aplicar migration aditiva;
3. publicar API aceitando payload legado e novo;
4. observar telemetria e executar testes de conflito/idempotência;
5. migrar hooks para chaves canônicas e versões;
6. habilitar UI nova por feature flag;
7. tornar versão obrigatória somente depois que não houver cliente antigo relevante.

Rollback de aplicação mantém as colunas extras sem uso. A migration não remove dados; remoção física das colunas não faz parte do mesmo release.
