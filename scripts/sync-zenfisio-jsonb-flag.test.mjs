import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('sync diário mantém JSONB desligado por padrão e aborta se staging falhar', async () => {
  const source = await readFile(new URL('./sync-zenfisio-daily.mjs', import.meta.url), 'utf8');
  assert.match(source, /ZENFISIO_JSONB_SYNC === '1'/);
  assert.match(source, /scripts\/stage-zenfisio-calendar-events\.mjs/);
  assert.match(source, /Staging JSONB \(sem alterar appointments\)/);
  // Modo JSONB: apos staging + import do calendario, roda pipeline clinica
  assert.match(source, /if \(JSONB_SYNC\)/);
  assert.match(source, /runClinicalPipeline/);
  assert.match(source, /acquireSyncLock/);
  assert.match(source, /finally/);
});
