# Fluxo de mídia para testes clínicos

**Data:** 2026-08-27  
**Status:** Aprovado para planejamento  
**Decisão:** usar a biblioteca neutra `media_gallery` com contexto clínico

## 1. Problema

O formulário de teste clínico reutiliza `ExerciseVideoUpload` e `ExerciseVideoLibrary`. Como consequência, o usuário vê campos de categoria, dificuldade, partes do corpo e equipamentos de exercício, enquanto os arquivos são gravados nos caminhos `exercise-videos/*` e recebem metadados na tabela `exercise_videos`.

Embora a URL escolhida seja posteriormente copiada para `clinical_test_templates`, o ativo continua classificado como mídia de exercício. O upload também acontece antes do salvamento do teste e o caminho Cloudflare Stream pode retornar apenas `id` e `stream_id`, enquanto o formulário espera imediatamente `video_url`.

## 2. Objetivos

- Oferecer um fluxo de upload e seleção coerente com testes clínicos.
- Gravar novos ativos clínicos na biblioteca neutra `media_gallery`.
- Isolar mídias clínicas por padrão sem impedir o reaproveitamento explícito de mídias de exercícios.
- Preservar os campos de URL existentes em `clinical_test_templates` e os testes clínicos já cadastrados.
- Manter isolamento por organização em todas as operações.
- Impedir que valores vazios ou `undefined` sejam anexados ao formulário.

## 3. Fora de escopo

- Migrar automaticamente os registros históricos de `exercise_videos`.
- Criar uma tabela `clinical_test_media` ou relacionamentos adicionais.
- Alterar a experiência principal da biblioteca de exercícios.
- Apagar automaticamente uma mídia clínica quando ela deixa de ser usada por um teste; a mídia continua sendo um item reutilizável da biblioteca.
- Alterar o catálogo embutido de testes clínicos.

## 4. Decisão arquitetural

### 4.1 Biblioteca canônica

`media_gallery` será a biblioteca canônica para novos uploads feitos no contexto de testes clínicos. Cada item será tenant-scoped e terá:

- `folder = "Testes Clínicos"`;
- `type = image | video | youtube`;
- `url` e `thumbnailUrl` quando aplicável;
- `metadata.context = "clinical_test"`;
- `metadata.usage = "cover" | "initial_position" | "final_position" | "gallery"`;
- `metadata.provider = "r2" | "stream" | "youtube"`, preservando o nome já usado pelo schema;
- `metadata.objectKey` para uploads R2, além de `width`, `height` e `duration` quando disponíveis.

O tipo TypeScript de `metadata` em `packages/db/src/schema/media.ts` será ampliado para essas chaves. Como a coluna é JSONB, isso não exige migração de banco.

O teste continuará armazenando referências compatíveis nos campos atuais:

- `image_url` para capa;
- `initial_position_image_url` para posição inicial;
- `final_position_image_url` para posição final;
- `media_urls[]` para galeria adicional.

Nenhuma migração de banco é necessária para essa entrega.

### 4.2 Fontes no seletor

O seletor terá duas fontes claramente separadas:

1. **Testes clínicos** — fonte padrão; consulta `media_gallery` na pasta `Testes Clínicos`.
2. **Exercícios** — fonte opcional; consulta a biblioteca existente de exercícios e permite reutilizar uma mídia sem alterar seu registro de origem.

Os resultados nunca serão misturados em uma única lista. Filtros de categoria, dificuldade e equipamento só podem aparecer na fonte “Exercícios”.

### 4.3 Restrições por campo

| Campo de destino | Tipos permitidos | Seleção múltipla |
|---|---|---|
| Imagem de capa | imagem | não |
| Posição inicial | imagem | não |
| Posição final | imagem | não |
| Galeria adicional | imagem, vídeo e YouTube | uma mídia por interação, acumulativa |

O seletor deve rejeitar tipos incompatíveis antes de atualizar o formulário.

## 5. Componentes e responsabilidades

### `ClinicalTestMediaPicker`

Orquestra fonte, busca, filtros e seleção. Recebe `targetField`, `allowedTypes`, `open` e callbacks. Não conhece a implementação interna do formulário.

### `ClinicalTestMediaUpload`

Apresenta linguagem clínica e apenas metadados relevantes: arquivo, título opcional, tipo de uso e thumbnail quando aplicável. Faz upload usando os identificadores de pasta `clinical-tests-images`, `clinical-tests-videos` ou `clinical-tests-thumbnails`, compatíveis com a sanitização atual de `/api/media/upload-url`. A rota continua responsável por acrescentar data, usuário e UUID à chave. Depois registra o resultado em `media_gallery` e devolve um item completo com URL validada.

Esta entrega não altera a sanitização global da rota de upload nem introduz subpastas fornecidas pelo cliente.

### `MediaPickerModal`

O componente genérico em desenvolvimento será corrigido e reutilizado onde couber. O contexto clínico deve ser configurável por propriedades; não deve ser codificado como comportamento padrão global.

### `ClinicalTestFormModal`

Deixa de importar `ExerciseVideoUpload`. Abre o seletor clínico com restrições derivadas do campo ativo e só atualiza o estado depois de receber uma URL não vazia. O payload atual da API clínica permanece compatível.

## 6. Fluxo de dados

### Upload clínico

1. Usuário escolhe o campo de destino.
2. O seletor abre na fonte “Testes clínicos”.
3. Usuário seleciona um arquivo compatível.
4. O arquivo é enviado ao R2 em um dos namespaces planos `clinical-tests-images`, `clinical-tests-videos` ou `clinical-tests-thumbnails`.
5. O item é criado em `media_gallery` com `organization_id` obtido exclusivamente da sessão autenticada.
6. A API devolve o item persistido com URL válida.
7. O formulário coloca a URL no campo ativo.
8. Ao salvar o teste, a API persiste as referências em `clinical_test_templates`.

Se o usuário cancelar o teste após o passo 6, o ativo continua disponível na biblioteca clínica e não é considerado órfão.

### Reutilização de exercício

1. Usuário troca explicitamente para a fonte “Exercícios”.
2. O seletor consulta `exercise_videos` respeitando o tenant.
3. Apenas itens compatíveis com o campo são selecionáveis.
4. A URL é referenciada no teste sem duplicar nem reclassificar o ativo.

## 7. Segurança e LGPD

- `organization_id` nunca será aceito do corpo da requisição como autoridade; será derivado da sessão.
- Listagem, leitura, criação e exclusão serão filtradas por organização.
- Itens globais de exercícios permanecem somente leitura quando selecionados por uma organização.
- URLs e nomes de arquivos não devem incluir dados pessoais ou clínicos do paciente.
- Erros de API não devem expor detalhes internos de R2, Stream ou banco.

## 8. Erros e estados de interface

- Upload em andamento bloqueia nova submissão e fechamento acidental do modal.
- Falha no upload não cria item em `media_gallery`.
- Falha ao criar o item na galeria exibe erro e tenta remover o objeto recém-enviado do R2 em modo best-effort.
- Resposta sem URL é tratada como erro, nunca como sucesso.
- Falha ao salvar o teste mantém o formulário aberto e preserva as URLs escolhidas para nova tentativa.
- Estados vazio, carregando e erro são específicos para cada fonte.

Remover um item pela biblioteca apaga somente seu registro de `media_gallery`. O objeto R2 não é apagado nessa ação porque testes existentes persistem URLs sem uma relação reversa consultável e poderiam ficar quebrados. A remoção física best-effort fica limitada ao rollback imediato de um upload cuja criação na galeria falhou.

## 9. Compatibilidade

- Testes existentes continuam lendo seus campos de URL sem alteração.
- Links manuais de YouTube/Vimeo continuam aceitos diretamente em `media_urls[]`.
- YouTube pode ser registrado em `media_gallery` com `type = "youtube"`; Vimeo permanece uma URL manual e não ganha registro na biblioteca nesta entrega, pois o enum atual não possui um tipo Vimeo.
- A biblioteca de exercícios e seus uploads não mudam de contrato nesta entrega.
- O fluxo de vídeo clínico não depende do retorno assíncrono de `ExerciseVideoUpload`/Cloudflare Stream.

## 10. Estratégia de testes

### Unidade

- Mapeamento entre campo ativo e tipos permitidos.
- Inserção sem duplicidade em `media_urls`.
- Rejeição de URL vazia e tipo incompatível.
- Construção do item `media_gallery` com contexto clínico.
- Mapeamento de `usage`, `provider` e `objectKey` no JSONB de metadados.

### Integração frontend

- O seletor abre em “Testes clínicos”.
- A fonte “Exercícios” só aparece após ação explícita.
- Campos de exercício não aparecem no upload clínico.
- Capa e posições aceitam somente imagens.
- Galeria adicional aceita imagem e vídeo.
- Vimeo manual é mantido em `media_urls[]` sem aparecer como item da biblioteca.
- Cancelar o formulário não remove o item da biblioteca clínica.

### API

- Criação ignora qualquer `organization_id` fornecido pelo cliente.
- Listagem e exclusão não acessam itens de outra organização.
- Payload inválido retorna 400.
- Item criado é devolvido com URL e metadados normalizados.

### Regressão

- Criar e editar teste clínico persiste os quatro campos de mídia.
- Testes existentes continuam exibindo imagens e vídeos.
- Selecionar mídia de exercício continua possível pela fonte secundária.

## 11. Critérios de aceite

1. Nenhum fluxo iniciado em “Testes Clínicos” abre um modal intitulado ou modelado como exercício.
2. Novos uploads clínicos não criam registros em `exercise_videos`.
3. A fonte padrão lista somente itens da pasta clínica da organização autenticada.
4. A fonte de exercícios é opcional, separada e claramente rotulada.
5. Capa, posição inicial, posição final e galeria adicional são persistidas corretamente no teste.
6. Cancelar a edição não produz um falso exercício; o ativo permanece reutilizável na galeria clínica.
7. Nenhuma URL vazia ou `undefined` pode ser salva no estado do formulário.
8. Testes automatizados cobrem persistência, tenant scoping e o fluxo principal de usuário.

## 12. Dependências e limites brownfield

- A árvore de trabalho contém mudanças não relacionadas e uma substituição em andamento de `MediaGalleryModal` por `MediaPickerModal`; a implementação deve preservar essas mudanças e corrigir apenas conflitos diretamente necessários.
- A rota `/api/media` e o schema `packages/db/src/schema/media.ts` já existem e devem ser preferidos a novas estruturas.
- O formulário clínico atual é grande; a alteração deve extrair responsabilidades de mídia sem refatorar abas não relacionadas.
