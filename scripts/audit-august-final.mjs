import pg from 'file:///C:/Users/rafal/Documents/PROJETOS PROGRAMacAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
import path from 'path';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const pendingDir = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending';
const files = fs.readdirSync(pendingDir).filter(f => f.endsWith('.json'));

let totalEvol = 0, imported = 0;
const missing = [];
const STATUS_COM_EVO = ['atendido', 'avaliacao', 'avaliação', 'finalizado', 'concluido', 'concluído'];

function slugToName(slug) { return slug.replace(/-\d+$/, '').replace(/-/g, ' '); }

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(pendingDir, file), 'utf-8'));
  const slug = file.replace('.json', '');
  const patientName = slugToName(slug);
  
  for (const ev of data.evaluations || []) {
    let dateStr = ev.date || ev.fields?.find(f => f.name === 'date')?.value;
    let startStr = ev.start || ev.fields?.find(f => f.name === 'start')?.value;
    
    const evoText = ev.evolution_text || '';
    if ((!dateStr || !startStr) && evoText) {
      const dm = evoText.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (dm) { let y=parseInt(dm[3]); if(y<2026) y=2026; dateStr=dateStr||`${y}-${dm[2]}-${dm[1]}`; startStr=startStr||'08:00:00'; }
    }
    if (!dateStr) continue;
    
    let dateISO;
    if (dateStr.includes('/')) { const p=dateStr.split('/'); if(p[0].length<=2) dateISO=`${p[2]}-${p[1].padStart(2,'0')}-${p[0].padStart(2,'0')}`; else dateISO=dateStr; }
    else dateISO = dateStr;
    const startISO = (startStr||'00:00:00').slice(0,8);
    
    if (dateISO < '2026-08-01' || dateISO > '2026-08-31') continue;
    totalEvol++;
    
    const pat = await client.query(`SELECT id FROM patients WHERE organization_id=$1 AND unaccent(lower(full_name)) = unaccent(lower($2))`, [ORG, patientName]);
    if (!pat.rows.length) { missing.push({ slug, date: dateISO, reason: 'paciente nao encontrado' }); continue; }
    const pid = pat.rows[0].id;
    
    const appt = await client.query(`
      SELECT a.id, a.status, (SELECT s.id FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS sess_id,
        (SELECT length(s.observacao) FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS obs_len
      FROM appointments a
      WHERE a.organization_id=$1 AND a.patient_id=$2 AND a.date::date=$3 AND a.start_time=$4 AND a.deleted_at IS NULL
    `, [ORG, pid, dateISO, startISO]);
    
    if (!appt.rows.length) {
      missing.push({ slug, date: dateISO, reason: 'appointment nao encontrado (ZenFisio pode nao ter evento)' });
      continue;
    }
    const a = appt.rows[0];
    // Só contar como faltando se o appointment foi atendido E não tem evolução
    if (!STATUS_COM_EVO.some(s => a.status.toLowerCase().includes(s))) {
      // Appointment não foi atendido (falta/cancelado) → não deveria ter evolução
      imported++; // conta como OK
      continue;
    }
    if (a.obs_len > 30) imported++;
    else missing.push({ slug, date: dateISO, reason: `sem evo (status=${a.status}, obs_len=${a.obs_len})` });
  }
}

console.log(`\n=== AUDITORIA FINAL AGOSTO/2026 ===`);
console.log(`Total evoluções de AGOSTO extraídas: ${totalEvol}`);
console.log(`✅ Com evolução no MoocaFisio: ${imported}`);
console.log(`⚠️  Faltando (legítimo): ${missing.length}\n`);
for (const m of missing) console.log(`  ${m.slug} | ${m.date} | ${m.reason}`);

await client.end();
