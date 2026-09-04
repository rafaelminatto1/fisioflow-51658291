import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateIntegrity } from './verify-zenfisio-jsonb-integrity.mjs';

test('integridade aprova invariantes zeradas', () => {
  const result = evaluateIntegrity({ statusNulls: 0, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.clinicalUnlinked, 0);
});

test('integridade reprova vínculo clínico órfão', () => {
  assert.equal(evaluateIntegrity({ clinicalUnlinked: 1 }).ok, false);
});

test('integridade reprova somente violações duras', () => {
  const result = evaluateIntegrity({ statusNulls: 1, uncatalogedStatuses: 0, duplicateSourceIdentities: 0, importedOrphans: 0, clinicalUnlinked: 0 });
  assert.equal(result.ok, false);
  assert.equal(result.statusNulls, 1);
});
