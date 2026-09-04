import test from 'node:test';
import assert from 'node:assert/strict';
import { promoteStagingToAppointments } from './promote-zenfisio-staging.mjs';

test('promoteStagingToAppointments ignora eventos sem id da fonte', () => {
  const calls = [];
  const client = { query: (sql) => { calls.push(sql); return Promise.resolve({ rows: [] }); } };
  return promoteStagingToAppointments(client, {
    organizationId: '00000000-0000-0000-0000-000000000001',
    therapistId: '95314f6c-da97-4409-a61f-c67234dec2b3',
    events: [
      { sourceEventId: null, eventDate: '2026-09-04', startTime: '08:00:00', sourceStatus: 'Agendado', sourceContactId: '1' },
      { sourceEventId: '42', eventDate: '2026-09-04', startTime: '08:30:00', sourceStatus: 'Atendido', sourceContactId: '2' },
    ],
  }).then((result) => {
    assert.equal(result.processed, 2);
    assert.equal(result.created, 1);
    assert.equal(result.updated, 0);
    assert.equal(result.failures, 0);
  });
});

test('promoteStagingToAppointments aborta se organização inválida', async () => {
  const client = { query: () => Promise.resolve({ rows: [] }) };
  await assert.rejects(
    () => promoteStagingToAppointments(client, { organizationId: '', therapistId: '', events: [] }),
    /organizationId e therapistId são obrigatórios/,
  );
});
