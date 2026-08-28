import pg from 'file:///C:/Users/rafal/Documents/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

// Carregar eventos do ZenFisio
const raw = fs.readFileSync('C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future/calendar_events_raw.json', 'utf-8');
const events = JSON.parse(raw);

// Filtrar apenas eventos de agosto (e que não são "Reunião"/fake)
// e que parecem appointments reais (não holiday, não Aniversário, não Horário bloqueado)
const realEvents = events.filter(e => {
  if (!e.start) return false;
  const d = new Date(e.start);
  if (d < new Date('2026-08-01') || d > new Date('2026-08-31')) return false;
  const name = (e.name || e.title || '').toLowerCase();
  if (name.includes('reuni')) return false;
  const status = (e.status || '').toLowerCase();
  if (status.includes('holiday') || status.includes('aniversário') || status.includes('bloqueado')) return false;
  return true;
});

console.log(`Eventos reais ZenFisio em agosto: ${realEvents.length}`);

// Para cada evento, achar appointment + session no MoocaFisio e checar se tem evolução
const missing = [];
const found = [];
for (const e of realEvents) {
  const d = new Date(e.start);
  const dateISO = d.toISOString().slice(0, 10);
  const timeStr = d.toTimeString().slice(0, 8);
  const contactName = e.name || e.title;
  
  // Buscar appointment no MoocaFisio por data+hora (não temos o contact_id linkado)
  // Vamos buscar por nome fuzzy
  const appt = await client.query(`
    SELECT a.id, a.date, a.start_time, p.full_name,
      (SELECT s.id FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS session_id,
      (SELECT s.observacao FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS obs
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    WHERE a.organization_id=$1 AND a.deleted_at IS NULL
      AND a.date::date=$2::date AND a.start_time=$3
      AND unaccent(lower(p.full_name)) LIKE unaccent(lower($4))
    LIMIT 5
  `, [ORG, dateISO, timeStr, `%${contactName.replace(/\s+/g,' ')}%`]);
  
  if (!appt.rows.length) {
    // não achou appointment — pode ser que não foi importado ou nome diferente
    missing.push({ name: contactName, date: dateISO, time: timeStr, zenStatus: e.status, zenId: e.id, mooca: 'NO_APPOINTMENT' });
    continue;
  }
  
  for (const row of appt.rows) {
    const obs = row.obs || '';
    const hasEvo = obs.length > 50 && /CREFITO|Amanda|Gabriele|Let|Isabella|Evolu|ADM|Flex|Ext/i.test(obs);
    if (hasEvo) {
      found.push({ name: row.full_name, date: dateISO, time: timeStr });
    } else {
      missing.push({ name: row.full_name, date: dateISO, time: timeStr, zenStatus: e.status, zenId: e.id, mooca: row.session_id ? 'SESSION_NO_EVO' : 'NO_SESSION' });
    }
  }
}

console.log(`\n✅ Sessões com evolução: ${found.length}`);
console.log(`⚠️  Sessões sem evolução / faltando: ${missing.length}`);

// Agrupar faltando por paciente
const byPatient = {};
for (const m of missing) {
  const key = m.name;
  if (!byPatient[key]) byPatient[key] = { name: m.name, count: 0, details: [] };
  byPatient[key].count++;
  byPatient[key].details.push(`${m.date} ${m.time} (${m.mooca})`);
}

console.log(`\n=== PACIENTES COM EVOLUÇÕES FALTANDO (${Object.keys(byPatient).length}) ===`);
for (const [name, info] of Object.entries(byPatient).sort((a,b) => b[1].count - a[1].count)) {
  console.log(`${name} - ${info.count} evoluções faltando`);
}

await client.end();
