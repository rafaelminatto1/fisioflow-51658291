import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { stageCalendarEvents } from './zenfisio-jsonb-staging.mjs';

export function selectEvents(raw) {
  if (!Array.isArray(raw)) throw new TypeError('arquivo de eventos deve conter um array');
  return raw.filter((event) => event && typeof event === 'object');
}

const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
const SOURCE_FILE = path.resolve(process.env.SOURCE_FILE ?? 'scripts/zenfisio-scraper/data/calendar_events_20210701_20260802_raw.json');
if (!process.env.SOURCE_FILE) throw new Error('SOURCE_FILE env var required');
const mode = process.argv.includes('--apply') ? 'apply' : 'dry_run';
const stagingOnly = process.argv.includes('--staging-only');

if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');
if (!stagingOnly) throw new Error('use --staging-only para evitar importação operacional');

const raw = JSON.parse(await readFile(SOURCE_FILE, 'utf8'));
const events = selectEvents(raw);
const client = new Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  const profile = await client.query(`
    SELECT organization_id
    FROM profiles
    WHERE lower(email) = lower($1)
    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
    LIMIT 1
  `, [IMPORT_USER_EMAIL]);
  if (!profile.rows.length) throw new Error('Perfil de importação não encontrado');
  const organizationId = profile.rows[0].organization_id;
  const dates = events
    .map((event) => String(event.start ?? event.date ?? '').slice(0, 10))
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  if (!dates.length) throw new Error('nenhum evento com data reconhecível');

  await client.query('BEGIN');
  try {
    const result = await stageCalendarEvents(client, {
      organizationId,
      sourceStart: dates[0],
      sourceEnd: dates.at(-1),
      mode,
      events,
    });
    await client.query('COMMIT');
    const summary = {
      mode,
      stagingOnly: true,
      sourceFile: SOURCE_FILE,
      rawEvents: raw.length,
      candidateEvents: events.length,
      ...result,
      appointmentsCreated: 0,
      appointmentsUpdated: 0,
    };
    const output = path.join(path.dirname(SOURCE_FILE), 'zenfisio_jsonb_staging_last_run.json');
    await writeFile(output, JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
} finally {
  await client.end();
}
