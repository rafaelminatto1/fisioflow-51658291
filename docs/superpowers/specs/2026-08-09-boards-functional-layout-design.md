# Boards funcionais no layout principal

## Objetivo

Unificar a experiência de Boards no layout autenticado do FisioFlow. Todas as rotas de Boards devem exibir a sidebar e o cabeçalho globais, usar dados reais e oferecer interação completa com tarefas.

## Problemas atuais

`BoardsMain` renderiza uma demonstração estática, com colunas e cards fixos no código. Por isso, clicar em um card não executa nenhuma ação e não existe drag-and-drop. Ao criar um board, a aplicação navega para `BoardDetail`, que usa uma apresentação diferente e não está envolvida pelo `MainLayout`/`PageLayout` responsável pela sidebar.

## Arquitetura proposta

As rotas `/boards`, `/boards/new` e `/boards/:boardId` serão envolvidas por um único `PageLayout`/`MainLayout`, configurado com largura total e sem padding duplicado, no limite comum das rotas de Boards. `AuthenticatedAppShell` continuará sendo apenas o shell de providers globais: ele não fornece sidebar ou cabeçalho, não será tratado como layout visual e não será aninhado novamente nas páginas de Boards. As proteções existentes permanecem inalteradas.

`BoardsMain` deixará de manter cards demonstrativos e passará a atuar apenas como resolvedor do board padrão. Ele consulta boards reais não arquivados, escolhe primeiro o favorito e, na ausência dele, o primeiro disponível. A seleção abre o workspace e o seletor superior permite alternar entre boards reais. Quando não houver boards, a página apresenta o estado vazio e a ação de criação. Abas fixas como `tarefas-equipe` e `reengajamento` só existirão se corresponderem a registros reais; IDs e cards pseudoestáticos serão removidos.

`BoardDetail` continuará sendo a camada de orquestração do workspace e dos dados, e `KanbanFull` continuará sendo a implementação funcional do Kanban. `BoardsMain` não recriará cards, seleção de tarefa, estado de modal nem lógica de drag-and-drop. Para Kanban, será usada apenas a instância de `LazyTaskDetailModal` pertencente a `KanbanFull`; a instância controlada por `BoardDetail` atenderá lista e calendário, evitando modais duplicados.

`/boards/new` será uma rota de criação explícita, usando o mesmo formulário/modal de criação disponível no seletor. Ela não chamará `useBoard(undefined)`. Em sucesso, navega para `/boards/:boardId`; em falha, mantém os dados preenchidos, permanece na criação e mostra o erro. Cancelar retorna para o board anterior ou para `/boards`.

## Interações

- Ao criar um board, a aplicação persiste o registro e abre o novo workspace no layout moderno.
- As colunas e tarefas vêm da API existente.
- Arrastar uma tarefa entre colunas ou dentro da mesma coluna usa um único contrato de mutation. Antes da alteração, captura o snapshot do cache; em seguida aplica atualização otimista; em sucesso persiste coluna e posição; em falha reverte o snapshot e mostra toast; ao finalizar invalida e reconcilia os dados do board. A persistência deve ser atômica no endpoint ou mutation para impedir estado parcial. Reordenar colunas recebe a mesma garantia de persistência, rollback, feedback e reconciliação.
- Com filtros ativos, o drag-and-drop ficará desabilitado e a interface explicará que o filtro deve ser limpo antes de reordenar. Isso evita recalcular `order_index` usando apenas um subconjunto e corromper a ordem das tarefas ocultas.
- Clicar em qualquer card abre o modal genérico de tarefa existente. O modal não presume vínculo com paciente e mantém detalhes, checklists, anexos, referências, comentários, auditoria, status, prioridade, tipo, responsável, prazo, etiquetas e dependências.
- Ações específicas de paciente aparecem apenas quando a tarefa possui um vínculo correspondente.
- Criação de tarefa e coluna, filtros, edição, arquivamento, etiquetas e visualizações Kanban/lista/calendário/Gantt permanecem como funcionalidades de regressão: esta mudança não redesenha seus fluxos, mas deve provar que continuam acessíveis e que as ações principais não quebraram.

## Apresentação

Lista, criação e detalhe compartilham sidebar, cabeçalho e navegação globais. O workspace interno preserva o estilo moderno da tela de Boards e não deve renderizar um segundo shell ou uma segunda sidebar global. A sidebar própria do workspace, quando necessária para ferramentas do board, permanece distinta da navegação principal.

## Estados e erros

Carregamento, coleção vazia, board inexistente e falhas da API terão estados distintos. Um `404` mostra “Board não encontrado” e retorno ao padrão; falhas transitórias ou de servidor mostram erro recuperável e ação de tentar novamente. Falha de criação permanece na interface de criação. Operações mutáveis mantêm feedback por toast. Sidebar e cabeçalho globais permanecem montados em loading, vazio, 404 e erro.

## Validação

Testes de integração de rotas e componentes devem confirmar:

- sidebar e cabeçalho globais nas três rotas de Boards;
- seleção do favorito, fallback para o primeiro board real e estado sem boards;
- carregamento de board, colunas e tarefas reais e troca pelo seletor;
- criação em `/boards/new`, preservação do formulário em erro e navegação para o workspace em sucesso;
- abertura do modal genérico ao clicar em uma tarefa sem vínculo de paciente, ausência de ações de paciente nesse caso e presença condicional quando houver vínculo;
- reorder na mesma coluna, movimento entre colunas e reordenação de colunas com atualização otimista, persistência, rollback/toast em falha e reconciliação;
- drag-and-drop desabilitado sob filtros;
- distinção entre 404 e erro recuperável da API;
- smoke de criação de tarefa/coluna, filtros, edição, arquivamento, etiquetas e visualizações existentes;
- ausência de `PATIENT_FLOW_COLUMNS`, cards demonstrativos e IDs fixos na página principal;
- existência de apenas um modal de tarefa por interação.

Como checklist manual de release, após os testes automatizados o fluxo será validado em produção com login real: abrir Boards pela sidebar, confirmar o board padrão, alternar pelo seletor, criar ou acessar um board, abrir uma tarefa genérica e mover um card entre colunas.
