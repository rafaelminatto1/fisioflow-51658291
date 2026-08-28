import fs from 'fs';
import pg from 'pg';
const { Client } = pg;

const conn = fs.readFileSync(process.argv[2], 'utf-8').trim();
const client = new Client({ connectionString: conn });
await client.connect();

// 1) Does "Envelopes" ever appear MORE than once, or NOT at the end?
const dup = await client.query(`
  SELECT
    count(*) FILTER (WHERE (length(observacao) - length(replace(observacao, 'Envelopes', ''))) / length('Envelopes') > 1) AS more_than_one,
    count(*) FILTER (WHERE strpos(observacao, 'Envelopes') > 0
                      AND position('Envelopes' in observacao) < length(observacao) - 250) AS not_near_end
  FROM sessions WHERE deleted_at IS NULL AND observacao ILIKE '%Envelopes%'
`);
console.log('DUP/END CHECK:', JSON.stringify(dup.rows[0]));

// 2) What text (if any) follows the LAST 'Criar envelope' marker?
const tailCheck = await client.query(`
  SELECT id,
         substr(observacao, strpos(observacao, 'Criar envelope') + length('Criar envelope')) AS after_marker
  FROM sessions
  WHERE deleted_at IS NULL AND observacao ILIKE '%Envelopes%'
  LIMIT 8
`);
for (const r of tailCheck.rows) {
  console.log('id', r.id, '| AFTER "Criar envelope":', JSON.stringify(r.after_marker));
}

// 3) Other clinical tables/columns that might hold the artifact
const cols = await client.query(`
  SELECT table_name, column_name, data_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND data_type IN ('text','character varying')
    AND (column_name ILIKE '%observacao%' OR column_name ILIKE '%observac%'
         OR column_name ILIKE '%nota%' OR column_name ILIKE '%evoluc%'
         OR column_name ILIKE '%clinical%' OR column_name ILIKE '%descricao%'
         OR column_name ILIKE '%notes%' OR column_name ILIKE '%anamn%')
  ORDER BY table_name, column_name
`);
console.log('CLINICAL TEXT COLUMNS:');
for (const c of cols.rows) console.log('  ', c.table_name, '.', c.column_name, '(', c.data_type, ')');

// scan each candidate column for the marker
for (const c of cols.rows) {
  try {
    const q = `SELECT count(*) AS n FROM ${c.table_name} WHERE ${c.column_name}::text ILIKE '%Envelopes%'`;
    const rr = await client.query(q);
    if (rr.rows[0].n > 0) console.log('  >>> MARKER FOUND in', c.table_name, '.', c.column_name, '=', rr.rows[0].n);
  } catch (e) { console.log('  (skip', c.table_name, '.', c.column_name, ':', e.message.split('\n')[0], ')'); }
}

await client.end();
