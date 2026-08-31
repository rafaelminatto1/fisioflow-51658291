# Importação e tradução de artigos na Wiki — Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Criar uma página profissional na sidebar para receber a URL de um artigo, obter e validar o PDF original, traduzir para pt-BR em segundo plano, cadastrar um único item na Wiki com os dois PDFs e metadados preenchidos, e notificar o solicitante.

**Architecture:** React inicia um job e recebe `202`; um Cloudflare Workflow executa aquisição, validação, metadados, tradução, geração/validação do PDF, persistência no Neon/R2 e notificação. O original e o traduzido serão dois assets privados do mesmo `article`, nunca versões sobrescritas. A interface pode ser fechada após o envio.

**Tech Stack:** React 19, TanStack Query, Hono Worker, Cloudflare Workflows/Browser Run/Workers AI/R2, Neon Postgres + Drizzle, Web Push e notificações existentes.

---

## Decisões

- **Acesso:** frontend e API restritos a `admin`, `owner`, `fisioterapeuta` e `estagiario`; pacientes, parceiros e recepção não terão rota, item de sidebar nem acesso aos arquivos. O backend continuará sendo a autoridade.
- **Aquisição:** tentar automaticamente PubMed/PMC, DOI, Crossref/OpenAlex/Unpaywall e links públicos; usar Browser Run somente para páginas públicas/cookies. Quando houver USP/SSO/paywall, o job entra em `awaiting_user_upload`, notifica o usuário e aceita o PDF baixado localmente; credenciais e cookies institucionais nunca vão para Worker, banco ou logs.
- **Google Tradutor:** não automatizar `translate.google.com`: a interface é não documentada e o teste anterior devolveu uma duplicata. A API oficial do Google oferece 500 mil caracteres/mês de tradução textual, mas PDF/DOCX formatado custa US$ 0,08 por página; portanto não é uma opção realmente gratuita para esse fluxo.[1]
- **Tradução padrão:** usar o modelo já registrado `WORKERS_AI_MODELS.translate` (`@cf/meta/m2m100-1.2b`) em blocos estruturados. Há 10 mil neurons/dia gratuitos e cobrança baixa após a franquia.[6][7]
- **Alternativa opcional:** adapter DeepL API Free; a cota é 500 mil caracteres/mês e PDF até 10 MB.[2] Azure F0 oferece 2 milhões de caracteres/mês para tradução padrão e o Document Translation preserva layout, mas a documentação não confirma Document Translation gratuito no F0; não será o default sem teste de faturamento.[3][4]
- **Alternativa totalmente local:** LibreTranslate/Argos é livre e auto-hospedável.[5] Será apenas provider experimental até passar um benchmark en→pt-BR de artigos clínicos; gratuito não implica precisão científica.
- **Confiabilidade:** metadados determinísticos (PubMed/Crossref/OpenAlex) vencem a IA; a IA apenas normaliza e preenche ausências, guardando `source` e `confidence`. Tradução automática será rotulada como tal e não substitui revisão profissional para decisão clínica.

## Plano de implementação

### 1. Especificação e contratos

- Criar `specs/article-ingestion/spec.md`, `plan.md` e `tasks.md`, incluindo Constitution Check.
- Definir estados: `queued`, `discovering`, `awaiting_user_upload`, `validating`, `translating`, `rendering`, `indexing`, `completed`, `failed`, `review_required`.
- Definir contratos idempotentes de criação, consulta, upload manual, retry e download autenticado.

### 2. Banco e armazenamento

- Criar migration sequencial `apps/api/migrations/0207_article_ingestion.sql` e `.down.sql`.
- Adicionar `article_ingestion_jobs` (URL, solicitante, progresso, etapa, erro, workflow ID, article ID) e `article_assets` (papel `original|translated`, chave R2, SHA-256, bytes, páginas, idioma, MIME).
- RLS por `organization_id`; unicidade por `(article_id, role)` e deduplicação por DOI/PMID/URL/SHA-256.
- Manter `articles.file_key` apontando para o original por compatibilidade; `content_md` será a versão pt-BR pesquisável.
- Adicionar bucket privado `RESEARCH_ARTICLES_BUCKET` em `apps/api/wrangler.toml`, repetindo bindings por ambiente quando necessário; downloads somente por endpoint autenticado, sem URL pública.

### 3. API profissional e segurança

- Criar `apps/api/src/routes/articleIngestion.ts` e registrar em `apps/api/src/index.ts`.
- Endpoints: `POST /api/articles/import`, `GET /api/articles/import/:jobId`, `POST /api/articles/import/:jobId/original`, `POST /api/articles/import/:jobId/retry`, `GET /api/articles/:id/assets/:assetId`.
- Aplicar `requireRole(["admin","owner","fisioterapeuta","estagiario"])`, organização, ownership do job e auditoria.
- Validar URL contra SSRF (somente HTTPS, bloqueio de IPs/redes privadas, redirects limitados), PDF por magic bytes/MIME/tamanho e upload multipart com limites.

### 4. Workflow assíncrono

- Criar `apps/api/src/workflows/articleIngestion.ts`, binding `WORKFLOW_ARTICLE_INGESTION` em `wrangler.toml` e tipo em `apps/api/src/types/env.ts`.
- Etapas idempotentes: resolver identificadores/metadados → localizar PDF → aceitar cookies públicos quando necessário → validar original → extrair Markdown → traduzir blocos → reconstruir PDF → validar → criar um `article` e dois `article_assets` em transação → enfileirar indexação da Wiki.
- Se exigir SSO, pausar em `awaiting_user_upload`; o upload retoma o mesmo job. O usuário não precisa manter a tela aberta.
- Nunca sobrescrever objetos: `org/{orgId}/articles/{jobId}/original.pdf` e `.../translated-pt-BR.pdf`.

### 5. Tradução, PDF e validação

- Criar providers em `apps/api/src/lib/article-ingestion/translation/` com interface comum; implementar `workersAi` primeiro e `deepl` opcional, sem hardcode de modelos fora do registry.
- Preservar IDs de bloco, títulos, números, unidades, DOI, citações e referências; traduzir tabelas textuais sem alterar valores.
- Gerar HTML sólido em pt-BR e PDF via Browser Run `page.pdf()`; incorporar figuras originais sem traduzi-las ou modificá-las.
- Gates antes de `completed`: PDFs abrem, hashes diferem, original mantém hash recebido, páginas/figuras/tabelas têm contagem compatível, idioma predominante é pt-BR, DOI/referências/números críticos permanecem. Divergência vira `review_required`, não sucesso silencioso.

### 6. Cadastro inteligente na Wiki

- Preencher no mesmo item: título original e traduzido, autores, periódico, ano, DOI, PMID, resumo original/pt-BR, tipo de estudo, categoria, palavras-chave, URL de origem, idioma, provider e confiança.
- Prioridade de fontes: PubMed/Crossref/OpenAlex → dados do próprio PDF → IA para campos ausentes. Não inventar campo obrigatório: ausência fica explícita.
- Salvar como `visibility="org"`, `kind="pdf"`, `editorial_status="triage"`; publicar somente após o fluxo editorial existente.
- Exibir no detalhe da Wiki botões separados **PDF original** e **PDF em português**, além do aviso “tradução automática”.

### 7. Frontend na sidebar

- Criar `src/features/wiki/pages/ArticleImportPage.tsx`, componentes de formulário/progresso e client em `src/features/wiki/services/articleIngestionApi.ts`.
- Adicionar rota `/wiki/importar-artigo` em `src/routes/wiki.tsx` com `ProfessionalRoute` e item “Importar artigo” em `src/components/layout/Sidebar.tsx` (e navegação móvel equivalente).
- Tela: URL, consentimento de direitos de acesso, criar job, status recente, progresso, erro acionável, upload manual quando SSO for necessário e link para o artigo concluído.
- Após `202`, polling com backoff só enquanto a página estiver aberta; o processamento permanece no Workflow quando fechada.

### 8. Notificação e observabilidade

- Ao concluir, inserir notificação `success` para `requested_by` com link `/wiki/articles/{articleId}` e enviar Web Push via infraestrutura existente; ao falhar/requerer ação, criar notificação específica com link ao job.
- Persistir erro sanitizado e etapa; nunca registrar conteúdo do PDF, cookies, credenciais ou tokens.
- Métricas: duração por etapa, provider, páginas, retries e resultado, sem conteúdo científico bruto.

### 9. Testes e aceitação

- API/DB: roles, isolamento por organização, SSRF, idempotência, dedupe, upload inválido, dois assets no mesmo artigo e download privado.
- Workflow: sucesso open-access; pausa/retomada por upload USP; retry; falha de provider; `review_required`; notificação exatamente uma vez.
- Tradução/PDF: fixtures com tabela, figura, DOI, unidades e referências; verificar idioma, hashes, páginas e preservação de valores.
- Frontend: rota/sidebar apenas profissional, envio retorna imediatamente, progresso e upload manual, reabertura do job e link final.
- Gates finais: `pnpm run test`, `pnpm run lint`, `pnpm run build`, testes específicos da API e smoke test em staging. Não executar deploy sem autorização.

## Arquivos principais prováveis

- `apps/api/migrations/0207_article_ingestion.sql`
- `apps/api/migrations/0207_article_ingestion.down.sql`
- `packages/db/src/schema/articleIngestion.ts`
- `apps/api/src/routes/articleIngestion.ts`
- `apps/api/src/workflows/articleIngestion.ts`
- `apps/api/src/lib/article-ingestion/**`
- `apps/api/src/types/env.ts`
- `apps/api/src/index.ts`
- `apps/api/wrangler.toml`
- `src/features/wiki/pages/ArticleImportPage.tsx`
- `src/features/wiki/services/articleIngestionApi.ts`
- `src/features/wiki/pages/ArticleDetailPage.tsx`
- `src/routes/wiki.tsx`
- `src/components/layout/Sidebar.tsx`

## Riscos e limites

- Licença institucional pode proibir redistribuição interna; exigir declaração de direito de acesso e manter tudo privado/auditável.
- Nenhum tradutor automático deve ser tratado como fonte clínica definitiva; itens entram em `triage`.
- Preservação pixel a pixel de PDF não é garantida no pipeline Cloudflare; figuras e valores serão preservados, mas o texto será recomposto.
- O repositório já contém alterações locais sobre Wiki/API/Wrangler; a implementação deve primeiro reconciliar essas mudanças e não sobrescrevê-las.
- O MCP `rafalegollas` foi acionado para pesquisa, mas a busca acadêmica retornou cota mensal esgotada; as decisões acima foram verificadas nas documentações oficiais atuais.

## Sources

[1] https://cloud.google.com/translate/pricing — Cloud Translation pricing
[2] https://developers.deepl.com/docs/resources/usage-limits — DeepL API usage and limits
[3] https://azure.microsoft.com/en-us/pricing/details/cognitive-services/translator — Azure Translator pricing
[4] https://learn.microsoft.com/en-us/azure/ai-services/translator/document-translation/overview — Azure Document Translation overview
[5] https://docs.libretranslate.com — LibreTranslate documentation
[6] https://developers.cloudflare.com/workers-ai/models/m2m100-1.2b — Cloudflare M2M100 model
[7] https://developers.cloudflare.com/workers-ai/platform/pricing — Cloudflare Workers AI pricing
