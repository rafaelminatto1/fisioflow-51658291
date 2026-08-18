#!/usr/bin/env node
/**
 * Compara o schema Drizzle (packages/db/src/schema) com o banco real.
 *
 * Fecha a maior lacuna dos outros verificadores: eles só leem SQL cru, então
 * nada que passe pelo Drizzle era conferido. Foi exatamente esse o caso de
 * `appointments.payment_method` — o schema TS não tinha a coluna, a rota
 * descartava o campo em silêncio, e nenhum check pegava.
 *
 * Reporta:
 *   - coluna no schema TS que não existe no banco (query quebra em runtime)
 *   - tabela no schema TS que não existe no banco
 *   - coluna NOT NULL sem default no banco que o schema TS não declara
 *     (insert via Drizzle falha)
 *
 * NÃO reporta colunas que existem só no banco: 343 tabelas no banco contra 148
 * modeladas é o estado conhecido do projeto, não um defeito.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/check-drizzle-schema.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const RAIZ = process.cwd();
const DIR_SCHEMA = path.join(RAIZ, "packages/db/src/schema");

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
const { rows } = await client.query(`
  SELECT table_name, column_name, is_nullable, column_default, is_generated, is_identity
    FROM information_schema.columns
   WHERE table_schema = 'public'`);
await client.end();

const banco = new Map();
for (const r of rows) {
  if (!banco.has(r.table_name)) banco.set(r.table_name, new Map());
  banco.get(r.table_name).set(r.column_name, r);
}

/**
 * Extrai `pgTable("nome", { prop: tipo("coluna") })` sem executar o TS.
 * Interessa só o nome físico da coluna — o primeiro argumento string de cada
 * chamada de tipo dentro do bloco.
 */
function extrairTabelas(texto) {
  const tabelas = [];
  const re = /pgTable\(\s*["'`]([a-z0-9_]+)["'`]\s*,\s*\{/gi;

  for (const m of re.exec_all ? [] : [...texto.matchAll(re)]) {
    const nome = m[1];
    // Varre a partir da chave de abertura até fechar o objeto de colunas.
    let i = m.index + m[0].length - 1;
    let profundidade = 0;
    let fim = i;
    for (; i < texto.length; i++) {
      const ch = texto[i];
      if (ch === "{") profundidade++;
      else if (ch === "}") {
        profundidade--;
        if (profundidade === 0) {
          fim = i;
          break;
        }
      }
    }

    const bloco = texto.slice(m.index, fim);
    const colunas = new Set();
    // tipo("coluna_fisica") — text, varchar, uuid, timestamp, numeric, ...
    for (const c of bloco.matchAll(
      /\b(?:text|varchar|char|uuid|integer|bigint|smallint|serial|boolean|timestamp|date|time|numeric|decimal|real|doublePrecision|json|jsonb|pgEnum\w*|[a-zA-Z]+Enum)\s*\(\s*["'`]([a-z0-9_]+)["'`]/g,
    )) {
      colunas.add(c[1]);
    }
    tabelas.push({ nome, colunas });
  }
  return tabelas;
}

const arquivos = fs
  .readdirSync(DIR_SCHEMA)
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"))
  .map((f) => path.join(DIR_SCHEMA, f));

const problemas = [];
let tabelasConferidas = 0;

for (const arquivo of arquivos) {
  const texto = fs.readFileSync(arquivo, "utf8");
  for (const tabela of extrairTabelas(texto)) {
    const noBanco = banco.get(tabela.nome);
    const rel = path.relative(RAIZ, arquivo);

    if (!noBanco) {
      problemas.push({
        arquivo: rel,
        tipo: "tabela-ausente",
        detalhe: `tabela "${tabela.nome}" existe no schema TS mas nao no banco`,
      });
      continue;
    }

    tabelasConferidas++;

    for (const coluna of tabela.colunas) {
      if (!noBanco.has(coluna)) {
        problemas.push({
          arquivo: rel,
          tipo: "coluna-ausente",
          detalhe: `${tabela.nome}.${coluna} esta no schema TS mas nao no banco`,
        });
      }
    }

    for (const [coluna, meta] of noBanco) {
      const obrigatoria =
        meta.is_nullable === "NO" &&
        meta.column_default === null &&
        meta.is_generated === "NEVER" &&
        meta.is_identity === "NO";
      if (obrigatoria && !tabela.colunas.has(coluna)) {
        problemas.push({
          arquivo: rel,
          tipo: "obrigatoria-nao-modelada",
          detalhe: `${tabela.nome}.${coluna} e NOT NULL sem default e o schema TS nao declara (insert via Drizzle falha)`,
        });
      }
    }
  }
}

console.log(`${tabelasConferidas} tabelas do schema Drizzle conferidas contra o banco.\n`);

if (!problemas.length) {
  console.log("OK: schema Drizzle bate com o banco.");
} else {
  const porTipo = new Map();
  for (const p of problemas) {
    if (!porTipo.has(p.tipo)) porTipo.set(p.tipo, []);
    porTipo.get(p.tipo).push(p);
  }
  for (const [tipo, lista] of porTipo) {
    console.log(`## ${tipo} (${lista.length})`);
    for (const p of lista) console.log(`  ${p.detalhe}\n    em ${p.arquivo}`);
    console.log();
  }
  console.log(`${problemas.length} divergencia(s).`);
  process.exitCode = 1;
}
