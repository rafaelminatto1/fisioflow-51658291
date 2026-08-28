import pg from 'file:///C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const raw = fs.readFileSync('C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future/calendar_events_raw.json', 'utf-8');
const events = JSON.parse(raw);

// Status que DEVEM ter evolução clínica
const STATUS_COM_EVOLUCAO = ['atendido', 'avaliacao', 'avaliação', 'finalizado', 'concluido', 'concluído'];

const realEvents = events.filter(e => {
  if (!e.start) return false;
  const d = new Date(e.start);
  if (d < new Date('2026-08-01') || d > new Date('2026-08-31')) return false;
  const name = (e.name || e.title || '').toLowerCase();
  if (name.includes('reuni')) return false;
  const status = (e.status || '').toLowerCase();
  if (status.includes('holiday') || status.includes('aniversário') || status.includes('bloqueado')) return false;
  // SÓ contar se o ZenFisio indica que foi atendido (tem evolução)
  if (!STATUS_COM_EVOLUCAO.some(s => status.includes(s))) return false;
  return true;
});

console.log(`Eventos ZenFisio em agosto: ${realEvents.length}`);

const missing = [];
const found = [];
for (const e of realEvents) {
  const d = new Date(e.start);
  const dateISO = d.toISOString().slice(0, 10);
  const timeStr = d.toTimeString().slice(0, 8);
  const contactName = e.name || e.title;
  const zenStatus = (e.status || '').toLowerCase();

  // Só checar se o ZenFisio tem evolução (status atendido/avaliacao)
  // Buscamos no MoocaFisio a sessão
  const appt = await client.query(`
    SELECT a.id,
      (SELECT s.id FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS session_id,
      (SELECT s.observacao FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS obs
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    WHERE a.organization_id=$1 AND a.deleted_at IS NULL
      AND a.date::date=$2::date AND a.start_time=$3
      AND unaccent(lower(p.full_name)) LIKE unaccent(lower($4))
    LIMIT 5
  `, [ORG, dateISO, timeStr, `%${contactName.replace(/\s+/g,' ')}%`]);

  if (!appt.rows.length) continue; // appointment não importado — fora do escopo (já tratado na migração de agendamentos)

  for (const row of appt.rows) {
    const obs = row.obs || '';
    const hasEvo = obs.length > 50 && /CREFITO|Amanda|Gabriele|Let|Isabella|Evolu|ADM|Flex|Ext/i.test(obs);
    if (hasEvo) found.push(1);
    else missing.push({ name: contactName, date: dateISO, time: timeStr, zenStatus, mooca: row.session_id ? 'SESSION_NO_EVO' : 'NO_SESSION' });
  }
}

console.log(`✅ Sessões com evolução: ${found.length}`);
console.log(`⚠️  Sessões sem evolução: ${missing.length}`);

// Agrupar por paciente
const byPatient = {};
for (const m of missing) {
  if (!byPatient[m.name]) byPatient[m.name] = { name: m.name, count: 0 };
  byPatient[m.name].count++;
}
console.log(`\n=== PACIENTES COM EVOLUÇÕES FALTANDO (${Object.keys(byPatient).length}) ===`);
const sorted = Object.entries(byPatient).sort((a,b) => b[1].count - a[1].count);
for (const [name, info] of sorted) console.log(`${name} - ${info.count}`);
if (sorted.length === 0) console.log('NENHUMA! ✅');

await client.end();
