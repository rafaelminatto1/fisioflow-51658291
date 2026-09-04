import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { promoteStagingToAppointments, normalizeStatus } from './promote-zenfisio-staging.mjs';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!process.env.ORG_ID) throw new Error('ORG_ID não informado');
if (!process.env.THERAPIST_ID) throw new Error('THERAPIST_ID não informado');
const file = process.argv[2];
if (!file) throw new Error('informe o arquivo JSON de eventos');

const raw = JSON.parse(await readFile(file, 'utf8'));
const events = raw.map((e) => ({
  sourceEventId: e.id != null ? String(e.id) : null,
  eventDate: String(e.start ?? e.date ?? '').slice(0, 10),
  startTime: /^\d{4}-\d{2}-\d{2} (\d{2}:\d{2}:\d{2})/.test(e.start ?? '')
    ? (e.start ?? '').split(' ')[1]
    : (e.start ?? '').length > 10
      ? '00:00:00'
      : '00:00:00',
  sourceStatus: e.status,
  sourceContactId: e.contact_id != null ? String(e.contact_id) : null,
})).filter((e) => e.sourceEventId);

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const result = await promoteStagingToAppointments(client, {
    organizationId: process.env.ORG_ID,
    therapistId: process.env.THERAPIST_ID,
    events,
  });
  console.log(JSON.stringify(result, null, 2));
} finally {
  await client.end();
}
