import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { acquireSyncLock } from './zenfisio-sync-lock.mjs';

test('bloqueia segunda execução e libera ao fechar', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zenfisio-lock-'));
  const lockPath = path.join(dir, 'sync.lock');
  const first = await acquireSyncLock(lockPath, 'test');
  await assert.rejects(acquireSyncLock(lockPath, 'test-2'), /já está em execução/i);
  await first.release();
  const second = await acquireSyncLock(lockPath, 'test-2');
  await second.release();
  await rm(dir, { recursive: true, force: true });
});
