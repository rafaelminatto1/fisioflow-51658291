#!/usr/bin/env node
/**
 * Confere se colunas qualificadas em SQL cru (alias.coluna) existem mesmo.
 *
 * Motivador: a agenda publica filtrava por `appointment_date`, coluna que nao
 * existe (o certo e `date`). A query estourava, um catch devolvia "nenhum
 * horario ocupado" e todo horario aparecia livre — risco de agendamento
 * duplicado, sem nenhum sinal de erro.
 *
 * So analisa referencias qualificadas por alias/tabela: sem qualificacao nao da
 * para saber a qual tabela a coluna pertence, e o palpite geraria ruido.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/check-sql-columns.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const RAIZ = process.cwd();

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
const { rows } = await client.query(
  `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'`,
);
await client.end();

const colunas = new Map();
for (const r of rows) {
  if (!colunas.has(r.table_name)) colunas.set(r.table_name, new Set());
  colunas.get(r.table_name).add(r.column_name);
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

const PALAVRAS = new Set([
  "set", "where", "on", "values", "select", "using", "as", "left", "inner",
  "join", "and", "or", "not", "null", "from", "by", "order", "group", "when",
  "then", "else", "end", "case", "into", "update", "insert", "delete",
]);

const achados = new Map();

for (const arquivo of arquivos) {
  const texto = fs.readFileSync(arquivo, "utf8");
  if (/\.prepare\(/.test(texto)) continue; // D1/SQLite tem schema proprio

  for (const stmt of texto.match(/`[^`]*\b(?:FROM|JOIN|UPDATE|INSERT INTO)\b[^`]*`/gi) ?? []) {
    if (stmt.includes("${")) continue; // SQL montado em runtime

    // Nomes de CTE (WITH x AS (...)) podem coincidir com tabelas reais; se
    // resolvermos por eles, acusamos colunas "inexistentes" que sao da CTE.
    const ctes = new Set(
      [...stmt.matchAll(/(?:WITH\s+|,\s*)([a-z_][a-z0-9_]*)\s+AS\s*\(/gi)].map((m) =>
        m[1].toLowerCase(),
      ),
    );

    // Um alias pode apontar para tabelas diferentes em CTEs diferentes do mesmo
    // statement (em clinicMetrics, `p` e profiles numa CTE e payments noutra).
    // Guardamos todos os destinos e descartamos os ambiguos: acusar por palpite
    // gera ruido pior do que deixar passar.
    const destinos = new Map();
    const registrar = (chave, tabela) => {
      if (!destinos.has(chave)) destinos.set(chave, new Set());
      destinos.get(chave).add(tabela);
    };

    for (const m of stmt.matchAll(
      /\b(?:UPDATE|INSERT\s+INTO|FROM|JOIN|USING)\s+([a-z_][a-z0-9_]*)(?:\s+(?:AS\s+)?([a-z_][a-z0-9_]*))?/gi,
    )) {
      const tabela = m[1].toLowerCase();
      if (ctes.has(tabela) || !colunas.has(tabela)) continue;
      registrar(tabela, tabela);
      const alias = m[2]?.toLowerCase();
      if (alias && !PALAVRAS.has(alias)) registrar(alias, tabela);
    }

    const porAlias = new Map();
    for (const [chave, tabelas] of destinos) {
      if (tabelas.size === 1) porAlias.set(chave, [...tabelas][0]);
    }

    for (const m of stmt.matchAll(/\b([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)\b/gi)) {
      const qualificador = m[1].toLowerCase();
      const coluna = m[2].toLowerCase();
      if (ctes.has(qualificador)) continue;
      const tabela = porAlias.get(qualificador);
      if (!tabela) continue;
      if (colunas.get(tabela).has(coluna)) continue;
      const chave = `${arquivo}|${tabela}.${coluna}`;
      if (!achados.has(chave)) achados.set(chave, { arquivo, tabela, coluna });
    }
  }
}

if (!achados.size) {
  console.log("OK: nenhuma coluna inexistente em SQL cru.");
} else {
  for (const a of achados.values()) {
    console.log(`${path.relative(RAIZ, a.arquivo)}\n  ${a.tabela}.${a.coluna} nao existe\n`);
  }
  console.log(`${achados.size} referencia(s) a coluna inexistente.`);
  process.exitCode = 1;
}
