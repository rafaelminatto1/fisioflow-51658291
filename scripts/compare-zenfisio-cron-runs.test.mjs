import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRuns } from './compare-zenfisio-cron-runs.mjs';

test('escolhe JSONB quando os dois shadow runs passam todos os gates', () => {
  const result = compareRuns(
    { failures: 0, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0, durationMs: 1000 },
    { failures: 0, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0, durationMs: 900 },
  );
  assert.equal(result.winner, 'jsonb');
  assert.deepEqual(result.hardFailures, []);
});

test('mantém legado quando JSONB tem falha dura', () => {
  const result = compareRuns(
    { failures: 0, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0 },
    { failures: 1, statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0 },
  );
  assert.equal(result.winner, 'legacy');
  assert.match(result.hardFailures.join(','), /jsonb.failures/);
});
