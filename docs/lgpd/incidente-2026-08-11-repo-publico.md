# Incidente — dado de paciente em repositório público

**Descoberto:** 2026-08-11
**Controlador:** Rafael Minatto (Mooca Fisio)
**Status:** contido. Aguarda avaliação jurídica sobre dever de notificação.

> Este documento não contém valores de dados clínicos, credenciais nem connection
> strings. Só metadados, nomes de tabela e contagens.

## O que aconteceu

O repositório `rafaelminatto1/fisioflow-51658291` era **público** e continha, versionado
e presente em `origin/main`, um dump de produção com dados reais de pacientes.

| | |
| --- | --- |
| Arquivo | `backups/prod-mooca-fisio-before-clean-20260515-124309.dump` |
| Tamanho | 1.551.983 bytes |
| Formato | PostgreSQL custom dump v1.16 (`pg_dump -Fc`, PG 17) — schema **e dados** |
| Commit de origem | `9f734879f`, 2026-05-15 14:31 -03 (reaparece como `e4eb02563` após rebase) |
| Início da exposição | 2026-05-15 |
| Fim da exposição | 2026-08-11 (repositório tornado privado) |
| Duração | ~88 dias |

Confirmado como dump **com dados**, não schema: 270 entradas `TABLE DATA` no TOC e
~1,22 MB de payload comprimido (79% do arquivo). Nenhum valor foi lido em nenhum momento
da apuração — a caracterização foi feita por TOC, `file`, tamanhos e contagens.

### Categorias de dado presentes

Dado sensível de saúde (Art. 11): `patients`, `medical_records`, `patient_exams`,
`physical_examinations`, `pain_maps`, `evolution_measurements`, `treatment_plans`,
`clinical_scribe_logs`, `biomechanics_assessments`, entre outras.

Identificação direta: `patients`, `profiles`, `whatsapp_contacts`, `leads`,
`pre_registrations`. O modelo tem coluna `cpf` em `patients`.

Financeiro/fiscal: `nfse`, `recibos`, `pagamentos`, `contratos`.

Autenticação: `account`, `session`, `jwks`, `wearable_oauth_tokens`,
`google_integrations` — **se contiverem material de chave ou token ativo, o incidente
deixa de ser apenas de PHI**. Não verificado; exige abertura do dump em ambiente
isolado e cifrado.

Consentimento: `lgpd_consents`, `marketing_consents`.

### 158 notas fiscais de pacientes — achado tardio, 11/ago

Não estava no inventário original desta apuração. Encontrado depois, por um gate
que varre **por tipo e tamanho de arquivo**, não por padrão de nome.

| | |
| --- | --- |
| Diretório | `docs/reimbursement-patterns/` |
| Arquivos | **158 PDFs**, ainda rastreados e presentes em `origin/main` |
| Volume | 23 MB |
| Commit de origem | `0cf455d8c`, **2026-05-09** |
| Exposição pública | 09/mai a 11/ago — ~94 dias, mais que o dump |
| Coberto pelo `.gitignore` | **Não** |

São notas fiscais de atendimento com **nome completo do paciente no próprio nome
do arquivo**: `NF FLAVIA BASTOS.pdf`, `NF 19-03 VINICIUS SANTOS NASCIMENTO.pdf`,
`NF Aline Fernades de Souza.pdf`, `NF BRUNA KAORI.pdf`, entre outras.

Isso agrava o incidente em dois sentidos. Primeiro, o nome do arquivo **já é**
dado sensível: associa uma pessoa identificada a tratamento fisioterápico, o
que é dado de saúde sob o Art. 11 da LGPD, sem sequer abrir o PDF. Segundo, o
conteúdo de uma nota fiscal de serviço tipicamente traz CPF, endereço,
descrição do procedimento e valor.

**Por que passou despercebido na primeira varredura:** a busca inicial procurou
por padrões de nome (`nfse`, `nota fiscal`, `invoice`, `recibo`) e estes
arquivos usam o prefixo `NF `, que não casa com nenhum deles. Foram encontrados
por varredura de extensão e tamanho. É a justificativa concreta para o gate de
CI por tipo/tamanho: busca por nome erra silenciosamente, e o silêncio parece
ausência de problema.

### Credenciais no histórico (removidas da árvore, ainda no histórico)

| Arquivo | Commit | Data | Tipo |
| --- | --- | --- | --- |
| `ios_distribution.key` | `4fdfdd50e` | 2026-04-06 | chave privada PEM, 1.704 B |
| `functions/.env.yaml` | `5b2fe887e` | 2026-01-24 | `DB_PASS`, `ABLY_API_KEY` |
| `functions/.env.fisioflow-migration` | `f01ca0297` | 2026-02-22 | `GOOGLE_CLIENT_SECRET` |
| `postman/environments/FisioFlow — Prod.environment.yaml` | `cb4bb629a` | 2026-06-14 | **ainda na árvore**, 4 campos `value:` não inspecionados |

## Evidência de acesso de terceiros

Capturada em 2026-08-11, antes de qualquer remediação. Bruta em
`docs/lgpd/evidencia-2026-08-11/`. A API do GitHub retém **apenas 14 dias**, então esta
janela cobre 28/jul a 10/ago — os primeiros ~74 dias de exposição não têm evidência
disponível, nem a favor nem contra.

| Métrica | Valor |
| --- | --- |
| Clones | 2.656 total / 470 únicos |
| Visualizações de página | **32 total / 4 únicos** |
| Forks | 0 |
| Stars | 0 |
| Acessos registrados a `backups/` | **0** |
| Referrers | apenas `github.com` (12) |

**Leitura.** A desproporção entre 470 clones únicos e 4 visitantes únicos é a assinatura
de automação, não de pessoas: cada runner do GitHub Actions conta como clone único, e o
repositório tem 17 workflows disparando por PR. Um humano que clona normalmente vê a
página antes. Os caminhos mais acessados são a raiz do repositório, páginas de Actions e
uma issue — compatível com o próprio dono navegando. Nenhum caminho de arquivo aparece.

Isto caracteriza **exposição teórica sem indício de exploração**. Não é prova de que nada
foi copiado: clones anônimos não são atribuíveis, e não há dado sobre 74 dos 88 dias.

## Contenção executada

| Quando | Ação |
| --- | --- |
| 2026-08-11 | Evidência de tráfego capturada antes de qualquer mudança |
| 2026-08-11 | **Repositório tornado privado** — interrompe a exposição |

## Pendente

**Decisão jurídica (não técnica).** A LGPD condiciona a notificação à ANPD e aos titulares
a "risco ou dano relevante" (Art. 48). Essa qualificação é jurídica. A
`LGPD_RETENTION_POLICY.md` deste projeto prevê prazo de 2 dias úteis quando caracterizado.
Recomendação: avaliação por advogado/DPO com este dossiê em mãos, e registro da decisão —
inclusive se for pela não-notificação.

**Revogação de credenciais.** Como o sistema não está em uso operacional, revogar é
preferível a rotacionar: não há usuário a impactar. Chave iOS no Apple Developer, client
secret no Google Cloud Console, chave Ably regenerada, campos do ambiente Postman
verificados e limpos.

**Expurgo do histórico.** `git filter-repo` sobre `backups/*`, `ios_distribution.key`,
`functions/.env.yaml`, `functions/.env.fisioflow-migration`. Fazer após cópia forense do
repositório. **Abrir ticket no Suporte do GitHub para garbage collection** — sem isso os
blobs seguem acessíveis por SHA direto mesmo após force-push.

**Prevenção.** `.gitignore` não cobre `backups/`, `*.dump` nem `*.key` — as três lacunas
que permitiram exatamente este incidente. O gate `secret-scan` do CI roda TruffleHog com
`--only-verified`, que estruturalmente não detecta chave PEM, senha de banco desativado
nem dump binário; é a causa-raiz da não-detecção e merece um segundo job sem essa flag,
mais um gate por tipo e tamanho de arquivo.

## Por que o dado existe

Os ~1.022 pacientes são a carga migrada do ZenFisio (30/jul), pacientes reais da clínica.
O sistema não está em uso operacional, o que significa que não há dependência de negócio
sobre esses registros — mas não altera a natureza do dado nem os deveres do controlador.

---

# Adendo — 2026-09-08: duas credenciais sobreviveram ao expurgo

**Descoberto:** 2026-09-08, durante varredura não relacionada (rastreio de um token em
bundles publicados). **Não altera** os fatos apurados acima; acrescenta dois itens que o
inventário original de credenciais não capturou.

> Como o documento principal: nenhum valor de credencial foi lido, impresso ou
> transmitido. Caracterização por nome de variável, forma e comprimento.

## Verificação de que o expurgo rodou

Os cinco artefatos listados nas seções anteriores (`backups/*.dump`,
`ios_distribution.key`, `functions/.env.yaml`, `functions/.env.fisioflow-migration`,
o ambiente Postman) retornam **zero commits** em `git log --all` nesta data. O
`git filter-repo` recomendado foi executado e removeu o que estava na lista.

## O que ficou de fora da lista

| Arquivo | Commit | Adicionado | Removido do HEAD | Conteúdo |
| --- | --- | --- | --- | --- |
| `workers/.dev.vars` | `0dabe9e45` | 2026-03-07 | — | `WRANGLER_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`: connection string `postgresql://` com papel **`neondb_owner`**, senha de 22 caracteres embutida, host `ep-wandering-bonus-...-pooler.sa-east-1.aws.neon.tech` (**produção**) |
| `.env.dev-run` | `8dac5a270` | 2026-02-06 | 2026-04-07 (`65085e490`) | `VITE_CLOUDFLARE_AUTH_TOKEN`, 40 caracteres, bearer do worker externo `r2-presigned-url-worker` |

Ambos estiveram no histórico durante toda a janela de exposição pública
(2026-05-09 a 2026-08-11), portanto recuperáveis por `git clone` — 2.656 clones,
470 únicos, conforme telemetria já registrada acima.

**`neondb_owner` é o papel dono do banco.** Se a senha continuar válida, ela concede
leitura e escrita diretas sobre o mesmo conjunto de dados que motivou este incidente,
sem passar por RLS. Isso é o cenário que a seção "Categorias de dado presentes"
levantou como hipótese ("se contiverem material de chave ou token ativo, o incidente
deixa de ser apenas de PHI") — aqui deixa de ser hipótese quanto à existência da
credencial. **A validade atual não foi testada**, deliberadamente: verificar exigiria
usar a credencial vazada ou trazer a senha de produção para um registro de sessão.

## Por que o inventário original não pegou

O documento principal já identifica a causa: TruffleHog com `--only-verified` só reporta
o que consegue validar contra o provedor. Um bearer de worker próprio não é validável por
nenhum detector genérico. A connection string do Neon, essa, é detectável por forma —
`postgresql://user:senha@host` — o que sugere que a varredura de credenciais foi feita
por nomes de arquivo conhecidos, e não por forma de conteúdo.

`workers/.dev.vars` também não casava com o `.gitignore` da época, que listava
`apps/api/.dev.vars` e `apps/jules-bot/.dev.vars` por caminho exato — o diretório
`workers/` não estava coberto. Mesmo padrão de falha do `scripts/.env.sync`, corrigido
em 2026-09-08 (`0a3a81cc2`) com o glob `.env*`.

## Ações pendentes

1. ~~Rotacionar a senha de `neondb_owner` no projeto Neon `minatto`.~~ **Feito pelo
   controlador em 2026-09-08.** A credencial vazada perde valor a partir desta data.
   Verificado após a troca, no mesmo dia: site em produção HTTP 200, `/api/health` com
   `status: ok`, e banco respondendo consultas. Nada quebrou, como esperado — o
   Hyperdrive de produção conecta como `app_rls` e os scripts de migration buscam a
   senha do owner sob demanda via `reveal_password` da API do Neon, em vez de
   armazená-la.
2. ~~Revogar o segredo do worker `r2-presigned-url-worker`.~~ **Encerrado sem ação em
   2026-09-08:** `wrangler secret list --name r2-presigned-url-worker` responde
   "Worker not found" — o worker não existe mais na conta, e o host
   `r2-presigned-url-worker.rafalegollas.workers.dev` devolve 404. A credencial não tem
   contra o que autenticar. O código que a consumia (`NotionEvolutionEditor.tsx`, via
   `import.meta.env`) já havia sido removido em `b6aec9bf0` (2026-04-06). Permanece
   apenas o item 3 quanto a esse arquivo: o valor segue legível no histórico.
3. **Estender o expurgo do histórico** a `workers/.dev.vars` e `.env.dev-run`, no mesmo
   procedimento (cópia forense antes; ticket de garbage collection no Suporte do GitHub
   depois, sem o qual os blobs seguem acessíveis por SHA).
4. **Reavaliar juridicamente.** A existência de credencial de banco de produção no
   material exposto é fato novo para a análise do Art. 48 que este dossiê registra como
   pendente.

## Exposição do token em bundles públicos (item à parte)

`VITE_CLOUDFLARE_AUTH_TOKEN` era lido via `import.meta.env` dentro de
`src/components/evolution/NotionEvolutionEditor.tsx`, um componente React. O Vite
substitui essas referências pelo literal em tempo de build, então builds de produção
entre 2026-03-07 e 2026-04-06 provavelmente serviram o token no JavaScript público,
independentemente do repositório.

Verificado em 2026-09-08: os 133 assets servidos hoje por `www.moocafisio.com.br` e os
1.335 arquivos do `dist` local **não contêm** o valor. Não foi possível determinar se
bundles antigos seguem acessíveis por nome com hash no bucket de assets do Workers, que
retém arquivos de deploys anteriores.
