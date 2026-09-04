import { createHash } from 'node:crypto';

function normalizeStatus(value) {
  const text = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (text.includes('avaliacao')) return 'avaliacao';
  if (text.includes('cancel')) return 'cancelado';
  if (text.includes('faltou') && (text.includes('aviso previo') || text.includes('com aviso'))) return 'faltou_com_aviso';
  if (text.includes('faltou') && text.includes('sem aviso')) return 'faltou_sem_aviso';
  if (text.includes('faltou')) return 'faltou';
  if (text.includes('nao atendido') && text.includes('sem cobranca')) return 'nao_atendido_sem_cobranca';
  if (text.includes('nao atendido')) return 'nao_atendido';
  if (text.includes('remarcar')) return 'remarcar';
  if (text.includes('confirm')) return 'presenca_confirmada';
  if (text.includes('atendido')) return 'atendido';
  return 'agendado';
}

function parseTimestamp(value) {
  const match = String(value ?? '').match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/);
  if (match) return { date: match[1], time: match[2].length === 5 ? `${match[2]}:00` : match[2] };
  const dateOnly = String(value ?? '').match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) return { date: dateOnly[1], time: '00:00:00' };
  return null;
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

function sourceId(event) {
  const value = event?.id ?? event?.event_id ?? event?.appointment_id;
  return value == null || String(value).trim() === '' ? null : String(value).trim();
}

export function eventFingerprint(event) {
  const id = sourceId(event);
  if (id) return `zenfisio:event:${id}`;
  const canonical = JSON.stringify(stableValue(event ?? {}));
  return `zenfisio:fingerprint:${createHash('sha256').update(canonical).digest('hex')}`;
}

export function normalizeCalendarEvent(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    throw new TypeError('evento deve ser um objeto');
  }
  const timestamp = parseTimestamp(event.start ?? event.date);
  if (!timestamp) throw new Error('evento sem data e hora utilizável');
  const end = parseTimestamp(event.end);
  return {
    sourceEventId: sourceId(event),
    sourceContactId: event.contact_id == null ? null : String(event.contact_id).trim() || null,
    sourceFingerprint: eventFingerprint(event),
    eventDate: timestamp.date,
    startTime: timestamp.time,
    endTime: end?.time ?? null,
    sourceStatus: event.status == null ? null : String(event.status),
    normalizedStatus: normalizeStatus(event.status),
    payload: structuredClone(event),
  };
}

export async function stageCalendarEvents(client, options) {
  const {
    organizationId,
    sourceStart,
    sourceEnd,
    mode,
    events = [],
  } = options ?? {};
  if (!organizationId) throw new Error('organizationId é obrigatório');
  if (!['dry_run', 'apply'].includes(mode)) throw new Error('modo inválido');
  if (!sourceStart || !sourceEnd || sourceStart > sourceEnd) throw new Error('intervalo de origem inválido');
  if (!Array.isArray(events)) throw new TypeError('events deve ser um array');

  const run = await client.query(`
    INSERT INTO zenfisio_sync_runs
      (organization_id, mode, source_start, source_end, raw_events)
    VALUES ($1, $2, $3::date, $4::date, $5)
    RETURNING id
  `, [organizationId, mode, sourceStart, sourceEnd, events.length]);
  const runId = run.rows[0]?.id;
  if (!runId) throw new Error('banco não retornou id da execução');

  let stagedEvents = 0;
  let failures = 0;
  for (const event of events) {
    try {
      const normalized = normalizeCalendarEvent(event);
      await client.query(`
        INSERT INTO zenfisio_calendar_events
          (organization_id, sync_run_id, source_event_id, source_fingerprint,
           source_contact_id, event_date, start_time, end_time, source_status,
           normalized_status, source_payload)
        VALUES ($1, $2, $3, $4, $5, $6::date, $7::time, $8::time, $9, $10, $11::jsonb)
        ON CONFLICT (organization_id, source_fingerprint) DO UPDATE SET
          sync_run_id = EXCLUDED.sync_run_id,
          source_event_id = EXCLUDED.source_event_id,
          source_contact_id = EXCLUDED.source_contact_id,
          event_date = EXCLUDED.event_date,
          start_time = EXCLUDED.start_time,
          end_time = EXCLUDED.end_time,
          source_status = EXCLUDED.source_status,
          normalized_status = EXCLUDED.normalized_status,
          source_payload = EXCLUDED.source_payload,
          last_error = NULL,
          updated_at = NOW()
      `, [
        organizationId,
        runId,
        normalized.sourceEventId,
        normalized.sourceFingerprint,
        normalized.sourceContactId,
        normalized.eventDate,
        normalized.startTime,
        normalized.endTime,
        normalized.sourceStatus,
        normalized.normalizedStatus,
        JSON.stringify(normalized.payload),
      ]);
      stagedEvents += 1;
    } catch {
      failures += 1;
    }
  }

  await client.query(`
    UPDATE zenfisio_sync_runs
    SET finished_at = NOW(), staged_events = $1, failures = $2,
        summary = $3::jsonb
    WHERE id = $4
  `, [stagedEvents, failures, JSON.stringify({ stagedEvents, failures }), runId]);
  return { runId, stagedEvents, failures };
}

export { normalizeStatus, parseTimestamp };
