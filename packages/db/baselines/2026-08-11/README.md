# Baseline de schema — 2026-08-11

Este diretório contém o snapshot canônico do schema da branch Neon isolada
`br-quiet-mouse-ac42hlws`, banco `neondb`, obtido pelo workflow **Schema
Baseline Snapshot**. O dump foi gerado apenas com `--schema-only` e não contém
linhas de tabelas.

## Verificação

Use `packages/db/scripts/verify-baseline.mjs`. Não compare `pg_dump | sha256sum`
com `manifest.schema_sha256` na mão: **esse hash não é reproduzível**. Desde a
17.6 (mitigação do CVE-2025-8714) o `pg_dump` emite um par
`\restrict <token>` / `\unrestrict <token>` com token aleatório por execução —
está nas linhas 5 e 23885 de `schema.sql`. A comparação byte a byte falha 100%
das vezes, inclusive com o banco intacto. `schema_sha256` prova só a integridade
do arquivo commitado em repouso; `schema.normalized.sha256` é o hash que sobrevive
entre execuções.

```bash
# sem banco: integridade do artefato commitado (roda em todo PR)
pnpm db:verify-baseline --mode offline

# contra a branch Neon isolada de onde este baseline saiu
DATABASE_URL=... pnpm db:verify-baseline --mode full

# contra um banco restaurado do zero — os OIDs mudam, então só a camada de
# catálogo é válida ali
DATABASE_URL=... pnpm db:verify-baseline --mode catalog
```

Saída: `0` paridade, `1` divergência real, `2` inconclusivo (crash, dump
truncado, saída vazia, config errada). `2` nunca é sucesso.

## Ativação futura

Este arquivo não fica em `packages/db/migrations/` de propósito. O journal
Drizzle atual não é replayável contra o schema existente. A ativação exige:

1. criar um journal novo contendo somente o baseline;
2. inserir o marcador desse baseline somente após uma verificação de paridade;
3. testar o baseline num banco vazio e os migrations futuros numa branch
   isolada já marcada.

Não execute `schema.sql` em produção ou em uma branch existente.
