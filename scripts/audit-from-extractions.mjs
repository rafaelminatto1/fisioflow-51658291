import pg from 'file:///C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
import path from 'path';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const pendingDir = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending';
const files = fs.readdirSync(pendingDir).filter(f => f.endsWith('.json'));

let totalEvol = 0;
let imported = 0;
const missing = [];

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(pendingDir, file), 'utf-8'));
  const slug = file.replace('.json', '');
  const patientName = slug.split('-').slice(0, 2).join(' ');
  
  for (const ev of data.evaluations || []) {
    totalEvol++;
    // data da evolução
    let dateStr = ev.date || ev.fields?.find(f => f.name === 'date')?.value;
    let startStr = ev.start || ev.fields?.find(f => f.name === 'start')?.value;
    
    // Se veio null, tentar do texto
    const evoText = ev.evolution_text || '';
    if ((!dateStr || !startStr) && evoText) {
      const dm = evoText.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (dm) {
        let year = parseInt(dm[3]); if (year < 2026) year = 2026;
        dateStr = dateStr || `${year}-${dm[2]}-${dm[1]}`;
        startStr = startStr || '08:00:00';
      }
    }
    if (!dateStr) { missing.push({ slug, reason: 'sem data' }); continue; }
    
    // Normalizar data
    let dateISO;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts[0].length <= 2) { dateISO = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`; }
      else dateISO = dateStr;
    } else dateISO = dateStr;
    const startISO = (startStr || '00:00:00').slice(0,8);
    
    // Buscar paciente
    const pat = await client.query(`SELECT id FROM patients WHERE organization_id=$1 AND unaccent(lower(full_name)) LIKE unaccent(lower($2))`, [ORG, `%${patientName}%`]);
    if (!pat.rows.length) { missing.push({ slug, reason: 'paciente nao encontrado' }); continue; }
    const pid = pat.rows[0].id;
    
    // Buscar appointment
    const appt = await client.query(`
      SELECT a.id, (SELECT s.id FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS sess_id,
        (SELECT s.observacao FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL LIMIT 1) AS obs
      FROM appointments a
      WHERE a.organization_id=$1 AND a.patient_id=$2 AND a.date::date=$3 AND a.start_time=$4 AND a.deleted_at IS NULL
    `, [ORG, pid, dateISO, startISO]);
    
    if (appt.rows.length) {
      const a = appt.rows[0];
      const hasEvo = a.obs && /CREFITO|Amanda|Gabriele|Let|Isabella|ADM|Flex|Ext|Evolu/i.test(a.obs);
      if (hasEvo) imported++;
      else missing.push({ slug, date: dateISO, reason: 'appointment existe mas sem evo' });
    } else {
      missing.push({ slug, date: dateISO, reason: 'appointment nao encontrado' });
    }
  }
}

console.log(`\n=== AUDITORIA BASEADA NAS EXTRAÇÕES REAIS ===`);
console.log(`Total evoluções extraídas do ZenFisio: ${totalEvol}`);
console.log(`✅ Importadas (com evolução no MoocaFisio): ${imported}`);
console.log(`⚠️  Faltando: ${missing.length}\n`);
for (const m of missing) console.log(`  ${m.slug} | ${m.date||''} | ${m.reason}`);

await client.end();
