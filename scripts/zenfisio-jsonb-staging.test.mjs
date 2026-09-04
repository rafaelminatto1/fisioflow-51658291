import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCalendarEvent, eventFingerprint } from './zenfisio-jsonb-staging.mjs';

test('normaliza status, timestamps e payload sem perder campos', () => {
  const event = {
    id: 270960050,
    contact_id: 5438840,
    name: 'Paciente Teste',
    start: '2026-09-03 15:00:00',
    end: '2026-09-03 16:00:00',
    status: 'Agendado',
    custom_field: 'preservar',
  };
  const normalized = normalizeCalendarEvent(event);
  assert.equal(normalized.sourceEventId, '270960050');
  assert.equal(normalized.sourceContactId, '5438840');
  assert.equal(normalized.eventDate, '2026-09-03');
  assert.equal(normalized.startTime, '15:00:00');
  assert.equal(normalized.endTime, '16:00:00');
  assert.equal(normalized.normalizedStatus, 'agendado');
  assert.equal(normalized.payload.custom_field, 'preservar');
  assert.deepEqual(event, {
    id: 270960050,
    contact_id: 5438840,
    name: 'Paciente Teste',
    start: '2026-09-03 15:00:00',
    end: '2026-09-03 16:00:00',
    status: 'Agendado',
    custom_field: 'preservar',
  });
});

test('gera fingerprint estável quando evento não tem id', () => {
  const a = { contact_id: 10, name: 'A', start: '2026-09-03 15:00:00', status: 'Agendado' };
  const b = { status: 'Agendado', start: '2026-09-03 15:00:00', name: 'A', contact_id: 10 };
  assert.equal(eventFingerprint(a), eventFingerprint(b));
});

test('usa id da fonte como fingerprint preferencial quando disponível', () => {
  assert.equal(eventFingerprint({ id: 42, name: 'A' }), 'zenfisio:event:42');
});

test('rejeita evento sem data/hora utilizável', () => {
  assert.throws(() => normalizeCalendarEvent({ name: 'Sem data' }), /data.*hora/i);
});
