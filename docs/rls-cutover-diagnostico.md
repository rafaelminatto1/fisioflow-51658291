# RLS: por que não está ligado, e o que custa ligar

**Data:** 2026-08-11
**Onde foi medido:** branch Neon isolada `br-quiet-mouse-ac42hlws` (cópia de produção).
Produção não foi tocada.

## Resumo

O RLS deste banco foi desenhado para o caminho da **Neon Data API** (role
`authenticated`), não para o caminho do **Worker**. O Worker conecta como
`neondb_owner`, que é dono das tabelas e tem `BYPASSRLS`, então nunca passou
pelo sistema de row security. As 291 tabelas "com RLS" não filtram nada para a
aplicação — não por bug, mas porque a aplicação entra por uma porta onde as
policies não se aplicam.

Ligar o isolamento no caminho do Worker **quebraria 123 tabelas**, medido, não
estimado.

## Como se descobre

Criando uma role sem bypass e consultando com o contexto de organização setado
corretamente:

```sql
CREATE ROLE rls_probe LOGIN NOBYPASSRLS;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rls_probe;
-- na transação:
SELECT set_config('app.org_id', '<org>', true);
SET LOCAL ROLE rls_probe;
SELECT count(*) FROM patients;      -- 1022  ✔
SELECT count(*) FROM appointments;  --    0  ✘  (existem 14.604)
```

`appointments` tem 14.604 linhas, todas com o `organization_id` certo, e a
policy compara corretamente. O que difere é a linha `TO`:

```
policy_appointments_isolation | PERMISSIVE | ALL | {authenticated}
```

Ela vale só para `authenticated`. Para qualquer outra role, nenhuma policy se
aplica — e RLS habilitado sem policy aplicável é *default deny*.

## Distribuição das policies

| Aplicam-se a | Policies | Tabelas |
| --- | ---: | ---: |
| `{public}` | 258 | 197 |
| `{authenticated}` | 110 | 110 |
| `{app_runtime}` | 3 | 3 |

## Raio de explosão do cutover

| Situação | Tabelas |
| --- | ---: |
| Cegas por policy escopada em role errada | 95 |
| Cegas por RLS ligado sem policy nenhuma | 28 |
| **Total que retornaria zero linhas** | **123** |

Inclui o núcleo do produto: `appointments`, `notes`, `medical_reports`,
`medical_report_templates`, `patient_exams`, `patient_documents`,
`physical_examinations`, `patient_surgeries`, `patient_pathologies`, `payments`,
`transactions`, `financial_accounts`, `commission_payouts`, `audit_logs`,
`lgpd_consents`, `marketing_consents`, `organization_members`, `mfa_settings`,
toda a família `note_*` e toda a família `biomechanics_*`.

Traduzindo: agenda vazia, prontuário vazio, financeiro vazio, notas vazias.

## Bloqueio de credencial

`ALTER ROLE app_runtime NOBYPASSRLS` — a correção que parecia óbvia — falha:

```
NeonDbError: permission denied to alter role
```

Só superusuário altera `BYPASSRLS`, e o Neon não concede superusuário.
`neondb_owner` é membro de `neon_superuser`, o que não basta.

O contorno existe e foi verificado: **criar uma role nova já sem o atributo**
funciona (`CREATE ROLE ... NOBYPASSRLS` foi aceito). Então o cutover não é
"remover o bypass da role atual", é "criar uma role limpa e apontar o Hyperdrive
para ela".

## O que a documentação do Neon confirma

`docs/guides/row-level-security.md` e `docs/data-api/access-control.md`, lidos em
2026-08-11, tratam RLS **inteiramente como recurso da Data API**:

> "When using the Data API for client-side querying, RLS policies are required
> to secure your data."
> "All tables accessed via the Data API must have RLS enabled."

A role `authenticated` é descrita como aquela para a qual a Data API troca ao
receber um JWT válido. O padrão de policy recomendado é exatamente
`FOR ALL TO authenticated USING (select auth.user_id() = user_id)`.

E a tabela de estados confirma o default-deny das 28:

| Estado | Comportamento |
| --- | --- |
| RLS desligado | todos veem todas as linhas |
| **RLS ligado, sem policy** | **acesso bloqueado, ninguém vê nada** |
| RLS ligado + policy | linhas filtradas pela regra |

Em nenhum momento a doc contempla um segundo caminho de acesso — um Worker com
role própria de Postgres. As 110 policies não estão erradas: estão escopadas
para o caminho para o qual foram escritas. O caminho do Worker simplesmente
nunca teve desenho de RLS.

### Incoerência que decorre disso

`policy_appointments_isolation` está escopada `TO authenticated` — a role da
Data API — mas a expressão usa `current_setting('app.org_id')`, que é o
mecanismo do **Worker**. A Data API nunca seta esse GUC.

Efeito: a policy não protege o Worker (que bypassa) **e bloqueia a Data API**
(que não tem o GUC setado). Ela não serve a nenhum dos dois caminhos.

Auditado: **as 110 fazem isso.** Nenhuma usa `auth.user_id()` nem o claim do
JWT; todas as 110 usam `current_setting('app.org_id')`.

```
to_auth_mas_usa_guc_do_worker : 110
to_auth_e_usa_jwt             :   0
to_auth_e_usa_auth_user_id    :   0
```

Não é um caso isolado: é o padrão inteiro. As policies foram escritas com o
mecanismo do Worker e escopadas para a role da Data API.

**Por que ninguém notou:** o módulo `src/lib/api/neon-data-api.ts` existe, mas
o único arquivo que o referencia é o barrel `src/lib/api/index.ts` — nenhum
consumidor real. A Data API está provisionada e não é usada. Então as 110
policies nunca foram exercitadas por nenhum dos dois caminhos: o Worker bypassa,
e a Data API não é chamada.

Isso explica como uma inconsistência de 100% passou despercebida, e também
significa que corrigi-las agora é seguro — não há tráfego dependendo do
comportamento atual.

## Herança de role: testada, e muda o custo

A pergunta que decide se o cutover é barato ou caro: uma policy escopada
`TO alguma_role` vale para uma role que é **membro** dela?

Testado na branch isolada, com tabela descartável:

```sql
CREATE TABLE rls_heranca_teste (id int, org text);
INSERT INTO rls_heranca_teste VALUES (1,'a'),(2,'b');
ALTER TABLE rls_heranca_teste ENABLE ROW LEVEL SECURITY;
ALTER TABLE rls_heranca_teste FORCE ROW LEVEL SECURITY;
CREATE ROLE papel_pai NOLOGIN;
CREATE POLICY p_pai ON rls_heranca_teste FOR ALL TO papel_pai USING (true);
GRANT papel_pai TO rls_probe;
SET LOCAL ROLE rls_probe;
SELECT count(*) FROM rls_heranca_teste;   -- 2  ✔ herda
```

**Sim, herda.** Então, em tese, bastaria dar à role de runtime a membership em
`authenticated` e as 95 policies passariam a valer, sem reescrever nenhuma.

### Só que não dá para conceder

```
GRANT authenticated TO rls_probe;
-- NeonDbError: permission denied to grant role "authenticated"
```

Olhando o catálogo de membros:

| Membro de `authenticated` | admin_option |
| --- | --- |
| `neondb_owner` | **false** |
| `neon_service` | true |
| `authenticator` | false |

`neondb_owner` **já é membro** de `authenticated` — mas sem `admin_option`, e
por isso não repassa. Quem administra é `neon_service` / `cloud_admin`, roles
internas do Neon.

Detalhe que decorre disso e vale registrar: como `neondb_owner` já herda
`authenticated`, as 95 policies **já se aplicariam a ele** se não fosse o
`BYPASSRLS`. O bypass é a única coisa entre o estado atual e o isolamento
funcionando no caminho do Worker — e é justamente o atributo que não temos
permissão para alterar.

### Restam dois caminhos

**A — pedir ao Neon.** Remover `BYPASSRLS` de uma role, ou conceder
`admin_option` em `authenticated`. Fora do nosso controle, depende de suporte.

**B — reescopar as policies.** Migration mecânica trocando `TO authenticated`
por `TO public` (ou incluindo a role de runtime) nas 95, mais policies novas
para as 28 sem nenhuma. Inteiramente sob nosso controle, testável na branch
isolada, e verificável pela mesma sonda que produziu este diagnóstico.

Recomendo **B**, e tentar **A** em paralelo: se o Neon responder, B fica mais
simples, mas ficar esperando resposta de suporte para destravar isolamento
multi-tenant é dependência ruim.

## Sequência viável

Cada passo verificável na branch isolada antes de produção.

1. **Criar a role de runtime** sem bypass, com CRUD em todas as tabelas e
   `USAGE, SELECT` nas sequences. Já validado: 339 de 339 tabelas cobertas
   depois de `GRANT ... ON ALL TABLES IN SCHEMA public`.
2. **Re-escopar as 95 policies** de `TO authenticated` para incluir a role de
   runtime. Alternativa mais barata e provavelmente melhor: conceder a role
   `authenticated` **para** a role de runtime, fazendo-a herdar as policies em
   vez de duplicá-las. Precisa ser testado — herança de role e cláusula `TO`
   têm interação sutil.
3. **Escrever policies para as 28 tabelas** que têm RLS ligado e nenhuma policy.
   Hoje são invisíveis para qualquer role sem bypass.
4. **Rodar a sonda de novo**: para cada uma das 339 tabelas, contar linhas com
   a role de runtime e o `app.org_id` setado, e comparar com a contagem como
   dono. Critério de aceite: nenhuma tabela cai para zero indevidamente.
5. **Testar com duas organizações**, provando que A não vê B, e que sem
   `app.org_id` o resultado é zero.
6. **Só então** trocar o usuário no Hyperdrive de produção.

## Por que vale a pena, mesmo custando isso

Hoje o isolamento entre clínicas depende inteiramente de todo trecho de código
do Worker lembrar de filtrar por `organization_id`. Uma rota que esqueça vaza
dados de prontuário entre clínicas, e nada no banco impede. Com uma
organização isso é teórico; no segundo cliente vira exposição real.

A migration `0171` já preparou parte do terreno — `FORCE` em 96 tabelas e três
policies que não isolavam nada. Ela é inerte hoje, de propósito: mexe no que
estaria errado no dia do cutover, sem depender dele.

## Estado das tabelas sem policy (atualizado em 2026-08-12)

As 28 tabelas com RLS ligado e zero policies foram fechadas pelas migrations
`0173`, `0174` e `0175`. Depois da `0175` o conjunto está **vazio** — nenhuma
tabela em default-deny.

A `0175` fechou as duas últimas:

- `document_signatures` ganhou `organization_id` própria (com `DEFAULT` vindo
  do GUC `app.org_id`), em vez de uma policy com `CASE` sobre a FK polimórfica
  `document_id`/`document_type`. A tabela está vazia e o único produtor no
  código posta `document_type: "session"`.
- `asset_annotations` teve o RLS **desligado**: 0 linhas, nenhuma referência em
  `apps/api/src`, `src` ou `apps/web`, e a tabela `assets` não existe. É resto
  de um lote de schema de março/2026 que nunca foi ligado.

### Bloqueio novo que o cutover herda

As rotas **públicas** de assinatura em
`apps/api/src/routes/documentSignatures.ts` (`GET /verify`,
`GET /sign/:token`, `POST /sign/:token/confirm`) rodam sem `requireAuth` e
portanto sem `app.org_id`. Com qualquer policy em `document_signatures` — a da
`0175` ou qualquer alternativa — elas passam a devolver zero linhas depois do
cutover: o link de assinatura enviado por WhatsApp vira 404.

A correção é de aplicação: resolver a organização pelo próprio `signing_token`
num contexto privilegiado e só então abrir a transação com `createPoolForOrg`.
Isso é **pré-requisito do cutover**, não trabalho de migration.

## Higiene

A role `rls_probe` criada para este diagnóstico existe apenas na branch
isolada. Não replicar em produção.
