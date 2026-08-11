# Plano de Implementação — Assistente de Prescrição Clínica com RAG

Especificação de origem: `docs/superpowers/specs/2026-08-09-assistente-prescricao-rag-design.md`.

## Marco 1 — Contrato, erros e testes de regressão

1. Criar schemas Zod dedicados para entrada e saída do assistente de prescrição em `apps/api/src/schemas/ai-schemas.ts` ou módulo clínico específico.
2. Adicionar testes da rota reproduzindo o defeito atual: falha de geração não pode retornar `success: true` com `exercises: []`.
3. Definir códigos de erro para paciente ausente, acesso negado, recuperação indisponível, resposta inválida e inferência indisponível.
4. Limitar no servidor o histórico a 12 mensagens, 2.000 caracteres por mensagem e 12.000 caracteres totais.
5. Manter a ação antiga `exerciseSuggestion` compatível durante a migração, mas fazê-la delegar ao novo serviço e preservar a semântica correta de erro.

Arquivos principais:

- `apps/api/src/routes/ai/ai-chat.ts`
- `apps/api/src/schemas/ai-schemas.ts`
- `apps/api/src/routes/__tests__/ai.test.ts`
- novo `apps/api/src/services/ai/ExercisePrescriptionAssistant.ts`

## Marco 2 — Contexto clínico autoritativo

1. Receber do cliente somente `patientId`, mensagem, histórico recente e intenção da interface.
2. Resolver `organizationId`, usuário e papel exclusivamente pela sessão autenticada.
3. Consultar paciente com filtro simultâneo de `patientId` e `organizationId`.
4. Carregar em paralelo as últimas evoluções, mapa/EVA de dor, objetivos, fase, equipamentos e prescrições recentes, usando apenas campos necessários.
5. Criar um normalizador de contexto clínico sem nome, documento, telefone ou outros identificadores desnecessários para a consulta RAG.
6. Testar paciente de outro tenant, paciente inexistente, histórico vazio e truncamento de notas extensas.

Arquivos principais:

- novo `apps/api/src/services/ai/ExercisePatientContext.ts`
- schemas/tabelas clínicas já existentes
- testes unitários do novo serviço

## Marco 3 — Metadados canônicos e reindexação segura

1. Atualizar os indexadores de exercício, protocolo e wiki para escrever `source`, `scope`, `organizationId`, `visibility`, `status` e metadados clínicos aplicáveis.
2. Normalizar `source` para `exercise`, `protocol` e `wiki`.
3. Marcar como global somente registros cuja origem tenha `organization_id IS NULL` ou regra global equivalente validada.
4. Negar por padrão documentos com metadados ausentes ou legados na nova recuperação.
5. Adaptar o reindexador existente para substituir os documentos antigos e produzir relatório de pendências/erros.
6. Criar verificação pós-reindexação que falhe se houver documento clínico recuperável com escopo incompleto.
7. Testar metadados globais, organizacionais e rejeição de conteúdo legado.

Arquivos principais:

- `apps/api/src/lib/contentIndexing.ts`
- `apps/api/src/lib/wikiIndexing.ts`
- `apps/api/src/lib/kbReindex.ts`
- `apps/api/src/lib/cloudflareAiSearch.ts`
- testes dos indexadores e estado de reindexação

## Marco 4 — Recuperação RAG e resposta estruturada

1. Criar uma função única de recuperação para o assistente usando o binding `AI_SEARCH` existente.
2. Executar busca híbrida com query rewrite, reranking e no máximo 8 fontes.
3. Aplicar filtros fail-closed: conteúdo global aprovado ou `organizationId` idêntico ao tenant autenticado; visibilidade `clinical_internal`/`public`; status vigente.
4. Recuperar exercícios, protocolos e wiki e normalizar cada fonte para título, tipo, ID e trecho de até 500 caracteres.
5. Gerar resposta estruturada com `answer`, recomendações, racional, resultados, progressão, alertas e fontes.
6. Validar todos os `exerciseId` retornados contra exercícios ativos e visíveis no banco; remover IDs inventados ou inacessíveis.
7. Distinguir falta de evidência de falha operacional e instruir o modelo a não inventar condutas.
8. Testar fontes vazias, IDs alucinados, conteúdo de outro tenant, resposta inválida e fallback controlado.

Arquivos principais:

- novo `apps/api/src/services/ai/ExercisePrescriptionRetrieval.ts`
- `apps/api/src/services/ai/ExercisePrescriptionAssistant.ts`
- `apps/api/src/lib/cloudflareAiSearch.ts`
- `apps/api/src/routes/ai/ai-chat.ts`

## Marco 5 — Segurança clínica determinística

1. Criar validador separado da geração para cruzar condições/códigos estruturados do paciente com contraindicações estruturadas do exercício.
2. Avaliar restrições estruturadas e vigentes de protocolos aplicáveis à fase atual.
3. Marcar contraindicações determinísticas como bloqueantes e remover esses exercícios do conjunto confirmável.
4. Tratar texto livre e alertas do modelo como `requiresClinicalReview`, sem convertê-los automaticamente em bloqueio clínico.
5. Exigir reconhecimento explícito dos alertas antes de habilitar a confirmação dos itens restantes.
6. Cobrir correspondência positiva, negativa, dados ausentes e múltiplas restrições em testes unitários.

Arquivos principais:

- novo `apps/api/src/services/ai/ExerciseSafetyValidator.ts`
- schemas de exercícios, protocolos e pacientes
- testes unitários do validador

## Marco 6 — Chat real e apresentação das fontes

1. Adicionar ao cliente uma função `chatWithExercisePrescriptionAssistant` com o novo contrato.
2. Remover de `ExerciseAI.tsx` o roteamento local por palavras-chave.
3. Fazer mensagens livres, atalhos rápidos e geração estruturada passarem pelo mesmo endpoint.
4. Implementar estados visíveis de envio, recuperação, estruturação, conclusão e erro.
5. Preservar mensagem e seleção em falhas e oferecer nova tentativa.
6. Renderizar resposta conversacional, cards de exercícios, justificativas, precauções, alertas e fontes expansíveis.
7. Garantir que zero recomendações só apareça acompanhado de explicação clínica ou mensagem operacional adequada.
8. Testar envio livre, atalhos, loading, erro, retry, fontes e lista vazia justificada.

Arquivos principais:

- `src/components/ai/ExerciseAI.tsx`
- `src/services/ai/geminiAiService.ts`
- testes do componente/serviço

## Marco 7 — Seleção e confirmação humana

1. Manter todos os resultados apenas como sugestões até uma ação explícita do fisioterapeuta.
2. Exibir `Adicionar selecionados ao plano (N)` desabilitado quando não houver itens válidos.
3. Abrir diálogo com paciente, quantidade e resumo da ação.
4. Se houver alertas não bloqueantes, exigir checkbox de ciência antes de habilitar “Confirmar”.
5. Ao confirmar, enviar uma única criação para `POST /clinical/prescriptions` com exercícios, dosagem, título, validade e frequência.
6. Revalidar no backend paciente, tenant, exercícios ativos e contraindicações imediatamente antes da gravação.
7. Derivar `organizationId` e `therapistId` da sessão; ignorar valores autoritativos enviados pelo cliente.
8. Fechar e limpar a seleção somente após resposta `201`; cancelar ou falhar mantém o plano inalterado e a seleção disponível.
9. Testar seleção, cancelamento, confirmação, duplo clique, falha de rede e tentativa com item bloqueado.

Arquivos principais:

- `src/components/ai/ExerciseAI.tsx`
- componentes `AlertDialog`/`Dialog` existentes
- `src/api/v2/clinical.ts`
- `apps/api/src/routes/clinical/resources.ts`

## Marco 8 — Observabilidade, validação e liberação

1. Registrar eventos estruturados sem conteúdo clínico integral: latências, quantidade de fontes, recomendações válidas, descartes e códigos de resultado.
2. Usar `executionCtx.waitUntil` para telemetria pós-resposta e aguardar todas as operações necessárias à resposta.
3. Executar formatter, oxlint, TypeScript, testes direcionados da API/UI e build.
4. Rodar reindexação e verificação primeiro em staging.
5. Validar isolamento com duas organizações de teste e consultas que tentem recuperar conteúdo cruzado.
6. Testar perguntas clínicas representativas, contraindicações e ausência de evidência.
7. Liberar gradualmente e acompanhar falha de inferência, cobertura de fontes, planos com zero recomendações e taxa de confirmação humana.

## Ordem de commits sugerida

1. `test: cover exercise assistant empty-success regression`
2. `feat: load tenant-scoped exercise assistant context`
3. `feat: normalize clinical AI Search metadata`
4. `feat: ground exercise assistant with clinical RAG`
5. `feat: validate exercise recommendation safety`
6. `feat: connect prescription chat to grounded assistant`
7. `feat: require confirmation before adding exercise plan`
8. `test: validate grounded prescription assistant flow`

Cada commit deve incluir somente arquivos deste recurso e preservar as alterações existentes em Boards e outras áreas do worktree.
