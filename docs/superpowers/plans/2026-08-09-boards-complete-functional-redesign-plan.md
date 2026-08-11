# Plano de implementação — revisão completa de Boards

Especificação: `docs/superpowers/specs/2026-08-09-boards-complete-functional-redesign-design.md`

## Estratégia

Executar em seis fases pequenas, mantendo frontend e API utilizáveis. Cada fase começa com testes de caracterização, implementa contratos mínimos e termina com typecheck, lint, testes focados e smoke. Mudanças visuais só avançam depois dos contratos e do cache canônico.

## Fase 1 — Inventário, contratos e fundação

### 1.1 Inventariar capacidades existentes

- Mapear rotas, hooks, tipos, schema e componentes de boards, colunas, tarefas, etiquetas, checklist, anexos, referências, comentários, auditoria, dependências e vínculo de paciente.
- Produzir `docs/boards/capability-matrix.md` com decisão `reutilizar`, `corrigir`, `implementar` ou `fora de escopo`.
- Registrar papéis reais e matriz recurso × ação.
- Confirmar semântica de favorito, arquivamento, status versus coluna e datas.
- Gate: nenhuma funcionalidade sem contrato confirmado segue para UI.

### 1.2 Criar chaves canônicas e seletores

Arquivos esperados:

- `src/lib/boards/queryKeys.ts`
- `src/lib/boards/selectors.ts`
- `src/lib/boards/queryKeys.test.ts`
- `src/lib/boards/selectors.test.ts`

Implementar chaves com organização, board, tarefa e subrecurso. Centralizar normalização e projeções para Board/Lista/Calendário/Gantt. Impedir placeholder do board anterior e respostas fora de ordem.

### 1.3 Introduzir versionamento retrocompatível

- Definir `taskVersion` e `orderVersion` no schema/API.
- Criar migração aditiva e backfill seguro.
- Manter clientes antigos funcionando durante rollout.
- Adicionar respostas 409 para versão divergente.
- Testar escopo multi-tenant e idempotência.

### Verificação da fase

- testes unitários de chaves, seleção, normalização e versões;
- testes API para 400/403/404/409 e IDs externos ao tenant;
- migração up/down ou rollback operacional documentado;
- build e smoke sem ativar nova UI.

## Fase 2 — Boards e colunas

### 2.1 Consolidar gestão de boards

- Corrigir distinção entre vazio, 404 e falha transitória.
- Confirmar criação em `/boards/new`, edição, favorito e arquivamento.
- Preservar formulário em falha.
- Garantir seleção determinística e ausência de board arquivado.
- Adicionar capabilities server-driven às ações.

### 2.2 Consolidar colunas

- Criar/renomear/configurar coluna com validação.
- Implementar reorder de colunas usando `orderVersion` e chave idempotente.
- Serializar reorder por board.
- Em timeout, bloquear nova operação, reconciliar e só então liberar.
- Implementar exclusão com destino obrigatório quando houver tarefas.
- API move tarefas e remove coluna na mesma transação.

### Testes da fase

- B01, B02 e C01 da especificação;
- reorder, conflito 409, timeout incerto e retry idempotente;
- exclusão sem destino não altera dados;
- destino de outro board/tenant retorna erro sem enumeração;
- reload confirma estado persistido.

## Fase 3 — Núcleo da tarefa e autosave

### 3.1 Fila global por tarefa

Arquivos esperados:

- `src/hooks/boards/useTaskAutosaveQueue.ts`
- `src/lib/boards/taskPatchQueue.ts`
- respectivos testes.

Implementar uma fila serial por tarefa. Texto usa debounce; selects entram imediatamente. Alterações durante request formam o próximo patch. Estados: dirty, pending, saved e error. Retry reutiliza idempotency key. Conflito preserva draft e oferece reaplicar ou descartar.

### 3.2 Modal genérico

- Separar shell, navegação e módulos do `TaskDetailModal`.
- Manter uma única instância por interação.
- Corrigir foco, retorno de foco, Escape e confirmação de descarte.
- Exibir estados reais de salvamento.
- Agrupar abas excedentes em “Mais” em telas estreitas.
- Condicionar ações de paciente ao vínculo válido.

### 3.3 Campos e catálogos

- Validar status, tipo, prioridade, responsável e etiquetas no tenant.
- Definir comportamento de valores desativados.
- Manter coluna e status como atributos explícitos, sem inferência pelo nome.

### Testes da fase

- T01, T02 e A01;
- debounce, fila, resposta fora de ordem, 409, retry e fechamento;
- tarefa genérica sem controles clínicos;
- vínculo sintético válido e rejeição cross-tenant;
- mouse e teclado abrem exatamente um modal.

## Fase 4 — Módulos completos do modal

### 4.1 Checklist

- CRUD de listas e itens, conclusão e ordenação.
- Persistir pela fila versionada da tarefa.
- Validar campos vazios e confirmação de remoção com conteúdo.

### 4.2 Anexos

- Implementar/confirmar backend tenant-scoped e storage R2.
- Validar MIME e tamanho no servidor.
- Upload com progresso, retry idempotente, download autorizado e remoção de objeto/metadado.
- Normalizar nomes e impedir chaves escolhidas pelo cliente.

### 4.3 Referências e Wiki

- Separar referência URL de página Wiki.
- Validar protocolos e pertença da Wiki ao tenant.
- CRUD com estados independentes.

### 4.4 Comentários

- Listar, criar com idempotency key e remover conforme autoria/papel.
- Validar menções no tenant.
- Evitar duplicação em retry.

### 4.5 Auditoria

- Implementar/confirmar fonte somente leitura.
- Registrar eventos definidos na especificação.
- Exibir ator, ação e timestamp sem expor conteúdo sensível desnecessário.

### 4.6 Dependências

- Relação direcionada bloqueada → bloqueadora.
- Bloquear self-link, duplicata, cross-tenant e ciclos em transação.
- Definir efeito de arquivamento e conclusão forçada auditada.

### Testes da fase

- M01–M06 para CRUD, loading, vazio, erro, autorização e reload;
- upload inválido, interrompido e repetido;
- comentário repetido idempotente;
- ciclos simples e transitivos;
- falha de um módulo não inutiliza o restante do modal.

## Fase 5 — Visualizações e redesign responsivo

### 5.1 Eliminar duplicação de canvas

- Extrair `BoardWorkspace`, `BoardSwitcher` e `BoardCanvas`.
- Renderizar uma única instância funcional em todos os breakpoints.
- Transformar resumo interno em painel recolhível/sheet.
- Manter sidebar global ou drawer mobile.

### 5.2 Barra operacional e hierarquia visual

- Cabeçalho compacto.
- Barra operacional com board, views, busca, filtros, membros e ações.
- Canvas usa espaço disponível e preserva navegação.
- Persistir view/filtros relevantes na sessão.

### 5.3 Board, Lista, Calendário e Gantt

- Consumir seletores do cache canônico.
- Abrir o mesmo detalhe e refletir mutations entre views.
- Tratar tarefas sem prazo explicitamente.
- Manter edição temporal avançada fora da flag até contrato aprovado.

### 5.4 Acessibilidade

- Movimento por teclado com instruções e live region.
- Alvos touch mínimos.
- Rótulos de ícones, foco visível e mensagens associadas.
- Testar cinco viewports e WCAG 2.2 AA essencial.

### Testes da fase

- V01 e X01;
- uma única instância de canvas/modal;
- troca rápida de board não mostra dados anteriores;
- filtros pausam reorder e explicam recuperação;
- Playwright desktop, tablet e mobile;
- axe sem violações críticas nas jornadas.

## Fase 6 — Rollout e produção

### 6.1 Preparação

- Feature flag por organização.
- Telemetria de 4xx/5xx, conflito, rollback, upload e autosave.
- Dry-run de migrations e Workers.
- Checklist de rollback frontend/API/schema.

### 6.2 Playwright produtivo isolado

- Exigir organização allowlisted, flag `PRODUCTION_BOARDS_E2E=1`, usuário e paciente sintéticos.
- Criar `E2E-BOARDS-<runId>` e registrar inventário/IDs.
- Executar todos os fluxos descritos na especificação.
- Recarregar após mutations críticas.
- Cleanup em `finally` com retries.
- Remover objetos/metadados e subrecursos removíveis.
- Se board só puder ser arquivado, registrar owner e purge em até 30 dias.
- Falha de limpeza bloqueia aceite.

### 6.3 Publicação gradual

- Publicar API retrocompatível.
- Publicar frontend com flag desligada.
- Ativar na organização sandbox e validar.
- Expandir gradualmente após métricas estáveis.
- Atualizar matriz requisito → teste → evidência → versões.

## Comandos de verificação por entrega

Executar conforme os pacotes afetados:

```bash
pnpm exec tsc --noEmit
pnpm --dir apps/api exec tsc --noEmit
pnpm exec eslint <arquivos-alterados>
pnpm exec vitest run <testes-frontend-afetados>
pnpm --dir apps/api exec vitest run <testes-api-afetados>
pnpm --filter fisioflow-web build
pnpm --dir apps/api exec wrangler deploy --dry-run --env production
```

Antes de produção, executar o conjunto Playwright de Boards e os testes de regressão de autenticação, Agenda e shell global.

## Definição de pronto

- matriz de capacidades aprovada e atualizada;
- requisitos B01–P01 rastreados para testes;
- typecheck, lint, testes, build e dry-run aprovados;
- nenhuma funcionalidade mockada em rota real;
- produção validada somente no tenant sandbox;
- cleanup completo ou parcial formalmente autorizado;
- versões de GitHub, frontend e API registradas;
- rollback testado ou demonstrado por dry-run operacional.
