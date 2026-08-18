#!/usr/bin/env node
/**
 * Confere literais de string escritos em colunas enum do Postgres.
 *
 * Existe porque este erro não faz barulho em desenvolvimento: `status = 'ativo'`
 * numa coluna cujo enum só aceita `active|expired|used|cancelled|depleted`
 * compila, passa no typecheck e só explode em runtime (22P02) — no caso que
 * motivou o script, em rotas inteiras que ninguém percebeu estarem quebradas.
 *
 * Resolve aliases (`FROM patient_packages pp` -> pp) para não culpar a tabela
 * errada em queries com JOIN. Colunas sem qualificação só são atribuídas quando
 * a query toca uma tabela só.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/check-enum-literals.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const RAIZ = process.cwd();
const ALVOS = ["apps/api/src"];

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
const { rows } = await client.query(`
  SELECT c.table_name, c.column_name, array_agg(e.enumlabel::text) AS labels
    FROM information_schema.columns c
    JOIN pg_type t ON t.typname = c.udt_name
    JOIN pg_enum e ON e.enumtypid = t.oid
   WHERE c.table_schema = 'public'
   GROUP BY 1, 2`);
await client.end();

const schema = new Map();
for (const r of rows) {
  if (!schema.has(r.table_name)) schema.set(r.table_name, new Map());
  schema.get(r.table_name).set(r.column_name, new Set(r.labels));
}

const arquivos = [];
const walk = (dir) => {
  for (const nome of fs.readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (fs.statSync(p).isDirectory()) {
      if (!/node_modules|dist|\.wrangler|coverage/.test(p)) walk(p);
    } else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) {
      arquivos.push(p);
    }
  }
};
for (const alvo of ALVOS) walk(path.join(RAIZ, alvo));

/** Mapeia alias -> tabela e devolve também as tabelas sem alias. */
function tabelasDaQuery(sql) {
  const porAlias = new Map();
  const todas = new Set();
  const re = /\b(?:UPDATE|INSERT\s+INTO|FROM|JOIN)\s+([a-z_][a-z0-9_]*)(?:\s+(?:AS\s+)?([a-z_][a-z0-9_]*))?/gi;
  for (const m of sql.matchAll(re)) {
    const tabela = m[1].toLowerCase();
    const alias = m[2]?.toLowerCase();
    todas.add(tabela);
    if (alias && !["set", "where", "on", "values", "select", "using", "as", "left", "inner", "join"].includes(alias)) {
      porAlias.set(alias, tabela);
    }
  }
  return { porAlias, todas };
}

const achados = [];

for (const arquivo of arquivos) {
  const texto = fs.readFileSync(arquivo, "utf8");
  const stmts = texto.match(/`[^`]*\b(?:UPDATE|INSERT INTO|FROM|JOIN)\b[^`]*`/gi) ?? [];

  for (const stmt of stmts) {
    const { porAlias, todas } = tabelasDaQuery(stmt);

    const verificar = (qualificador, coluna, literal, contexto) => {
      let tabelas;
      if (qualificador) {
        const resolvida = porAlias.get(qualificador.toLowerCase()) ?? qualificador.toLowerCase();
        if (!schema.has(resolvida)) return;
        tabelas = [resolvida];
      } else {
        // Sem qualificação só é seguro atribuir se a query toca uma tabela só.
        if (todas.size !== 1) return;
        tabelas = [...todas];
      }
      for (const tabela of tabelas) {
        const labels = schema.get(tabela)?.get(coluna.toLowerCase());
        if (labels && !labels.has(literal)) {
          achados.push({ arquivo, tabela, coluna, literal, contexto, labels: [...labels] });
        }
      }
    };

    for (const m of stmt.matchAll(/(?:\b([a-z_][a-z0-9_]*)\.)?\b([a-z_]+)\s*(?:=|<>|!=)\s*'([^']+)'/gi)) {
      verificar(m[1], m[2], m[3], "comparacao/atribuicao");
    }
    for (const m of stmt.matchAll(/(?:\b([a-z_][a-z0-9_]*)\.)?\b([a-z_]+)\s+IN\s*\(([^)]*)\)/gi)) {
      for (const lit of m[3].matchAll(/'([^']+)'/g)) verificar(m[1], m[2], lit[1], "IN");
    }
  }
}

const vistos = new Map();
for (const a of achados) {
  const chave = `${a.arquivo}|${a.tabela}.${a.coluna}|${a.literal}`;
  if (!vistos.has(chave)) vistos.set(chave, a);
}

if (!vistos.size) {
  console.log("OK: nenhum literal invalido em coluna enum.");
} else {
  for (const a of vistos.values()) {
    console.log(`${path.relative(RAIZ, a.arquivo)}`);
    console.log(`  ${a.tabela}.${a.coluna} = '${a.literal}' (${a.contexto})`);
    console.log(`  aceita: ${a.labels.join(" | ")}\n`);
  }
  console.log(`${vistos.size} literal(is) invalido(s).`);
  process.exitCode = 1;
}
