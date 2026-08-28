import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { toZenFisioBlockedSlot } from './zenfisio-scraper/lib/calendar-status.mjs';

const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
const SOURCE_FILE = path.resolve(process.env.SOURCE_FILE ?? 'scripts/zenfisio-scraper/data/calendar_events_raw.json');
const APPLY = process.argv.includes('--apply') || process.env.APPLY_IMPORT === '1';
if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');

function slotKey(slot) {
  return [slot.date, slot.startTime, slot.endTime, slot.isAllDay, slot.reason].join('|');
}

const client = new Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  const profile = await client.query(`
    SELECT id, organization_id
    FROM profiles
    WHERE lower(email) = lower($1)
    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
    LIMIT 1
  `, [IMPORT_USER_EMAIL]);
  if (!profile.rows.length) throw new Error('Perfil de importação não encontrado');
  const therapistId = profile.rows[0].id;
  const organizationId = profile.rows[0].organization_id;

  const raw = JSON.parse(await readFile(SOURCE_FILE, 'utf8'));
  const unique = new Map();
  for (const event of raw) {
    const slot = toZenFisioBlockedSlot(event);
    if (slot) unique.set(slotKey(slot), slot);
  }
  const slots = [...unique.values()].sort((a, b) => slotKey(a).localeCompare(slotKey(b)));
  const minDate = slots[0]?.date;
  const maxDate = slots.at(-1)?.date;
  const existing = minDate
    ? await client.query(`
        SELECT id, date::text, start_time::text, end_time::text, reason, is_all_day
        FROM blocked_slots
        WHERE organization_id = $1
          AND deleted_at IS NULL
          AND date BETWEEN $2::date AND $3::date
      `, [organizationId, minDate, maxDate])
    : { rows: [] };
  const existingKeys = new Set(
    existing.rows.map((row) => slotKey({
      date: row.date,
      startTime: String(row.start_time).slice(0, 8),
      endTime: String(row.end_time).slice(0, 8),
      isAllDay: row.is_all_day,
      reason: row.reason ?? '',
    })),
  );

  const state = {
    apply: APPLY,
    sourceFile: SOURCE_FILE,
    rawEvents: raw.length,
    blockedSlotsFound: slots.length,
    blockedSlotsExisting: 0,
    blockedSlotsWouldCreate: 0,
    blockedSlotsCreated: 0,
    failures: [],
  };

  await client.query('BEGIN');
  try {
    for (const slot of slots) {
      if (existingKeys.has(slotKey(slot))) {
        state.blockedSlotsExisting++;
        continue;
      }
      state.blockedSlotsWouldCreate++;
      if (!APPLY) continue;
      try {
        await client.query(`
          INSERT INTO blocked_slots (
            therapist_id, organization_id, date, start_time, end_time,
            reason, is_all_day, created_at
          )
          VALUES ($1, $2, $3::date, $4::time, $5::time, $6, $7, NOW())
        `, [slot.isAllDay ? null : therapistId, organizationId, slot.date, slot.startTime, slot.endTime, slot.reason, slot.isAllDay]);
        state.blockedSlotsCreated++;
        existingKeys.add(slotKey(slot));
      } catch (error) {
        state.failures.push({ date: slot.date, reason: slot.reason, error: error instanceof Error ? error.message : String(error) });
      }
    }
    if (APPLY && state.failures.length === 0) await client.query('COMMIT');
    else await client.query('ROLLBACK');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }

  const reportPath = path.join(path.dirname(SOURCE_FILE), APPLY ? 'blocked_slots_import_apply.json' : 'blocked_slots_import_dryrun.json');
  await writeFile(reportPath, JSON.stringify(state, null, 2));
  console.log(JSON.stringify(state, null, 2));
  if (state.failures.length) process.exitCode = 1;
} finally {
  await client.end();
}
