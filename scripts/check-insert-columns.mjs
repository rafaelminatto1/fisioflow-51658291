#!/usr/bin/env node
/**
 * Procura INSERTs em SQL cru que omitem coluna NOT NULL sem default.
 *
 * Motivador: POST /api/packages/sell omitia `name` e `remaining_sessions`
 * (ambas NOT NULL, sem default) — o endpoint falhava 100% das vezes e ninguém
 * percebeu, porque a tabela nunca teve linhas para denunciar.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/check-insert-columns.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const RAIZ = process.cwd();

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
const { rows } = await client.query(`
  SELECT table_name, column_name
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND is_nullable = 'NO'
     AND column_default IS NULL
     AND is_generated = 'NEVER'
     AND is_identity = 'NO'`);
await client.end();

const obrigatorias = new Map();
for (const r of rows) {
  if (!obrigatorias.has(r.table_name)) obrigatorias.set(r.table_name, new Set());
  obrigatorias.get(r.table_name).add(r.column_name);
}

const arquivos = [];
const walk = (dir) => {
  for (const nome of fs.readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (fs.statSync(p).isDirectory()) {
      if (!/node_modules|dist|\.wrangler|coverage/.test(p)) walk(p);
    } else if (/\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome)) arquivos.push(p);
  }
};
walk(path.join(RAIZ, "apps/api/src"));

let problemas = 0;

for (const arquivo of arquivos) {
  const texto = fs.readFileSync(arquivo, "utf8");
  // D1 (SQLite) usa .prepare() e tem schema proprio — nao vale conferir contra o Postgres.
  if (/\.prepare\(/.test(texto)) continue;

  for (const m of texto.matchAll(/INSERT\s+INTO\s+([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi)) {
    const tabela = m[1].toLowerCase();
    const exigidas = obrigatorias.get(tabela);
    if (!exigidas) continue;

    // Lista de colunas montada em runtime: nada a conferir estaticamente.
    if (m[2].includes("${")) continue;

    const informadas = new Set(
      m[2]
        .split(",")
        .map((c) => c.trim().toLowerCase().replace(/["`]/g, ""))
        .filter(Boolean),
    );
    const faltando = [...exigidas].filter((c) => !informadas.has(c));
    if (faltando.length) {
      problemas++;
      console.log(`${path.relative(RAIZ, arquivo)}`);
      console.log(`  INSERT INTO ${tabela} nao informa: ${faltando.join(", ")}`);
      console.log(`  (NOT NULL sem default -> o insert falha sempre)\n`);
    }
  }
}

if (!problemas) console.log("OK: todo INSERT informa as colunas obrigatorias.");
else {
  console.log(`${problemas} INSERT(s) com coluna obrigatoria faltando.`);
  process.exitCode = 1;
}
