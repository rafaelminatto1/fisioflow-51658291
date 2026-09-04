import test from 'node:test';
import assert from 'node:assert/strict';
import { stageCalendarEvents } from './zenfisio-jsonb-staging.mjs';

function fakeClient() {
  const calls = [];
  return {
    calls,
    async query(text, values) {
      calls.push({ text, values });
      if (text.includes('INSERT INTO zenfisio_sync_runs')) return { rows: [{ id: 'run-1' }] };
      return { rows: [] };
    },
  };
}

test('staging grava uma execução e faz upsert sem emitir payload no log', async () => {
  const client = fakeClient();
  const result = await stageCalendarEvents(client, {
    organizationId: 'org-1',
    sourceStart: '2026-09-03',
    sourceEnd: '2026-09-03',
    mode: 'dry_run',
    events: [{ id: 42, contact_id: 10, name: 'Paciente', start: '2026-09-03 15:00:00', status: 'Agendado', segredo: 'não imprimir' }],
  });
  assert.equal(result.runId, 'run-1');
  assert.equal(result.stagedEvents, 1);
  assert.equal(client.calls.length, 3);
  assert.match(client.calls[0].text, /zenfisio_sync_runs/);
  assert.match(client.calls[1].text, /ON CONFLICT \(organization_id, source_fingerprint\)/);
  assert.match(client.calls[1].text, /source_payload/);
  assert.equal(client.calls[1].values[1], 'run-1');
  assert.match(client.calls[1].values.at(-1), /não imprimir/);
});

test('staging rejeita intervalo ou modo inválido antes de consultar banco', async () => {
  const client = fakeClient();
  await assert.rejects(
    stageCalendarEvents(client, { organizationId: 'org-1', sourceStart: '2026-09-04', sourceEnd: '2026-09-03', mode: 'dry_run', events: [] }),
    /intervalo/i,
  );
  assert.equal(client.calls.length, 0);
});
