import { fileURLToPath } from 'node:url';

function normalizeStatus(value) {
  const text = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (text.includes('avalia')) return 'avaliacao';
  if (text.includes('cancel')) return 'cancelado';
  if (text.includes('faltou') && text.includes('sem aviso')) return 'faltou_sem_aviso';
  if (text.includes('faltou') && (text.includes('aviso previo') || text.includes('com aviso'))) return 'faltou_com_aviso';
  if (text.includes('faltou')) return 'faltou';
  if (text.includes('nao atendido') && text.includes('sem cobranca')) return 'nao_atendido_sem_cobranca';
  if (text.includes('nao atendido')) return 'nao_atendido';
  if (text.includes('remarcar')) return 'remarcar';
  if (text.includes('confirm')) return 'presenca_confirmada';
  if (text.includes('atendido')) return 'atendido';
  return 'agendado';
}

export async function promoteStagingToAppointments(client, options) {
  const { organizationId, therapistId, events = [] } = options ?? {};
  if (!organizationId || !therapistId) throw new Error('organizationId e therapistId são obrigatórios');
  if (!Array.isArray(events)) throw new TypeError('events deve ser um array');

  let created = 0;
  let updated = 0;
  let failures = 0;
  for (const event of events) {
    if (!event.sourceEventId) continue;
    try {
      const status = normalizeStatus(event.sourceStatus);
      const existing = await client.query(
        `SELECT id FROM appointments
         WHERE organization_id = $1 AND source_fingerprint = $2`,
        [organizationId, event.sourceEventId],
      );
      if (existing.rows[0]) {
        await client.query(
          `UPDATE appointments SET status = $1, date = $2::date, start = $3::time, therapist_id = $4, updated_at = NOW()
           WHERE id = $5`,
          [status, event.eventDate, event.startTime, therapistId, existing.rows[0].id],
        );
        updated += 1;
      } else {
        await client.query(
          `INSERT INTO appointments
            (organization_id, therapist_id, source_fingerprint, date, start, status, patient_id, created_at, updated_at)
           VALUES ($1, $2, $3, $4::date, $5::time, $6, NULL, NOW(), NOW())`,
          [organizationId, therapistId, event.sourceEventId, event.eventDate, event.startTime, status],
        );
        created += 1;
      }
    } catch {
      failures += 1;
    }
  }
  return { processed: events.length, created, updated, failures };
}

export { normalizeStatus };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { Client } = await import('pg');
  const events = JSON.parse(await import('node:fs').then((fs) => fs.readFileSync(process.argv[2], 'utf8')));
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await promoteStagingToAppointments(client, {
      organizationId: process.env.ORG_ID,
      therapistId: process.env.THERAPIST_ID,
      events,
    });
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await client.end();
  }
}
