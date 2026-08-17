# moocafisio

Reconstrução greenfield do sistema de gestão da clínica. **Não é refatoração do legado** e não recebe nenhum registro dele: banco novo vazio, só fixtures sintéticas.

Vive em `moocafisio/`, subpasta do repositório legado, com workspace próprio (DEC-032). Fora desta pasta, o legado é somente leitura.

## Estado

Primeiro slice vertical implementado: login → agenda da clínica inteira → lista paginada de pacientes → detalhe read-only, sobre RLS real com role `NOBYPASSRLS`.

| Camada | Onde |
|---|---|
| Schema, RLS, migrations | `packages/db/migrations/` |
| Contexto de RLS por transação | `packages/db/src/runtime/context.ts` |
| Catálogo de permissions | `packages/permissions/src/index.ts` |
| API (Hono/Worker) | `apps/api/src/` |
| Web (React/Vite) | `apps/web/src/` |
| Contrato OpenAPI | `packages/contracts/openapi/openapi.yaml` |
| Fixtures sintéticas | `packages/testing/src/fixtures.ts` |
| Gates de política | `tooling/scripts/` |

Runbook completo: [docs/runbooks/primeiro-slice.md](docs/runbooks/primeiro-slice.md).

## Invariantes que o código existe para sustentar

- `organization_id` vem do contexto autenticado, resolvido no servidor. O cliente nunca escolhe clínica nem membership (DEC-022).
- Token válido sem membership ativa recebe 403 — nunca organização default, nunca role viewer.
- Autorização é server-side por permission concreta. Menu escondido não é controle.
- Fisioterapeuta e estagiário não acessam relatório ou painel financeiro (DEC-020).
- Recurso de outro tenant responde 404, igual a inexistente.
- Nenhum PII/PHI entra em log, trace ou fixture.
- Grupos/turmas e DICOM/PACS não existem — nem tabela, rota, flag ou placeholder. O CI falha se aparecerem.

## Comandos

```bash
pnpm install
```

```bash
pnpm -r run typecheck && pnpm -r run test
```

```bash
node tooling/scripts/greenfield-scan.mjs && node tooling/scripts/exclusions-scan.mjs
```
