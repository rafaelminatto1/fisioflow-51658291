import { fileURLToPath } from 'node:url';

export function evaluateIntegrity(counts) {
  const result = {
    statusNulls: Number(counts.statusNulls ?? 0),
    uncatalogedStatuses: Number(counts.uncatalogedStatuses ?? 0),
    duplicateSourceIdentities: Number(counts.duplicateSourceIdentities ?? 0),
    importedOrphans: Number(counts.importedOrphans ?? 0),
    clinicalUnlinked: Number(counts.clinicalUnlinked ?? 0),
  };
  result.ok = result.statusNulls === 0
    && result.uncatalogedStatuses === 0
    && result.duplicateSourceIdentities === 0
    && result.importedOrphans === 0
    && result.clinicalUnlinked === 0;
  return result;
}

async function scalar(client, sql) {
  const response = await client.query(sql);
  return Number(response.rows[0]?.count ?? 0);
}

export async function readIntegrity(client) {
  const [statusNulls, uncatalogedStatuses, duplicateSourceIdentities, importedOrphans, clinicalUnlinked] = await Promise.all([
    scalar(client, `SELECT count(*) FROM appointments WHERE status IS NULL`),
    scalar(client, `
      SELECT count(*)
      FROM appointments a
      WHERE NOT EXISTS (
        SELECT 1 FROM appointment_status_settings s
        WHERE s.organization_id = a.organization_id AND s.key = a.status
      )
    `),
    scalar(client, `
      SELECT count(*) FROM (
        SELECT organization_id, source_fingerprint
        FROM zenfisio_calendar_events
        GROUP BY organization_id, source_fingerprint
        HAVING count(*) > 1
      ) duplicates
    `),
    scalar(client, `
      SELECT count(*) FROM zenfisio_calendar_events
      WHERE appointment_id IS NULL AND imported_at IS NOT NULL
    `),
    scalar(client, `
      SELECT count(*) FROM zenfisio_calendar_events
      WHERE source_payload ? 'evolution' AND appointment_id IS NULL
    `),
  ]);
  return evaluateIntegrity({ statusNulls, uncatalogedStatuses, duplicateSourceIdentities, importedOrphans, clinicalUnlinked });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { Client } = await import('pg');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não informado');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await readIntegrity(client);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  } finally {
    await client.end();
  }
}
