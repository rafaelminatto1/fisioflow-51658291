import pg from 'file:///C:/Users/rafal/Documents/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
const { Client } = pg;
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const ORG = '00000000-0000-0000-0000-000000000001';

// 1) Pacientes no MoocaFisio com appointments em agosto/2026
const moocaPatients = await client.query(`
  WITH aug_appointments AS (
    SELECT DISTINCT patient_id FROM appointments
    WHERE organization_id = $1 AND deleted_at IS NULL
      AND date::date >= '2026-08-01' AND date::date <= '2026-08-31'
  ),
  aug_sessions AS (
    SELECT DISTINCT s.patient_id, s.appointment_id
    FROM sessions s
    WHERE s.organization_id = $1 AND s.deleted_at IS NULL
      AND s.date >= '2026-08-01' AND s.date <= '2026-08-31'
      AND s.appointment_id IN (SELECT patient_id FROM aug_appointments)
  )
  SELECT
    p.id,
    p.full_name,
    p.cpf,
    (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.deleted_at IS NULL AND a.date::date >= '2026-08-01' AND a.date::date <= '2026-08-31') AS aug_appointments,
    (SELECT COUNT(*) FROM sessions s WHERE s.patient_id = p.id AND s.deleted_at IS NULL AND s.date >= '2026-08-01' AND s.date <= '2026-08-31') AS aug_sessions,
    (SELECT COUNT(*) FROM sessions s WHERE s.patient_id = p.id AND s.deleted_at IS NULL AND s.observacao IS NOT NULL AND length(s.observacao) > 10) AS sessions_with_evo
  FROM patients p
  WHERE p.organization_id = $1
    AND p.id IN (SELECT patient_id FROM aug_appointments)
  ORDER BY p.full_name
`, [ORG]);

console.log(`=== PACIENTES COM AGENDAMENTOS EM AGOSTO/2026: ${moocaPatients.rowCount} ===`);
const incomplete = [];
for (const row of moocaPatients.rows) {
  const hasEvo = parseInt(row.sessions_with_evo) > 0;
  const status = hasEvo ? '✅' : '⚠️';
  console.log(`${status} ${row.full_name} | appts:${row.aug_appointments} | sessions:${row.aug_sessions} | evol:${row.sessions_with_evo}`);
  if (!hasEvo) incomplete.push(row);
}

console.log(`\n=== ${incomplete.length} pacientes SEM evolução alguma em agosto ===`);
for (const row of incomplete) {
  console.log(`  - ${row.full_name} (id:${row.id}) | appts:${row.aug_appointments} | sessions:${row.aug_sessions}`);
}

await client.end();
