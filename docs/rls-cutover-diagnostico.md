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

## Higiene

A role `rls_probe` criada para este diagnóstico existe apenas na branch
isolada. Não replicar em produção.
