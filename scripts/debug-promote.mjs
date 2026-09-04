import { Client } from 'pg';

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  // Get one staged event with id
  const result = await client.query(`
    SELECT source_event_id, source_fingerprint, event_date, start_time, source_status, normalized_status
    FROM zenfisio_calendar_events
    WHERE organization_id = '00000000-0000-0000-0000-000000000001'
      AND source_event_id IS NOT NULL
    LIMIT 3
  `);
  console.log('Sample events:', result.rows);

  // Check appointments schema
  const cols = await client.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_name = 'appointments' AND table_schema = 'public'
    ORDER BY ordinal_position
  `);
  console.log('Appointments columns:');
  cols.rows.forEach((r) => console.log(' ', r.column_name, ':', r.data_type, r.is_nullable === 'NO' ? 'NOT NULL' : ''));

  // Test direct insert
  const test = await client.query(`
    INSERT INTO appointments
      (organization_id, therapist_id, source_fingerprint, date, start, status, created_at, updated_at)
    VALUES ($1, $2, $3, $4::date, $5::time, $6, NOW(), NOW())
    ON CONFLICT (organization_id, source_fingerprint) DO UPDATE SET updated_at = NOW()
    RETURNING id
  `, ['00000000-0000-0000-0000-000000000001', '95314f6c-da97-4409-a61f-c67234dec2b3', 'test-fp-1', '2026-09-04', '08:00:00', 'agendado']);
  console.log('Test insert:', test.rows[0]);
  await client.query(`DELETE FROM appointments WHERE source_fingerprint = 'test-fp-1'`);
} finally {
  await client.end();
}
