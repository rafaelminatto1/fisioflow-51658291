# Assistente de Prescrição Clínica com RAG

## Contexto

A tela `ExerciseAI` apresenta um chat de prescrição assistida, mas hoje interpreta mensagens no navegador por palavras-chave. O texto do profissional não é enviado a um assistente conversacional. Quando a ação `exerciseSuggestion` falha, a API converte a falha em uma resposta de sucesso com uma lista vazia, produzindo a mensagem enganosa “Plano pronto com 0 exercícios”.

O projeto já possui os principais componentes de uma base clínica recuperável: exercícios, protocolos, wiki, indexação no Cloudflare AI Search, busca híbrida, reranking, reescrita de consulta e metadados de origem. O novo fluxo deve integrar essas capacidades, não criar uma segunda base vetorial paralela.

## Objetivos

- Transformar a área em um chat clínico real, contextualizado pelo paciente.
- Fundamentar sugestões na biblioteca de exercícios, protocolos e wiki da clínica.
- Retornar apenas exercícios existentes e ativos, com identificadores válidos.
- Exibir justificativas, precauções, critérios de progressão e fontes recuperadas.
- Manter o fisioterapeuta no controle: nenhuma sugestão é aplicada automaticamente.
- Tornar falhas e ausência de evidência explícitas, sem representar lista vazia como sucesso.

## Fora de escopo

- Diagnóstico autônomo ou substituição do julgamento clínico.
- Aplicação automática de exercícios ao prontuário.
- Criação automática de exercícios inexistentes na biblioteca.
- Indexação de documentos privados de um paciente na base compartilhada de conhecimento.
- Introdução imediata de um índice Vectorize gerenciado manualmente.

## Decisão arquitetural

Usar o Cloudflare AI Search existente como camada RAG gerenciada. Ele já oferece busca vetorial e por palavras-chave, fusão híbrida, filtros por metadados, reescrita de consulta e reranking. Vectorize manual será considerado somente se métricas futuras demonstrarem necessidade de controlar embeddings, chunking ou ranking além do suportado pelo AI Search.

O assistente será uma rota stateless do Worker nesta primeira entrega. O histórico necessário seguirá no request e a conversa continuará persistida por paciente no cliente. Um Agent/Durable Object só será introduzido se houver requisito posterior de conversas duráveis entre dispositivos, streaming retomável ou ferramentas assíncronas.

## Fluxo de dados

1. O profissional seleciona um paciente e envia uma mensagem.
2. O frontend envia a mensagem, histórico recente da conversa e `patientId`; não monta contexto clínico autoritativo.
3. A API autentica o usuário, resolve `organizationId` e carrega no servidor o paciente, últimas evoluções, dor, objetivos, fase, equipamentos e prescrições recentes.
4. A API remove ou limita campos desnecessários e constrói uma consulta clínica sem identificadores pessoais para recuperação.
5. O AI Search recupera conteúdo de exercícios, protocolos e wiki com busca híbrida, reescrita e reranking. A consulta aplica escopo de organização e inclui conteúdo global permitido.
6. O modelo recebe contexto clínico, trechos recuperados e regras de segurança, produzindo uma resposta estruturada.
7. A API valida o schema e cruza cada `exerciseId` com exercícios ativos e visíveis para a organização. Itens inexistentes ou inativos são removidos. Bloqueios clínicos seguem exclusivamente as regras determinísticas descritas em “Segurança clínica”; inferências do modelo são apenas alertas para revisão.
8. O frontend exibe a resposta conversacional, cards selecionáveis e fontes.
9. A gravação ocorre somente após seleção, clique em “Adicionar selecionados ao plano” e confirmação explícita em diálogo.

## Contrato do assistente

### Entrada

- `patientId` obrigatório.
- `message` obrigatório.
- Histórico recente com papéis `user` e `assistant`: no máximo 12 mensagens, 2.000 caracteres por mensagem e 12.000 caracteres no total. O servidor recorta excedentes preservando as mensagens mais recentes.
- Intenção opcional da interface: conversa, sugestões rápidas ou plano estruturado.

O `organizationId`, papel do usuário e dados clínicos são derivados da sessão no servidor. O backend não confiará em dados clínicos ou tenant enviados pelo navegador.

### Saída

- `answer`: explicação curta em português brasileiro.
- `recommendations`: zero ou mais exercícios contendo `exerciseId`, dosagem sugerida, racional, objetivos atendidos, precauções e confiança.
- `programRationale`, `expectedOutcomes` e `progressionCriteria` quando houver plano.
- `redFlags` e `requiresClinicalReview`.
- `sources`: título, tipo, identificador e trecho de até 500 caracteres de wiki, protocolo ou exercício, no máximo 8 fontes.
- `retrieval`: indicador de cobertura suficiente, sem expor detalhes internos do modelo.

Uma resposta sem exercícios pode ser válida quando houver contraindicação, red flag ou falta de base suficiente, mas deve explicar o motivo. Erro de inferência, parsing ou infraestrutura retorna erro operacional e nunca `success: true` com lista vazia.

## Recuperação e perfil da clínica

Os documentos indexados devem carregar metadados consistentes. Esta é a convenção canônica para novos índices e para a reindexação dos registros existentes:

- `source`: exatamente `exercise`, `protocol` ou `wiki`; os valores antigos `exercises` e `protocols` serão substituídos na reindexação.
- `scope`: `global` ou `organization`.
- `organizationId`: UUID obrigatório quando `scope=organization` e ausente quando `scope=global`.
- `visibility`: `clinical_internal`, `public` ou `patient_visible`. Este assistente profissional aceita `clinical_internal` e `public`, nunca usa `patient_visible` como autorização para conteúdo clínico interno.
- `status`: somente conteúdo vigente participa das respostas clínicas.
- `specialty`, `condition`, `bodyParts`, `phase` e `evidenceLevel`, quando aplicáveis.
- título e identificador do registro original para citação e validação.

A recuperação combinará apenas `scope=global` com conteúdo cujo `organizationId` seja exatamente o tenant autenticado. Conteúdo de outra organização nunca pode aparecer. Registros com `scope`, `visibility`, `source` ou `organizationId` incompatíveis/ausentes são negados por padrão e ficam fora da recuperação até serem reindexados. Conteúdo global só recebe `scope=global` quando a origem no banco for explicitamente global (`organization_id IS NULL` ou equivalente validado); ausência acidental de metadado não transforma conteúdo em global. A resposta deve preferir protocolos e práticas da clínica quando forem aplicáveis, sem ocultar conflitos de segurança ou ausência de evidência.

Antes de habilitar o novo assistente em produção, exercícios, protocolos e wiki serão reindexados com essa convenção. A validação pós-indexação deve comprovar que não existem documentos clínicos recuperáveis com metadados legados ou incompletos.

## Segurança clínica e aprovação humana

- A IA apresenta sugestões, nunca prescrições aplicadas.
- Cards começam desmarcados ou seguem uma seleção claramente editável; nenhuma gravação ocorre ao gerar.
- O botão informa a quantidade: “Adicionar selecionados ao plano (N)”.
- O diálogo confirma paciente, quantidade e ação: “Deseja adicionar os N exercícios selecionados ao plano de {paciente}?”.
- Cancelar não produz alteração.
- Confirmar chama a rota de prescrição existente com os IDs validados e registra usuário e horário.
- Uma contraindicação bloqueante só existe quando dados estruturados do paciente correspondem a `pathologiesContraindicated`/códigos clínicos estruturados do exercício, ou quando uma restrição estruturada e vigente de um protocolo aplicável proíbe aquele exercício/fase. Essa validação é feita no banco depois da geração. Texto livre de protocolos, wiki, evoluções ou saída do modelo gera aviso destacado e `requiresClinicalReview=true`, mas não é promovido silenciosamente a regra determinística.
- Exercícios com contraindicação determinística ficam desabilitados e não entram na confirmação. Red flags e alertas textuais exigem revisão explícita pelo fisioterapeuta antes de habilitar a confirmação dos demais itens.
- O sistema mostra que a IA é apoio à decisão e não substitui avaliação profissional.

Após a confirmação, o frontend cria o plano pela rota autenticada existente `POST /clinical/prescriptions`. O payload usa `patient_id`, título, validade/frequência do plano e `exercises`, contendo para cada item `exerciseId`, `sets`, `reps`, `duration`, `frequency` e `notes`. O backend deriva `organizationId` e `therapistId` da sessão, valida novamente paciente e exercícios no mesmo tenant e grava a prescrição como uma única operação. A resposta só é apresentada como sucesso depois do `201`; falha mantém a seleção para nova tentativa.

## Interface

O chat deixa de responder por correspondência de palavras e passa a exibir estados reais: enviando, buscando base clínica, estruturando plano, concluído e erro. As sugestões rápidas apenas preenchem ou enviam perguntas ao mesmo assistente.

Cada recomendação mostrará nome, dosagem, justificativa para o caso, precauções e origem. As fontes ficam em uma seção expansível. Se a recuperação não encontrar suporte suficiente, a interface informa isso e oferece reformular a pergunta ou revisar os dados clínicos.

## Tratamento de erros e observabilidade

- Usar códigos distinguíveis para paciente ausente, acesso negado, ausência de evidência, falha de recuperação, falha de inferência e resposta inválida.
- Não registrar conteúdo clínico integral em logs. Eventos usam IDs, duração, contagens, fontes e códigos de resultado.
- Registrar latência de recuperação e geração, quantidade de fontes, quantidade de recomendações válidas e motivo de descarte.
- Preservar a mensagem do profissional no chat quando houver falha e permitir nova tentativa.
- Aplicar timeout e retry limitado apenas onde a operação for idempotente.

## Testes e critérios de aceite

- Uma pergunta livre chama a API e recebe resposta não baseada em regras locais de palavras-chave.
- Paciente, evolução, dor, objetivos, fase e equipamentos são carregados no servidor.
- Resultados citam conteúdos recuperados e somente referenciam exercícios reais, ativos e autorizados.
- Conteúdo privado de outra organização não é recuperado.
- Falha da IA aparece como erro; nunca como “plano com 0 exercícios”.
- Falta de evidência produz resposta clínica explícita sem invenção.
- Gerar ou selecionar sugestões não altera o plano.
- A gravação só ocorre após clique no botão e confirmação no diálogo.
- Cancelar o diálogo mantém o plano inalterado.
- Red flags e contraindicações aparecem e bloqueiam itens quando aplicável.
- Testes de contrato cobrem parsing, validação de IDs, tenant scoping e respostas vazias.
- Testes de interface cobrem envio, retry, seleção, confirmação, cancelamento e aplicação bem-sucedida.

## Implantação

1. Corrigir o contrato e a semântica de erros da rota atual.
2. Integrar recuperação no AI Search e validação contra o banco.
3. Substituir o roteador local do chat pela chamada ao backend.
4. Adicionar fontes, estados de processamento e confirmação humana.
5. Validar em staging com perguntas clínicas representativas e isolamento entre organizações.
6. Liberar gradualmente com métricas de falha, cobertura e aceitação das sugestões.

## Referências técnicas

- Cloudflare AI Search deve ser preferido para RAG gerenciado; Vectorize é indicado quando a aplicação precisa administrar vetores e o pipeline manualmente.
- A recuperação usará busca híbrida, filtros por metadados, reescrita e reranking já suportados pelo binding.
- O projeto já contém `AI_SEARCH`, sincronização de wiki/protocolos/exercícios e utilitários de recuperação que devem ser consolidados em vez de duplicados.
