import { Client } from 'pg';

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const runs = await client.query('SELECT * FROM zenfisio_sync_runs ORDER BY started_at DESC LIMIT 5');
console.log('Sync runs:');
runs.rows.forEach(r => console.log(r));
const events = await client.query('SELECT count(*) as total, count(*) filter (where imported_at is not null) as imported FROM zenfisio_calendar_events');
console.log('Events:', events.rows[0]);
await client.end();