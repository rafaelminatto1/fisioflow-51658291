import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import {
  classifyZenFisioCalendarEvent,
  normalizeZenFisioAppointmentStatus,
} from './zenfisio-scraper/lib/calendar-status.mjs';

const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
const SOURCE_FILE = path.resolve(process.env.SOURCE_FILE ?? 'scripts/zenfisio-scraper/data/calendar_events_raw.json');
if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');

function normalizeName(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/\u00a0/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
function displayName(event) {
  return String(event.name ?? event.title ?? '').normalize('NFKC').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}
function parseTimestamp(value) {
  const match = String(value ?? '').match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  return { date: match[1], time: `${match[2]}:${match[3] ?? '00'}` };
}
function eventKey(event) {
  return String(event.id ?? `${event.contact_id}|${event.start}|${displayName(event)}`);
}
function increment(map, key) {
  map[key] = (map[key] ?? 0) + 1;
}

const client = new Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  const profile = await client.query(`
    SELECT organization_id FROM profiles
    WHERE lower(email)=lower($1)
    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
    LIMIT 1
  `, [IMPORT_USER_EMAIL]);
  if (!profile.rows.length) throw new Error('Perfil de importação não encontrado');
  const organizationId = profile.rows[0].organization_id;
  const raw = JSON.parse(await readFile(SOURCE_FILE, 'utf8'));
  const eventsByKey = new Map();
  const administrative = {};
  for (const event of raw) {
    const classification = classifyZenFisioCalendarEvent(event);
    if (classification !== 'appointment') {
      increment(administrative, `${classification}:${String(event.status ?? '(vazio)')}`);
      continue;
    }
    if (!parseTimestamp(event.start ?? event.date) || !displayName(event)) continue;
    eventsByKey.set(eventKey(event), event);
  }
  const events = [...eventsByKey.values()];
  const dates = events.map((event) => parseTimestamp(event.start ?? event.date).date).sort();

  const patientsRes = await client.query(`
    SELECT id, full_name, notes FROM patients
    WHERE organization_id=$1 AND deleted_at IS NULL
  `, [organizationId]);
  const patientsByName = new Map();
  const patientsByZenId = new Map();
  for (const row of patientsRes.rows) {
    const name = normalizeName(row.full_name);
    if (!patientsByName.has(name)) patientsByName.set(name, row.id);
    const match = String(row.notes ?? '').match(/ZenFisio paciente_id:\s*(\d+)/);
    if (match) patientsByZenId.set(match[1], row.id);
  }

  const apptsRes = await client.query(`
    SELECT id, patient_id, date::text, start_time::text, status, notes
    FROM appointments
    WHERE organization_id=$1 AND deleted_at IS NULL
      AND date BETWEEN $2::date AND $3::date
  `, [organizationId, dates[0], dates.at(-1)]);
  const apptsByZenId = new Map();
  const apptsByTime = new Map();
  for (const row of apptsRes.rows) {
    const match = String(row.notes ?? '').match(/ZenFisio appointment_id:\s*(\d+)/);
    if (match) apptsByZenId.set(match[1], row);
    const key = `${row.patient_id}|${row.date}|${String(row.start_time).slice(0, 8)}`;
    if (!apptsByTime.has(key)) apptsByTime.set(key, row);
  }

  const byOriginalStatus = {};
  const byNormalizedStatus = {};
  const outcomes = { correct: 0, statusWouldUpdate: 0, appointmentWouldCreate: 0, patientWouldCreate: 0 };
  for (const event of events) {
    const original = String(event.status ?? '').trim() || '(vazio)';
    const desired = normalizeZenFisioAppointmentStatus(event.status);
    increment(byOriginalStatus, original);
    increment(byNormalizedStatus, desired);
    const zenPatientId = String(event.contact_id ?? '').trim();
    const patientId = (zenPatientId && patientsByZenId.get(zenPatientId)) || patientsByName.get(normalizeName(displayName(event)));
    if (!patientId) {
      outcomes.patientWouldCreate++;
      continue;
    }
    const parsed = parseTimestamp(event.start ?? event.date);
    const zenId = String(event.id ?? '').trim();
    const byTime = apptsByTime.get(`${patientId}|${parsed.date}|${parsed.time}`);
    const byTimeHasOtherZenId = byTime && /ZenFisio appointment_id:\s*\d+/i.test(String(byTime.notes ?? ''));
    const existing = (zenId && apptsByZenId.get(zenId)) || (byTimeHasOtherZenId ? null : byTime);
    if (!existing) {
      outcomes.appointmentWouldCreate++;
      continue;
    }
    if (existing.status === desired) outcomes.correct++;
    else outcomes.statusWouldUpdate++;
  }

  const report = {
    sourceFile: SOURCE_FILE,
    uniqueAppointments: events.length,
    administrative,
    byOriginalStatus,
    byNormalizedStatus,
    outcomes,
  };
  const outPath = path.join(path.dirname(SOURCE_FILE), 'calendar_status_coverage_dryrun.json');
  await writeFile(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await client.end();
}
