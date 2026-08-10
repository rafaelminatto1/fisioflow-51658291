# Revisão funcional completa e redesign de Boards

## Objetivo

Revisar, corrigir e aprimorar ponta a ponta toda a área de Boards do FisioFlow. O trabalho abrange gestão de boards e colunas, ciclo completo das tarefas, colaboração, visualizações, responsividade, acessibilidade, persistência e tratamento de erros. A validação de produção usará um board temporário isolado, sem modificar boards reais.

## Princípios

- Corrigir contratos e fluxos antes de consolidar o redesign visual.
- Reutilizar APIs e componentes existentes quando seus contratos forem adequados.
- Substituir duplicação ou estado paralelo quando isso causar divergência funcional.
- Manter uma única fonte de dados para Board, Lista, Calendário e Gantt.
- Não presumir que uma tarefa esteja vinculada a paciente.
- Toda mutation deve fornecer resultado confirmado, falha recuperável e reconciliação do cache.
- Operações estruturais e destrutivas nunca podem descartar dados silenciosamente.

## Escopo funcional

### Gestão de boards

- entrada por `/boards`, seleção do favorito e fallback para o primeiro board;
- estados de carregamento, coleção vazia, 404 e indisponibilidade da API;
- criação, edição, descrição, favorito, troca entre boards e configurações;
- duplicação e recuperação somente se os contratos existentes realmente oferecerem suporte;
- arquivamento preservando tarefas e retorno seguro ao board padrão;
- criação explícita em `/boards/new`, preservando o formulário em falha;
- sidebar e cabeçalho globais presentes em todas as rotas e estados.

### Colunas

- criação, renomeação, cor, ordenação e configuração;
- drag-and-drop persistido com atualização otimista e rollback;
- exclusão de coluna com tarefas exige mover as tarefas para um destino ou cancelar;
- nenhuma exclusão estrutural pode deixar tarefas órfãs;
- regras e permissões validadas na interface e na API.

### Tarefas e modal genérico

- criação rápida e criação completa;
- abertura consistente por card, Lista, Calendário e Gantt;
- título, descrição, status, prioridade, tipo, responsável, prazo e etiquetas;
- checklists, anexos, wiki/referências, comentários, auditoria e dependências;
- vínculos e ações de paciente somente quando houver relacionamento válido;
- autosave com estados reais `salvando`, `salvo` e `erro`, sem feedback antecipado;
- confirmação ao fechar ou descartar alterações ainda não persistidas;
- módulos internos com loading e erro independentes, de modo que uma falha não inutilize todo o modal;
- navegação responsiva, sem abas truncadas: itens prioritários visíveis e excedentes agrupados em “Mais”.

### Regras específicas

- dependências bloqueiam autorreferência, duplicação e ciclos;
- anexos validam tipo e tamanho, exibem progresso e permitem repetição após falha;
- comentários usam envio idempotente para evitar duplicação;
- auditoria é somente leitura e identifica ator, ação e horário;
- permissões de leitura e mutation são confirmadas no cliente e no servidor.

### Manipulação, filtros e cache

- reorder dentro de uma coluna e movimento entre colunas usam mutation atômica;
- atualização otimista captura snapshot, aplica o novo estado, reverte em falha e invalida ao finalizar;
- filtros ativos desabilitam reorder e explicam como reativá-lo;
- busca e filtros não recalculam ordem usando subconjuntos ocultos;
- troca de board nunca mantém dados visíveis do board anterior durante o carregamento;
- visualização e filtros relevantes são preservados durante a sessão.

### Visualizações

Board, Lista, Calendário e Gantt consomem a mesma coleção normalizada. Alterar uma tarefa em qualquer visualização atualiza o mesmo cache e abre o mesmo detalhe genérico. Cada visualização precisa suportar ao menos abertura, edição e retorno coerente ao contexto anterior. Funcionalidades específicas já existentes permanecem disponíveis e são cobertas contra regressão.

## Arquitetura

`BoardDetail` permanece como orquestrador de rota e dados, mas não duplica as quatro visualizações entre desktop e mobile. A composição será dividida em unidades com contratos claros:

- `BoardWorkspace`: estado de navegação, visualização ativa e composição;
- `BoardSwitcher`: seleção, criação e ações do board;
- `BoardCanvas`: renderização da visualização selecionada;
- `TaskDetailModal`: edição genérica e módulos condicionais;
- hooks de query/mutation: cache, persistência, rollback e invalidação;
- API: validação, escopo por organização, idempotência e transações.

Um único componente de workspace recebe board, colunas, tarefas, membros e ações. A responsividade muda apenas o contêiner e os controles, sem montar cópias concorrentes do Kanban ou de seus modais.

Os módulos do detalhe carregam sob demanda, mas compartilham a mesma identidade e versão da tarefa. Cada módulo mantém seu próprio estado assíncrono e comunica mutations pelo contrato comum de tarefa.

### Propriedade de estado e limites

| Unidade | Responsabilidade | Estado possuído | Não deve possuir |
|---|---|---|---|
| `BoardDetail` | boundary de rota, autenticação e IDs ativos | `boardId` derivado da rota | cópias de tarefas ou estado de formulários |
| Query cache | server state canônico | board, tarefas e subrecursos versionados | estado visual transitório |
| `BoardWorkspace` | composição e controles | view, filtros, painel e seleção visual | server state duplicado |
| `BoardCanvas` | projeção da view | somente interação própria da view | fetch independente da coleção canônica |
| `TaskDetailModal` | edição da tarefa identificada | draft, dirty e estado das abas | cópia permanente fora do ciclo do modal |
| Hooks | contratos de leitura/mutation | snapshots e contexto da mutation | navegação ou layout |

### Identidade do cache

As chaves canônicas incluem `organizationId`, `boardId` e, quando aplicável, `taskId`: `boards(org)`, `board(org, boardId)`, `boardTasks(org, boardId)`, `task(org, boardId, taskId)` e `taskResource(org, boardId, taskId, resource)`. Lista, Calendário e Gantt são seletores derivados, não caches independentes.

Ao trocar de board, queries do anterior são canceladas e seu conteúdo não é usado como placeholder. Respostas carregam versão/revisão e respostas fora de ordem não substituem uma revisão mais nova. Mutations atualizam a entidade canônica e todas as projeções derivadas; rollback restaura somente o snapshot pertencente à mutation que falhou.

## Invariantes de domínio

- Um board arquivado não participa da seleção padrão e não aceita novas mutations comuns.
- O board padrão é o primeiro favorito acessível segundo a ordem estável da API; sem favorito, é o primeiro acessível nessa mesma ordem.
- Toda coluna pertence a exatamente um board e toda tarefa de board referencia uma coluna desse mesmo board.
- `column_id` determina a posição no Kanban; `status` é um atributo funcional da tarefa e não pode ser inferido silenciosamente pelo nome da coluna. Se uma configuração mapear coluna para status, a mutation atualiza ambos explicitamente.
- Favorito é preferência do usuário quando o contrato suportar isso; se atualmente for global ao board, a etapa de inventário registra a limitação e decide migração antes do redesign.
- Arquivamento é reversível; exclusão definitiva, recuperação administrativa e duplicação ficam fora de escopo até o gate de capacidades aprovar contratos próprios.
- Datas são persistidas em UTC e apresentadas em `America/Sao_Paulo`, respeitando a preferência futura do tenant. Data sem hora é tratada como data civil; tarefas sem prazo aparecem na Lista/Board e em uma seção “Sem prazo”, nunca em posição temporal inventada no Calendário/Gantt.

## Gate de capacidades e contratos

A etapa 1 produz e aprova uma matriz executável antes de qualquer redesign. Nenhum controle será exibido como funcional sem contrato confirmado. Para cada linha, a decisão obrigatória é `reutilizar`, `corrigir`, `implementar contrato` ou `fora de escopo`.

| Capacidade | Contrato observado | Operações mínimas desta entrega | Gate |
|---|---|---|---|
| Boards | API/hook de listar, obter, criar, atualizar e arquivar | CRUD não destrutivo, favorito, seleção | confirmar semântica de favorito/arquivamento |
| Configuração do board | campos de nome, descrição, ícone, cor e preferências observadas | editar somente campos confirmados; sem novo catálogo global | validar autorização e defaults |
| Colunas | API/hook de CRUD e reorder | criar, renomear, ordenar, excluir com destino | adicionar regra transacional de destino |
| Configuração da coluna | nome, cor, ordem e eventual mapeamento de status | editar valores do próprio board | confirmar se status é apenas atributo da tarefa |
| Tarefa núcleo | `tarefas` com create/update/delete/bulk | criar, editar, abrir; arquivar logicamente somente após gate seguro | exclusão definitiva fora de escopo; definir versão/idempotência |
| Status/tipo/prioridade | enums/catálogos atualmente consumidos pela tarefa | atribuir valores ativos; administrar catálogo somente se já houver contrato próprio | rejeitar valor inválido/desativado no servidor |
| Responsável | membros acessíveis da organização | atribuir/remover responsável ativo do tenant | impedir IDs externos/inativos conforme política real |
| Etiquetas | labels pertencentes ao board | criar/editar/ordenar/desativar se contrato suportar; atribuir/remover na tarefa | preservar labels desativadas no histórico e impedir nova atribuição |
| Checklists | JSON persistido na tarefa | criar/renomear/remover lista; criar/editar/concluir/ordenar/remover item | corrigir autosave e validação |
| Anexos | metadados JSON atualmente expostos | upload, progresso, download e remoção tenant-scoped | implementar ou confirmar storage seguro antes de habilitar |
| Referências | `task_references` JSON | adicionar, validar, abrir e remover URL/referência wiki | separar URL externa de página wiki |
| Comentários | endpoints list/create/delete | listar, criar idempotente e remover conforme autoria/admin | confirmar menções e autorização |
| Auditoria | UI existente; contrato a inventariar | listar eventos somente leitura | implementar contrato se não houver fonte confiável |
| Dependências | IDs JSON e bloqueio de conclusão | adicionar/remover, detectar ciclo e exibir direção | implementar validação transacional server-side |
| Paciente | `linked_entity_type/id` | vincular/desvincular se autorizado e abrir entidade | validar tenant e existência no servidor |
| Views | componentes Board/Lista/Calendário/Gantt | matriz mínima abaixo | caracterizar antes de alterar |

Se o inventário provar que anexos ou auditoria não possuem backend seguro, a etapa correspondente implementa primeiro o contrato e seus testes; não haverá persistência apenas local. Duplicação, recuperação administrativa, exclusão definitiva e planejamento avançado de Gantt permanecem fora de escopo desta entrega.

### Contratos mínimos dos módulos

- **Checklist:** títulos e itens não vazios, ordem determinística, conclusão persistida e remoção confirmada quando houver conteúdo. O JSON inteiro participa da fila global e do versionamento da tarefa para evitar last-write-wins.
- **Anexos:** MIME detectado no servidor, tamanho máximo definido no gate a partir da infraestrutura atual, nome normalizado, chave R2 tenant-scoped, download autorizado/assinado, remoção de metadado e objeto, retry sem duplicar. Extensão do arquivo não é fonte de verdade.
- **Referências:** tipo `url` ou `wiki`; URL normalizada com protocolos permitidos; wiki validada dentro do tenant; CRUD e estados vazio/loading/error.
- **Comentários:** conteúdo não vazio, `idempotencyKey`, autor imutável, lista ordenada, exclusão apenas por autor ou papel administrativo e menções validadas no tenant.
- **Auditoria:** eventos de criação, alteração de campos, reorder, comentário, anexo, dependência e arquivamento; ator, timestamp UTC, ação e resumo seguro; somente leitura e retenção conforme política já vigente.
- **Dependências:** relação direcionada `blockedTaskId -> blockerTaskId`; ambas no mesmo tenant, sem self-link, duplicata ou ciclo; validação e gravação na mesma transação. Tarefa bloqueada não conclui sem permissão/ação explícita já auditada. Arquivar bloqueador mantém histórico e remove o bloqueio ativo segundo regra registrada.
- **Paciente:** vínculo opcional e único do tipo suportado; servidor valida paciente e tarefa na mesma organização. Desvincular não apaga dados clínicos nem a tarefa.

Arquivamento lógico de tarefa, se aprovado no gate, exige confirmação, capacidade administrativa/editorial definida, `archivedAt/archivedBy`, remoção das queries normais e restauração explícita. Checklists, comentários, anexos, referências e auditoria são retidos; objetos R2 não são removidos no arquivamento. Arestas de dependência deixam de bloquear tarefas ativas, mas permanecem no histórico auditável. Exclusão definitiva e cascata física não fazem parte desta entrega.

## Autorização e isolamento

A etapa 1 materializa a matriz de papéis reais do sistema; nomes inventados não serão codificados. Até essa confirmação, o baseline é:

| Ação | Membro com edição | Administrador/gestor | Somente leitura |
|---|---:|---:|---:|
| Ler board/tarefa/subrecursos | sim | sim | sim |
| Criar/editar tarefa, checklist, referência e comentário | sim | sim | não |
| Mover tarefa/coluna | sim | sim | não |
| Remover comentário próprio | sim | sim | não |
| Remover comentário de terceiro, coluna ou board | não | sim | não |
| Anexar/remover arquivo próprio | sim | sim | não |
| Ver auditoria | conforme permissão real | sim | conforme permissão real |
| Vincular paciente | conforme permissão clínica real | sim | não |

A UI apenas reflete capacidades devolvidas pelo servidor; nunca é o controle de segurança. Toda rota valida a cadeia `organization -> board -> task -> subrecurso`. IDs de responsável, destino, dependência, paciente, wiki e arquivo também são verificados no tenant e, quando exigido, no mesmo board. Recursos inacessíveis retornam 404 para evitar enumeração; usuário autenticado que conhece o recurso mas não pode executar uma ação autorizável retorna 403 conforme política central. Nenhum payload pode escolher `organizationId` efetivo.

## Concorrência, reorder e autosave

### Reorder

Reorder de tarefas recebe `boardId`, `taskId`, origem, destino, ranks completos das colunas afetadas, `expectedOrderVersion` e `idempotencyKey`. Reorder de colunas recebe `boardId`, lista completa de `columnId/rank`, a mesma versão agregada de ordenação do board e sua própria chave idempotente. `orderVersion` é um contador do agregado de ordenação do board, distinto da versão de conteúdo de cada tarefa. O servidor valida pertença, trava o board e grava todo o conjunto em uma transação, retornando a nova `orderVersion` e ordem canônica. Versão divergente retorna 409 e o cliente desfaz somente sua mutation, refaz a query e informa o conflito.

O cliente serializa estritamente reorder por board; uma nova operação só começa após resposta definitiva e reconciliação da anterior. Request cancelada ou timeout é resultado incerto: a UI bloqueia novo reorder, consulta o estado canônico e somente então libera a fila. Resposta obsoleta nunca sobrescreve `orderVersion` superior. Falha de rede permite retry com a mesma chave idempotente.

### Autosave

Existe uma fila estritamente serializada por tarefa para todos os patches do núcleo, inclusive escalares, etiquetas, dependências e blocos JSON de checklist/referências. Campos de texto usam debounce de 600–1000 ms; selects entram imediatamente na mesma fila. Alterações locais ocorridas enquanto um request está pendente são acumuladas e enviadas como o próximo patch após confirmação da versão anterior. Cada request envia `expectedTaskVersion` e token da edição; a resposta atualiza a versão somente se corresponder à cabeça da fila. 409 pausa a fila, preserva o draft, recarrega o servidor e oferece reaplicar por patch ou descartar; falha de rede mantém `dirty/error` e retry explícito com a mesma chave idempotente.

Estados são distintos: `dirty` (local não enviado), `pending` (request ativo), `saved` (versão confirmada) e `error`. Fechar com `dirty` exige confirmar descarte; fechar com `pending` aguarda/cancela de modo seguro e informa o usuário. Mutations de comentários/anexos são independentes e não marcam o núcleo como salvo.

## Experiência visual

A página terá três níveis:

1. cabeçalho compacto com nome, descrição, favorito, atualização e menu;
2. barra operacional fixa com seletor, visualizações, busca, filtros, pessoas e ações principais;
3. canvas amplo com a visualização ativa.

A sidebar global continua sempre presente no desktop. O resumo interno do workspace deixa de reservar permanentemente parte do canvas e passa a ser um painel recolhível sob demanda. Em telas menores, o mesmo conteúdo abre em sheet. Não haverá segundo shell global.

“Nova tarefa” oferece criação rápida com acesso imediato aos detalhes. Clique no card abre o modal; o menu do card oferece ações rápidas sem conflitar com clique ou drag. O drag mostra estado visual e feedback de persistência. Falhas revertem o estado com mensagem objetiva.

## Acessibilidade

- foco inicial e retorno de foco previsíveis em modal, menu e sheet;
- fechamento por `Esc`, respeitando alterações não persistidas;
- alternativa por teclado para movimentação e ordenação;
- nomes acessíveis para botões de ícone;
- contraste, foco e estados disabled perceptíveis;
- mensagens de erro associadas aos respectivos campos;
- navegação completa sem mouse nos fluxos principais.

Breakpoints de aceite: 360×800 e 390×844 (mobile), 768×1024 (tablet), 1366×768 e 1600×1000 (desktop). No mobile a sidebar global é drawer acionável, não elemento permanentemente visível. Alvos interativos têm ao menos 44×44 CSS px quando destinados a toque.

Movimentação por teclado segue padrão explícito: focar card/coluna, iniciar movimento pelo comando anunciado, mover entre posições/colunas, confirmar ou cancelar. Uma live region anuncia item selecionado, destino, sucesso, conflito e rollback. O teste exige zero violações críticas do axe nas jornadas e contraste WCAG 2.2 AA para texto/controles essenciais.

## Matriz mínima das visualizações

| Capacidade | Board | Lista | Calendário | Gantt |
|---|---:|---:|---:|---:|
| Abrir detalhe | sim | sim | sim | sim |
| Criar tarefa | sim | sim | sim, com data | sim, com intervalo quando suportado |
| Editar núcleo | modal comum | modal comum | modal comum | modal comum |
| Reorder/alterar coluna | sim | ação explícita | via modal | via modal |
| Alterar prazo visualmente | fora do gate inicial | campo/modal | somente se contrato atual suportar | somente se contrato atual suportar |
| Busca/filtros | sim | sim | sim | sim |
| Tarefa sem prazo | coluna normal | seção normal | grupo “Sem prazo” | grupo “Sem prazo” |

Edição temporal por arraste e dependências desenhadas no Gantt só entram se o inventário comprovar contrato atual confiável; caso contrário ficam explicitamente fora de escopo.

## Erros e segurança dos dados

- 404 e falha transitória possuem mensagens e ações distintas;
- formulários preservam valores após falha;
- mutations exibem estado pendente e bloqueiam duplicação quando necessário;
- reorder completo afetado é persistido em uma transação;
- exclusão e arquivamento exigem confirmação proporcional ao impacto;
- tarefas nunca ficam órfãs após alterações de coluna;
- escopo de organização é obrigatório em todas as queries e mutations;
- falha parcial de módulo não encerra nem corrompe o restante do detalhe.

## Estratégia de implementação

O trabalho será entregue em etapas verificáveis:

1. fundação: inventário de contratos, identidade/normalização do cache, versões e testes de caracterização;
2. gestão de boards e colunas sobre o cache canônico;
3. tarefas, fila de autosave e modal completo;
4. visualizações, busca e filtros sobre as projeções compartilhadas;
5. redesign responsivo e acessibilidade;
6. deploy e auditoria final em produção.

Cada etapa deve manter o build utilizável e passar seus testes antes da próxima. Não serão introduzidos mocks em rotas de produção para simular funcionalidades ausentes.

Cada etapa possui gate: matriz e testes de caracterização aprovados; API retrocompatível publicada; UI sob feature flag por organização; telemetria de erro/conflito ativa; smoke aprovado; flag ampliada gradualmente. Migrações são aditivas, possuem rollback/backfill documentado e não removem colunas antigas no mesmo release. Em regressão, desliga-se a flag e reverte-se Worker/frontend sem apagar dados. O modelo canônico de cache e versões precede os módulos e views que dependem dele.

## Validação automatizada

### Unidade

- seleção do board padrão;
- transformação e normalização de tarefas;
- reorder na mesma coluna e entre colunas;
- detecção de dependências inválidas e ciclos;
- regras de exclusão e destino de tarefas.

### Integração

- queries e mutations com escopo do board;
- atualização otimista, rollback e reconciliação;
- criação e edição preservando formulários em erro;
- módulos do modal com falhas independentes;
- estados 404, vazio e erro recuperável;
- única instância funcional do canvas e do modal;
- consistência entre as quatro visualizações.

### Playwright local

- jornadas completas em desktop e mobile;
- mouse e teclado;
- foco, nomes acessíveis e contraste básico;
- criação, edição, reorder, filtros e navegação;
- checklists, anexos, comentários, referências, auditoria e dependências;
- ações condicionais com e sem vínculo de paciente.

## Validação em produção

O teste autenticado só executa em organização sandbox explicitamente allowlisted e com `PRODUCTION_BOARDS_E2E=1`. Usa prefixo `E2E-BOARDS-<runId>`, usuário de teste autorizado e, para vínculo, apenas paciente sintético previamente designado por ID em configuração segura. Ausência de qualquer guard rail aborta antes da primeira mutation. O harness registra o inventário inicial e cada ID antes/depois da mutation. Nesse board:

1. cria e edita colunas;
2. cria tarefas genéricas e, quando possível, uma tarefa com vínculo válido;
3. percorre todos os campos e módulos do modal;
4. adiciona e remove conteúdo de teste em checklist, comentário, referência, anexo e dependência;
5. move tarefas dentro e entre colunas e confirma persistência após reload;
6. valida busca, filtros e Board/Lista/Calendário/Gantt;
7. verifica desktop, mobile e teclado;
8. limpa subrecursos removíveis e arquiva/remove o board conforme o contrato seguro, confirmando que boards preexistentes não foram alterados.

Cleanup roda em `finally`, com retries limitados e verificação pós-limpeza: remove objetos R2 e metadados, referências, comentários, dependências e demais artefatos removíveis; eventos de auditoria imutáveis podem permanecer apenas como registros do run ID, segundo a retenção vigente. Arquivos de teste são sintéticos e não contêm dados clínicos.

Se não existir exclusão segura de board, o fallback formal é arquivá-lo, provar que ele não aparece em nenhuma query/seleção normal e registrar `cleanup parcial — board arquivado`. Esse resíduo recebe owner operacional, run ID e prazo máximo de 30 dias para purge por processo administrativo aprovado. `Cleanup completo` significa inventário idêntico exceto auditoria imutável; `cleanup parcial autorizado` inclui apenas o board arquivado catalogado. Qualquer outro resíduo ou ausência de owner/prazo falha a execução e bloqueia o aceite.

## Cenários de aceite e rastreabilidade

Cada requisito recebe um ID e é ligado a teste automatizado. Cenários mínimos:

- **B01:** dado usuário autorizado sem board favorito, quando abre `/boards`, então o primeiro board acessível abre e permanece após reload.
- **B02:** dado board inexistente, quando API retorna 404, então UI mostra retorno ao padrão; dado 5xx, mostra retry sem rotular como inexistente.
- **C01:** dada coluna com tarefas, quando administrador solicita exclusão sem destino, então API rejeita 409/422 e nenhuma tarefa muda; com destino válido, a transação move todas e remove a coluna.
- **T01:** dada tarefa genérica, quando card é ativado por mouse ou teclado, então existe um único modal e nenhuma ação de paciente aparece.
- **T02:** dada tarefa vinculada ao paciente sintético do tenant, então ação condicional aparece; ID de outro tenant retorna 404 e não altera a tarefa.
- **R01:** dado reorder entre colunas, então uma mutation atômica retorna versão nova e reload mantém ordem/coluna.
- **R02:** dada versão concorrente, então servidor retorna 409, somente o snapshot da operação conflitante é revertido e UI refaz a query.
- **A01:** dado draft sujo, fechar solicita confirmação; dado request pendente, não exibe “salvo” antes da resposta.
- **M01–M06:** cada módulo (checklist, anexo, referência, comentário, auditoria, dependência) cobre CRUD permitido, vazio/loading/erro, 403/404 e persistência após reload.
- **V01:** alteração em cada view aparece nas outras três sem duplicar entidade nem exibir board anterior.
- **X01:** nos cinco viewports, jornadas principais passam por teclado, axe sem violações críticas e contraste AA essencial.
- **P01:** execução produtiva sem allowlist/flag aborta sem mutation; com guard rails, inventário pós-cleanup contém apenas resíduos explicitamente permitidos.

A matriz `requisito -> teste -> evidência -> versão implantada` é artefato obrigatório do release.

## Critérios de aceite

- todos os fluxos descritos possuem teste ou evidência de validação;
- nenhum card, coluna ou board demonstrativo permanece em rotas reais;
- todas as visualizações compartilham dados e detalhe;
- modal genérico funciona com e sem paciente;
- reorder é atômico e reversível em falha;
- nenhuma operação estrutural causa perda silenciosa ou tarefa órfã;
- sidebar global, responsividade e navegação por teclado são consistentes;
- produção é validada apenas na organização sandbox e board temporário autorizados;
- cleanup pós-produção passa; resíduos não permitidos bloqueiam o aceite.

## Fora de escopo

- exclusão definitiva ou recuperação administrativa de boards sem contrato atual seguro;
- exclusão definitiva de tarefas; esta entrega usa arquivamento lógico apenas se o gate confirmar contrato, retenção, dependências e restauração seguros;
- duplicação de board até aprovação do gate de capacidades;
- colaboração em tempo real multiusuário além do controle de versão/conflito;
- edição temporal avançada e rede gráfica de dependências no Gantt sem contrato confirmado;
- alteração de políticas globais de retenção, LGPD ou papéis fora da área de Boards;
- criação de paciente real ou uso de dados clínicos reais em testes.
