import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('migration JSONB cria staging com idempotência e rollback', async () => {
  const up = await readFile(new URL('../apps/api/migrations/0224_zenfisio_jsonb_staging.sql', import.meta.url), 'utf8');
  const down = await readFile(new URL('../apps/api/migrations/0224_zenfisio_jsonb_staging.down.sql', import.meta.url), 'utf8');
  assert.match(up, /source_payload\s+JSONB\s+NOT NULL/i);
  assert.match(up, /organization_id\s+UUID\s+NOT NULL/i);
  assert.match(up, /UNIQUE INDEX|CREATE UNIQUE INDEX/i);
  assert.match(up, /zenfisio_calendar_events/i);
  assert.match(down, /DROP TABLE IF EXISTS zenfisio_calendar_events/i);
  assert.match(down, /DROP TABLE IF EXISTS zenfisio_sync_runs/i);
});
