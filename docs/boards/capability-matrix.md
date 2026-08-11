# Boards — matriz de capacidades observadas

Data do inventário: 2026-08-09
Status: gate da Fase 1; decisões baseadas no código atual, ainda sem migration de versionamento.

## Modelo efetivamente usado

A aplicação possui dois modelos de tarefas:

1. `packages/db/src/schema/tasks.ts`: `task_boards`, `task_columns`, `tasks` e tabelas auxiliares em Drizzle.
2. API de Boards em produção: tabelas SQL legadas `boards`, `board_columns` e `tarefas` criadas pelas migrations `0032` e `0055`.

As rotas `/api/boards` e `/api/tarefas`, os hooks `useBoards`, `useBoardColumns` e `useTarefas`, e o workspace atual usam o segundo modelo. A implementação desta entrega não pode misturar IDs ou persistência entre os dois. Uma eventual migração entre modelos exige projeto próprio e está fora deste gate.

## Capacidades

| Recurso | Contrato atual observado | Decisão | Lacunas bloqueadoras |
|---|---|---|---|
| Listagem de boards | `GET /api/boards?archived=`; escopo por organização; ordena favorito/atualização | corrigir | favorito é global ao board, não por usuário; chave de cache não inclui organização |
| Criação de board | `POST /api/boards`; cria três colunas em CTE | reutilizar com validação | validar comprimento/ícone/imagem; permissões não diferenciadas |
| Edição/favorito | `PATCH /api/boards/:id`; allowlist de campos | corrigir | valores não são validados; qualquer autenticado do tenant pode editar/arquivar |
| Arquivamento | `DELETE /api/boards/:id` faz soft archive | corrigir | sempre retorna sucesso mesmo se board não existir; restauração só por PATCH genérico |
| Colunas | listar/criar/editar/reordenar | corrigir | validação mínima; reorder não valida payload completo/versão |
| Exclusão de coluna | torna `tarefas.column_id = NULL` e depois remove | substituir | cria tarefas órfãs e o primeiro UPDATE não tem escopo por tenant/board |
| Tarefas do board | `GET /api/boards/:id/tarefas` | corrigir | não confirma separadamente existência/acesso ao board; cache não inclui organização |
| Criação/edição | `POST/PATCH /api/tarefas` com JSONB de módulos | corrigir | sem `taskVersion`, fila ou conflito 409; validação parcial |
| Exclusão de tarefa | `DELETE /api/tarefas/:id` físico | fora de escopo para UI nova | impacto/cascata/restauração não definidos; manter compatibilidade sem ampliar uso |
| Duplicação de tarefa | `POST /api/tarefas/:id/duplicate` | caracterizar | confirmar módulos copiados e tenant scope antes de expor em novo fluxo |
| Reorder de tarefas | `POST /api/tarefas/bulk`, transação em produção | corrigir | sem `boardId`, `orderVersion`, conjunto completo ou idempotência |
| Status/tipo/prioridade | strings com enums apenas no TypeScript | corrigir | servidor precisa validar allowlist; coluna não deve inferir status |
| Responsável | `responsavel_id` texto | corrigir | servidor não confirma membro ativo do tenant em toda mutation |
| Etiquetas | CRUD/reorder em `/api/boards`; IDs JSON na tarefa | corrigir | tabelas não possuem migration de criação localizada; validar runtime/schema antes de confiar |
| Checklist | JSONB em `tarefas.checklists`; UI edita draft | corrigir | autosave/versionamento; CRUD não é subrecurso isolado |
| Templates de checklist | endpoints em `/api/boards` | caracterizar | criação das tabelas não foi localizada nas migrations; confirmar infraestrutura real |
| Anexos | JSONB em `tarefas.attachments`; UI aceita metadados | implementar contrato | nenhum endpoint tenant-scoped de upload/download/remoção de objeto foi localizado para tarefas |
| Referências | JSONB `task_references` | corrigir | separar URL externa/Wiki e validar destino/protocolo |
| Comentários | list/create/delete; RLS; delete autor/admin | corrigir | create sem idempotency key; validar menções e existência da tarefa antes do insert |
| Auditoria | tipo/UI e tabela Drizzle do outro modelo | implementar/alinhar | nenhuma rota de auditoria do modelo `tarefas` foi localizada |
| Dependências | IDs em JSONB; conclusão verifica bloqueadores | corrigir | sem prevenção transacional de self-link, duplicata, ciclo ou cross-tenant |
| Vínculo de paciente | `linked_entity_type/id` | corrigir | update precisa validar existência e organização da entidade vinculada |
| Automações | CRUD em `/api/boards` | caracterizar depois do núcleo | tabelas sem migration de criação localizada; execução não faz parte do primeiro rollout |
| Board/Lista/Calendário/Gantt | componentes distintos recebem arrays de tarefas | corrigir | projeções e caches não são canônicos; duas instâncias responsivas do canvas |

## Papéis e autorização observados

Papéis encontrados no frontend: `admin`, `fisioterapeuta`, `estagiario`, `recepcionista` e `paciente`; partes do sistema também reconhecem `owner`. Nas rotas atuais de Boards, `requireAuth` e `organizationId` são a regra predominante. A única autorização fina localizada nesta área é remoção de comentário pelo autor ou `admin`.

Decisão do gate:

- leituras continuam tenant-scoped;
- mutations estruturais (arquivar board, excluir/mover coluna, administrar labels) devem exigir capability administrativa definida centralmente;
- edição operacional de tarefa será permitida apenas aos papéis confirmados pelo modelo central de permissões;
- paciente e usuário somente leitura não recebem mutations;
- UI apenas reflete capabilities devolvidas/derivadas; API continua sendo a autoridade.

Antes de implementar essas restrições, testes de caracterização devem registrar o comportamento dos papéis reais para evitar bloquear fluxos autorizados existentes.

## Cache observado

As chaves atuais misturam:

- `["boards"]`;
- `["boards", boardId]`;
- `["boards", boardId, "columns"]`;
- `["boards", boardId, "tarefas"]`;
- `["tarefas"]` e `["tarefas", tarefaId, "comments"]`.

Elas não incluem organização e representam a mesma tarefa em coleções independentes. A fundação nova está em `src/lib/boards/queryKeys.ts` e `selectors.ts`. A migração dos hooks ocorrerá incrementalmente depois de testes de caracterização e deverá cancelar queries usando o `AbortSignal` do TanStack Query.

## Decisões para a próxima etapa

1. Não criar migration de versão até confirmar o schema real de produção das tabelas legadas.
2. Adicionar testes API para exclusão de coluna, dependências, comentários e vínculo cross-tenant antes de alterar handlers.
3. Definir migration aditiva para `boards.order_version` e `tarefas.task_version` somente após dry-run e consulta ao banco autorizado.
4. Migrar hooks para chaves canônicas por organização sem manter dados do board anterior como placeholder.
5. Tratar anexos e auditoria como contratos novos; não anunciar suporte completo antes dos endpoints seguros.
