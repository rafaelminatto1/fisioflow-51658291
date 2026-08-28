import { Client } from 'pg';
import pg from 'file:///C:/Users/rafal/Documents/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
const { Client: PgClient } = pg;

const APPLY = process.argv.includes('--apply');
const client = new PgClient({ connectionString: process.env.DATABASE_URL });
const org = '00000000-0000-0000-0000-000000000001';

await client.connect();
try {
  // Busca agendamentos futuros cujo paciente se chama "Reuni*" (paciente fake do ZenFisio)
  const found = await client.query(`
    SELECT a.id, p.full_name, a.date::text AS date, a.start_time::text AS start_time,
           a.end_time::text AS end_time, a.therapist_id, a.organization_id
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    WHERE a.organization_id = $1 AND a.deleted_at IS NULL
      AND p.full_name ILIKE '%Reuni%'
      AND a.date >= CURRENT_DATE
    ORDER BY a.date, a.start_time
  `, [org]);

  if (!found.rows.length) {
    console.log(JSON.stringify({ apply: APPLY, found: 0, converted: 0, hidden: 0 }, null, 2));
    process.exit(0);
  }

  // Proteção: nenhuma sessão vinculada
  const ids = found.rows.map((r) => r.id);
  const linked = await client.query(`
    SELECT COUNT(*)::int AS n FROM sessions
    WHERE appointment_id = ANY($1::uuid[]) AND deleted_at IS NULL
  `, [ids]);
  if (linked.rows[0].n > 0) throw new Error(`Proteção: ${linked.rows[0].n} reuniões com sessão vinculada — abortando`);

  let converted = 0;
  let hidden = 0;
  if (APPLY) {
    await client.query('BEGIN');
    try {
      for (const row of found.rows) {
        const reason = `ZenFisio: ${row.full_name} | Status original: Horário bloqueado | appointment_id: ${row.id}`;
        await client.query(`
          INSERT INTO blocked_slots (therapist_id, organization_id, date, start_time, end_time, reason, is_all_day, created_at)
          SELECT therapist_id, organization_id, date, start_time, end_time, $2, false, NOW()
          FROM appointments WHERE id = $1
        `, [row.id, reason]);
        converted++;
      }
      const hide = await client.query(`
        UPDATE appointments SET deleted_at = NOW(), updated_at = NOW()
        WHERE id = ANY($1::uuid[])
      `, [ids]);
      hidden = hide.rowCount;
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  }

  console.log(JSON.stringify({
    apply: APPLY,
    found: found.rows.length,
    converted,
    hidden,
    detalhe: found.rows,
  }, null, 2));
} finally {
  await client.end();
}
