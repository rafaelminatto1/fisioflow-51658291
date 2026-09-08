#!/usr/bin/env node
/**
 * Aplica um arquivo .sql de `apps/api/migrations/` em uma branch Neon.
 *
 * Existe porque `pnpm db:migrate` está travado de propósito (ver db-guard.mjs):
 * as migrations de feature deste repo são aplicadas manualmente, uma a uma.
 *
 * USE O ROLE `neondb_owner`, NAO `app_migration`. Este cabecalho mandava
 * `app_migration` e isso quebra de duas formas:
 *
 *   1. O Neon nao devolve senha para `app_migration` — a connection string vem
 *      sem credencial e o `pg` morre em "SASL: client password must be a string".
 *   2. Pior, quando funciona: os DEFAULT PRIVILEGES deste banco estao definidos
 *      com `neondb_owner` como criador (`app_rls=arwd/neondb_owner`), e toda
 *      tabela existente pertence a ele. Uma tabela CRIADA por outro role nao
 *      herda esses grants, entao a API — que roda como `app_rls` — fica sem
 *      acesso a ela. As migrations nao trazem `GRANT` proprio.
 *
 * O modo de falha do item 2 engana: as rotas de leitura costumam ter try/catch
 * com fallback, entao so a ESCRITA quebra, e bem depois do deploy.
 *
 * Uso (bash / Git Bash):
 *   PGURL="$(npx neonctl connection-string <branch> --project-id <id> \
 *            --role-name neondb_owner --database-name neondb)" \
 *   node scripts/apply-sql-migration.mjs apps/api/migrations/0184_....sql
 *
 * Uso (PowerShell — o prefixo `VAR=... comando` do bash nao existe la):
 *   $env:PGURL = (npx neonctl connection-string <branch> --project-id <id> `
 *     --role-name neondb_owner --database-name neondb |
 *     Where-Object { $_ -match '^postgres' } | Select-Object -First 1)
 *   node scripts/apply-sql-migration.mjs apps/api/migrations/0184_....sql
 *   Remove-Item Env:PGURL
 *
 * Branches (projeto `minatto`, purple-union-72678311):
 *   dev-local  br-odd-butterfly-acdizpfq — o endpoint do .env.local (a antiga
 *              br-rapid-dew-acq6lqa7 foi recriada em 28/08/2026)
 *   production br-dawn-block-acf1bzzv
 *   `staging` nao e usada; nao aplicar la.
 *
 * O script CONFERE isso sozinho — o texto acima e so o porque:
 *   - recusa rodar se o role conectado nao for `neondb_owner`
 *     (escapatoria: IGNORAR_CHECAGEM_DE_ROLE=1);
 *   - depois de aplicar, ainda DENTRO da transacao, compara as tabelas de
 *     `public` antes e depois e checa o acesso de `app_rls` a cada tabela nova.
 *     Sem SELECT ou INSERT, faz ROLLBACK — a tabela inacessivel nao chega a
 *     existir, em vez de so quebrar a escrita semanas depois;
 *   - avisa (sem bloquear) quando a tabela nova nao tem RLS, ou tem RLS ligado
 *     e nenhuma policy.
 *
 * Roda tudo em uma transação: falhou, nada é aplicado.
 */
import fs from "node:fs";
import pg from "pg";

const sqlPath = process.argv[2];
if (!sqlPath) {
  console.error("Uso: node scripts/apply-sql-migration.mjs <arquivo.sql>");
  process.exit(1);
}

const connectionString = process.env.PGURL;
if (!connectionString) {
  console.error("PGURL ausente (use `npx neonctl connection-string ...`)");
  process.exit(1);
}

/** Role que a API usa em runtime — é o acesso dele que precisa sobreviver. */
const ROLE_DA_API = "app_rls";
/** Role cujos DEFAULT PRIVILEGES concedem acesso ao ROLE_DA_API. */
const ROLE_DE_MIGRATION = "neondb_owner";

/** Tabelas de `public`, com dono e o que o role da API pode fazer nelas. */
async function lerTabelas(client) {
  const { rows } = await client.query(
    `SELECT c.relname AS nome,
            pg_get_userbyid(c.relowner) AS dono,
            c.relrowsecurity AS rls,
            c.relforcerowsecurity AS rls_forcado,
            (SELECT count(*) FROM pg_policies p
              WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policies,
            has_table_privilege($1, c.oid, 'SELECT') AS le,
            has_table_privilege($1, c.oid, 'INSERT') AS insere,
            has_table_privilege($1, c.oid, 'UPDATE') AS atualiza
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'`,
    [ROLE_DA_API],
  );
  return new Map(rows.map((r) => [r.nome, r]));
}

const sql = fs.readFileSync(sqlPath, "utf8");
const client = new pg.Client({ connectionString });

await client.connect();
try {
  const {
    rows: [{ papel, banco }],
  } = await client.query("SELECT current_user AS papel, current_database() AS banco");

  // Criar tabela com outro role produz uma tabela que a API nao enxerga: os
  // DEFAULT PRIVILEGES deste banco estao definidos com `neondb_owner` como
  // criador, e as migrations nao trazem GRANT proprio.
  if (papel !== ROLE_DE_MIGRATION && !process.env.IGNORAR_CHECAGEM_DE_ROLE) {
    console.error(
      `FALHOU: conectado como "${papel}", esperado "${ROLE_DE_MIGRATION}".\n` +
        `  Tabela criada por outro role nao herda os DEFAULT PRIVILEGES e fica\n` +
        `  inacessivel para "${ROLE_DA_API}", que e quem a API usa.\n` +
        `  Refaca a connection string com --role-name ${ROLE_DE_MIGRATION}.\n` +
        `  (Se souber o que esta fazendo: IGNORAR_CHECAGEM_DE_ROLE=1)`,
    );
    process.exitCode = 1;
    await client.end();
    process.exit();
  }

  console.log(`Banco ${banco}, role ${papel}`);

  const antes = await lerTabelas(client);

  await client.query("BEGIN");
  await client.query(sql);

  // Conferencia AINDA DENTRO da transacao: uma tabela sem acesso para a API nao
  // chega a existir, em vez de so quebrar a escrita semanas depois do deploy.
  const depois = await lerTabelas(client);
  const novas = [...depois.values()].filter((t) => !antes.has(t.nome));

  const inacessiveis = novas.filter((t) => !t.le || !t.insere);
  if (inacessiveis.length > 0) {
    await client.query("ROLLBACK");
    console.error(
      `FALHOU (revertido): ${inacessiveis.length} tabela(s) nova(s) sem acesso para "${ROLE_DA_API}":`,
    );
    for (const t of inacessiveis) {
      console.error(
        `  - ${t.nome} (dono ${t.dono}) — SELECT:${t.le} INSERT:${t.insere} UPDATE:${t.atualiza}`,
      );
    }
    console.error(`  Adicione um GRANT explicito na migration, ou aplique como ${ROLE_DE_MIGRATION}.`);
    process.exitCode = 1;
    await client.end();
    process.exit();
  }

  await client.query("COMMIT");
  console.log(`OK: ${sqlPath}`);

  for (const t of novas) {
    console.log(
      `  + ${t.nome} — dono ${t.dono}, RLS ${t.rls ? (t.rls_forcado ? "forcado" : "ligado") : "DESLIGADO"}, ` +
        `${t.policies} policy(s), ${ROLE_DA_API}: SELECT/INSERT/UPDATE ok`,
    );
    // Multi-tenant: tabela sem RLS, ou com RLS e nenhuma policy, vaza ou tranca.
    if (!t.rls) {
      console.warn(`    AVISO: sem RLS — confira se ela realmente nao e por organizacao.`);
    } else if (Number(t.policies) === 0) {
      console.warn(`    AVISO: RLS ligado e nenhuma policy — ninguem enxerga linha alguma.`);
    }
  }
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`FALHOU: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
