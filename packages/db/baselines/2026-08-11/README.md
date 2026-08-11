# Baseline de schema — 2026-08-11

Este diretório contém o snapshot canônico do schema da branch Neon isolada
`br-quiet-mouse-ac42hlws`, banco `neondb`, obtido pelo workflow **Schema
Baseline Snapshot**. O dump foi gerado apenas com `--schema-only` e não contém
linhas de tabelas.

## Verificação

Antes de usar este baseline, valide `schema.sql` com `schema.sha256` e compare
as contagens e hashes de `manifest.json` em uma branch Neon isolada.

## Ativação futura

Este arquivo não fica em `packages/db/migrations/` de propósito. O journal
Drizzle atual não é replayável contra o schema existente. A ativação exige:

1. criar um journal novo contendo somente o baseline;
2. inserir o marcador desse baseline somente após uma verificação de paridade;
3. testar o baseline num banco vazio e os migrations futuros numa branch
   isolada já marcada.

Não execute `schema.sql` em produção ou em uma branch existente.
