import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('sync diário mantém JSONB desligado por padrão e aborta se staging falhar', async () => {
  const source = await readFile(new URL('./sync-zenfisio-daily.mjs', import.meta.url), 'utf8');
  assert.match(source, /ZENFISIO_JSONB_SYNC === '1'/);
  assert.match(source, /scripts\/stage-zenfisio-calendar-events\.mjs/);
  assert.match(source, /Staging JSONB \(sem alterar appointments\)/);
  assert.match(source, /if \(JSONB_SYNC\) return 0/);
  assert.match(source, /acquireSyncLock/);
  assert.match(source, /finally/);
});
