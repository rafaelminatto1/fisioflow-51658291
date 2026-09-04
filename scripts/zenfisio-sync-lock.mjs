import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';

const STALE_MS = 2 * 60 * 60 * 1000;

export async function acquireSyncLock(lockPath, owner) {
  await mkdir(path.dirname(lockPath), { recursive: true });
  let handle;
  try {
    handle = await open(lockPath, 'wx');
    await handle.writeFile(JSON.stringify({ owner, pid: process.pid, startedAt: new Date().toISOString() }));
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    try {
      const current = JSON.parse(await readFile(lockPath, 'utf8'));
      const started = Date.parse(current.startedAt);
      const stale = Number.isFinite(started) && Date.now() - started > STALE_MS;
      let dead = false;
      try { process.kill(current.pid, 0); } catch { dead = true; }
      if (stale || dead) {
        await unlink(lockPath);
        return acquireSyncLock(lockPath, owner);
      }
    } catch { /* lock is held or unreadable; fail closed */ }
    throw new Error('sync ZenFisio já está em execução');
  }
  return {
    async release() {
      await handle.close();
      await unlink(lockPath).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    },
  };
}
