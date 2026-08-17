#!/usr/bin/env node
/**
 * Aplica um arquivo .sql de `apps/api/migrations/` em uma branch Neon.
 *
 * Existe porque `pnpm db:migrate` está travado de propósito (ver db-guard.mjs):
 * as migrations de feature deste repo são aplicadas manualmente, uma a uma.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> --project-id <id> \
 *            --role-name app_migration --database-name neondb)" \
 *   node scripts/apply-sql-migration.mjs apps/api/migrations/0184_....sql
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
  console.error("PGURL ausente (use `neon connection-string ...`)");
  process.exit(1);
}

const sql = fs.readFileSync(sqlPath, "utf8");
const client = new pg.Client({ connectionString });

await client.connect();
try {
  await client.query("BEGIN");
  await client.query(sql);
  await client.query("COMMIT");
  console.log(`OK: ${sqlPath}`);
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`FALHOU: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
