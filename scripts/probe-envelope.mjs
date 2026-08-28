import fs from 'fs';
import pg from 'pg';
const { Client } = pg;

const csPath = process.argv[2];
const conn = fs.readFileSync(csPath, 'utf-8').trim();

const client = new Client({ connectionString: conn });
await client.connect();

const r = await client.query(`
  SELECT count(*) AS total_sessions,
         count(*) FILTER (WHERE observacao ILIKE '%Envelopes%') AS with_envelope
  FROM sessions WHERE deleted_at IS NULL
`);
console.log('COUNTS:', JSON.stringify(r.rows[0]));

const ex = await client.query(`
  SELECT id, left(observacao, 500) AS head, right(observacao, 500) AS tail,
         length(observacao) AS len
  FROM sessions
  WHERE deleted_at IS NULL AND observacao ILIKE '%Envelopes%'
  LIMIT 3
`);
for (const row of ex.rows) {
  console.log('---- id', row.id, 'len', row.len, '----');
  console.log('HEAD:', JSON.stringify(row.head));
  console.log('TAIL:', JSON.stringify(row.tail));
}

await client.end();
