# Retomada do FisioFlow após formatação da máquina

Escrito em 2026-08-13, logo depois do cutover de RLS. Este documento é o
prompt de retomada: cole o conteúdo da seção "Prompt" num Claude Code novo,
na raiz do repositório clonado.

---

## Prompt

> Estou retomando o FisioFlow depois de formatar meu computador. O repositório
> foi clonado de novo de `github.com/rafaelminatto1/fisioflow-51658291`. Leia
> `docs/handoff/retomada-apos-formatacao.md` inteiro antes de agir — ele tem o
> estado do sistema, o que ficou pendente e as armadilhas.
>
> A primeira coisa a fazer é confirmar comigo se o login em
> `https://www.moocafisio.com.br` está funcionando e se a lista de pacientes
> aparece preenchida. Esse é o único ponto do cutover de RLS que não foi
> verificado de ponta a ponta. Se estiver vazia, reverta o Hyperdrive para
> `neondb_owner` antes de qualquer outra coisa.

---

## Onde o sistema parou

O corte de RLS está **completo e no ar**. O Worker deixou de conectar como
`neondb_owner` (que tinha `BYPASSRLS` e tornava as policies inertes) e passou a
conectar como `app_rls`, uma role sem bypass. Isso significa que as policies de
`app.org_id` passaram a valer de verdade.

| Peça | Estado |
|---|---|
| Neon (`purple-union-72678311`, branch `br-dawn-block-acf1bzzv`) | migrations 0171–0181 aplicadas |
| Hyperdrive `12b9fefcfbc04074a63342a9212e1b4f` | `origin.user = app_rls` |
| Worker `fisioflow-api` | versão `2d88cd75-4b4c-4400-a5dd-774c0832447b` |
| Front `fisioflow-web` | versão `38d6d28f-aa2a-4bc4-9ae0-c979b63967f7` |
| `main` | `ef146aa9b` |

Dados conferidos íntegros depois de tudo: 1.022 pacientes, 14.604 agendamentos,
11.495 sessões.

### O que cada migration recente resolveu

- **0178** — a policy de `doctors` lia a GUC errada (`app.organization_id` com
  cast para uuid); passou a ler `app.org_id` como texto. Backfill de 8 linhas de
  `crm_automation_rules` com `organization_id` nulo.
- **0179** — a Neon Data API estava viva na internet pública, com a role
  `authenticated` tendo leitura **e escrita** nas 343 tabelas, 58 delas sem RLS
  nenhuma. Fechada por revogação (não por escrever 58 policies), incluindo
  `ALTER DEFAULT PRIVILEGES` para que tabela nova já nasça fechada.
- **0180** — removeu quatro cópias pontuais de 30/07, incluindo
  `zenfisio_artifact_cleanup_backup_20260730`, a única com PHI real
  (`patient_id, full_name, original_physical_exam`, 16 linhas).
- **0181** — destravou o login. Ver abaixo, porque é a parte mais importante.

### A falha mais séria encontrada (e o padrão que ela ensina)

Duas vezes seguidas o mesmo tipo de bug apareceu: **código que dependia de RLS
inerte para funcionar**, e que só quebrou quando a RLS passou a valer.

1. `db.ts` setava `app.org_id` com `set_config(..., true)` — escopo de
   *transação* — fora de qualquer transação. Via pooler do Neon isso parecia
   funcionar; no endpoint direto, a GUC sumia antes da query e toda tela
   protegida voltaria vazia. Corrigido com `comOrgNaTransacao`, que abre
   `BEGIN`, seta a GUC e roda a query no mesmo escopo.

2. `resolveAuthContext` (em `apps/api/src/lib/auth.ts`) descobre a organização
   do usuário lendo `profiles` — necessariamente **antes** de existir org, ou
   seja com `app.org_id` vazia. Medido: 0 de 15 perfis visíveis. O efeito não
   seria tela em branco, e sim pior: cairia no `DEFAULT_ORG_ID`
   (`04f4477c-7833-4f96-8571-33157940787e`), que não existe em `organizations`
   — a org real é `00000000-0000-0000-0000-000000000001`. Todo usuário passaria
   a operar num tenant inexistente, sem `profileId`, rebaixado a `viewer`.

A correção da 0181 **não** afrouxa `profiles` com uma policy do tipo "se a GUC
estiver vazia, libera" — isso reabriria a tabela para qualquer caminho de código
que esqueça de abrir o contexto. Em vez disso, expõe duas funções
`SECURITY DEFINER` de assinatura fixa (`auth_resolve_perfil`,
`auth_sincroniza_user_id`), sem `EXECUTE` para `PUBLIC` e com `search_path`
fixado.

**A lição, para o próximo caminho de código:** qualquer query que rode antes de
`runWithOrg` está sujeita a esse mesmo silêncio. Ela não dá erro — ela devolve
zero linhas. Se aparecer um comportamento estranho de "sumiu tudo" ou "voltou ao
padrão", suspeite disso primeiro.

---

## O único ponto não verificado

Não consegui emitir um JWT do Neon Auth, então validei `auth_resolve_perfil`
direto no banco (resolve por `user_id` e por e-mail para a org real, devolve
zero para uid inexistente, `app_rls` executa e `authenticated` não), mas **não**
fiz um login real pela tela.

**Faça isso primeiro.** Se a lista de pacientes vier vazia, o cutover precisa ser
revertido: no painel do Cloudflare, Hyperdrive → `fisioflow-neon` → trocar
`origin.user` de volta para `neondb_owner` (a senha dessa role sai do painel do
Neon). Isso restaura o comportamento antigo na hora, sem desfazer migration
nenhuma.

---

## Pendências

**Suas, fora do código:**

1. **Cota do GitHub Actions** — `github.com/settings/billing`. A CI está
   completamente inoperante: todo job morre em 2–3 segundos. Por isso toda
   verificação recente foi local (`tsc`, 243 testes, lint). Enquanto não for
   resolvido, nada é verificado automaticamente nos PRs.
2. **Rotacionar `GOOGLE_CLIENT_SECRET`** — exposto no incidente anterior.
3. **Abrir o chamado no suporte do GitHub** — texto pronto em
   `docs/lgpd/chamado-github-support.md`. O force-push tirou os objetos das refs,
   mas o GitHub os mantém como órfãos acessíveis por SHA direto até a equipe
   deles fazer a coleta de lixo.
4. **Confirmar o certificado iOS** em developer.apple.com.

**Técnicas, no código:**

5. **Tarefa #6 (higiene)** — ~35 tabelas com `organization_id` e sem policy.
   Deixou de ser exposição depois que a 0179 fechou a Data API; virou
   uniformidade. Não é urgente.
6. **UI de assinatura** — o backend está completo, mas nada chama
   `send-for-signature`. Funcionalidade órfã.
7. **Branches Neon para apagar** quando você tiver certeza de que está tudo bem:
   `br-plain-snow-aco9v8fi`, `br-crimson-wave-athrqwkc` e, por último, o ponto de
   restauração `br-raspy-boat-acavadrx`.

---

## Preparar a máquina nova

```bash
git clone https://github.com/rafaelminatto1/fisioflow-51658291.git
cd fisioflow-51658291
pnpm install
```

Autenticações a refazer (nenhuma está no repo): `gh auth login`,
`npx wrangler login`, e as credenciais dos MCP servers (Neon, Cloudflare,
GitHub) na configuração do Claude Code.

Não existe `.env` nem `.dev.vars` real na árvore — só arquivos `.example`. Os
segredos de produção vivem nos secrets do Worker, não em disco.

**A senha da role `app_rls` foi perdida** junto com o diretório temporário desta
sessão. Ela continua funcionando porque está guardada na configuração do
Hyperdrive, mas você não a tem mais. Se precisar conectar como `app_rls` por
`psql` a partir da máquina nova, gere uma nova com
`ALTER ROLE app_rls PASSWORD '...'` — e lembre de atualizar o Hyperdrive no mesmo
ato, senão o Worker perde o banco.

---

## Armadilhas

- **As branches locais eram história pré-purga.** Elas apareciam como "ahead
  5000+" não por terem trabalho novo, mas porque o `git filter-repo` reescreveu
  tudo. Subir qualquer uma delas reintroduziria no GitHub os segredos e a PHI que
  foram expurgados. Depois da formatação isso deixa de ser risco — o clone novo
  só terá a história limpa. **Não restaure branches de backup da máquina antiga.**
- **Não rode `prettier --write` em `apps/api/src/lib/db.ts`.** O arquivo não
  segue o padrão do prettier e reformatá-lo produz um diff de 300 linhas que
  enterra a mudança real. Aconteceu duas vezes.
- **O linter é `oxlint`** (`--max-warnings=200`), não biome. `pnpm run lint`
  termina com exit 0 apesar do volume de warnings — eles são pré-existentes.
- **O `.gitignore` tem regras que engolem arquivo legítimo em silêncio.** A linha
  `*backup*.sql` já bloqueou uma migration cujo nome tinha "backup"; a solução
  foi renomear a migration, não usar `git add -f`. A linha 294
  (`20??-??-??-*-this-session-*.txt`) mantém transcripts de sessão fora do repo.
  Se um `git add` parecer não fazer nada, rode `git check-ignore -v <arquivo>`.
- **Não declare `[[containers]]`** em `wrangler.toml`, nem na raiz nem em
  `[[env.production.containers]]`. O Durable Object já tem uma container
  application, e a tentativa de criar outra (`DURABLE_OBJECT_ALREADY_HAS_APPLICATION`)
  derruba o deploy inteiro do Worker, não só o container.
- **O hook de pre-commit dispara um `pnpm install` completo** e pode estourar
  timeout. Rodando lint e testes manualmente antes, `--no-verify` é aceitável.
- **O pooler do Neon mascara bugs de GUC.** Para testar RLS de verdade, use o
  endpoint direto (o host sem `-pooler`). Foi exatamente essa diferença que
  quase fez o bug do `db.ts` passar como "hipótese refutada".

---

## Comandos úteis

```bash
# Saúde da produção
curl https://api-pro.moocafisio.com.br/api/health/ready

# Deploy
pnpm run deploy:api:production
pnpm run deploy:web:production

# Verificação local (a CI não funciona)
cd apps/api && npx tsc --noEmit && npx vitest run src/lib/__tests__
pnpm run lint

# Sonda de RLS: prova que o cutover não apaga as telas
node scripts/rls-probe.mjs
```
