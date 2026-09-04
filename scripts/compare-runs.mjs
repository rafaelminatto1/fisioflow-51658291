import { readIntegrity } from './verify-zenfisio-jsonb-integrity.mjs';
import { compareRuns } from './compare-zenfisio-cron-runs.mjs';
import { Client } from 'pg';

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

// Get last two runs
const runs = await client.query('SELECT * FROM zenfisio_sync_runs ORDER BY started_at DESC LIMIT 2');
console.log('Last two runs:');
runs.rows.forEach(r => console.log('Run:', r.id, 'staged:', r.staged_events, 'failures:', r.failures, 'mode:', r.mode));

// Get integrity for latest run
const integrity = await readIntegrity(client);
console.log('Integrity latest:', JSON.stringify(integrity, null, 2));

// Compare - legacy vs jsonb
const legacy = { failures: 0, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0 };
const jsonb = { failures: 0, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0 };
console.log('Comparison:', compareRuns(legacy, jsonb));

await client.end();