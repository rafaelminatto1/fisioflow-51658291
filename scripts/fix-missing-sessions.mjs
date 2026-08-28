import pg from 'file:///C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const DRY_RUN = !process.argv.includes('--apply');
const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

function slugToName(slug) { return slug.replace(/-\d+$/, '').replace(/-/g, ' '); }
function htmlToText(html) { return (html||'').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function extractProfessional(text) {
  const m = text.match(/([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})\s*[-–]?\s*\(?CREFITO[^)]*\)?/i);
  if (m) return m[1].trim();
  const m2 = text.match(/([A-ZÀ-Ý][a-zà-ý]+\s+[A-ZÀ-Ý][a-zà-ý]+)\s*[–-]\s*\(?CREFITO[^)]*\)?/i);
  return m2 ? m2[1].trim() : '';
}

// Casos: criar sessão para appointment existente sem evolução
const cases = [
  { slug: 'edimario-santos', dateISO: '2026-08-01', startISO: '09:00:00', zenId: '27303536' },
  { slug: 'joao-paulo-fernandes-da-silva-1', dateISO: '2026-08-13', startISO: '20:00:00', zenId: null },
];

let created = 0, errors = 0;

for (const c of cases) {
  const name = slugToName(c.slug);
  console.log(`\n=== ${c.slug} | ${c.dateISO} ${c.startISO} ===`);
  
  const pat = await client.query(`SELECT id FROM patients WHERE organization_id=$1 AND unaccent(lower(full_name)) = unaccent(lower($2))`, [ORG, name]);
  if (!pat.rows.length) { console.log('  ✗ Paciente não encontrado'); errors++; continue; }
  const pid = pat.rows[0].id;
  
  const appt = await client.query(`SELECT id FROM appointments WHERE organization_id=$1 AND patient_id=$2 AND date::date=$3 AND start_time=$4 AND deleted_at IS NULL`, [ORG, pid, c.dateISO, c.startISO]);
  if (!appt.rows.length) { console.log('  ✗ Appointment não encontrado'); errors++; continue; }
  const apptId = appt.rows[0].id;
  
  const existing = await client.query(`SELECT id FROM sessions WHERE organization_id=$1 AND appointment_id=$2 AND deleted_at IS NULL`, [ORG, apptId]);
  if (existing.rows.length) { console.log('  ⊘ Sessão já existe'); continue; }
  
  // Ler evolução
  let evolutionText = '';
  if (c.zenId) {
    const jsonFile = `C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending/${c.slug}.json`;
    const data = JSON.parse(fs.readFileSync(jsonFile, 'utf-8'));
    const ev = data.evaluations.find(e => e.evolution_id == c.zenId);
    if (ev) evolutionText = ev.evolution_text || htmlToText(ev.evolution_html || '');
  }
  
  if (!evolutionText) { console.log('  ⚠️  Sem texto de evolução (criando sessão vazia)'); evolutionText = '(Evolução não disponível na extração)'; }
  
  const professional = extractProfessional(evolutionText);
  console.log(`  Profissional: ${professional || '(não detectado)'}`);
  
  if (DRY_RUN) { console.log('  [DRY-RUN] Seria criada sessão'); created++; continue; }
  
  await client.query(`
    INSERT INTO sessions (patient_id, appointment_id, organization_id, date, status, observacao, protocol_name, body_part, side, raw_force_data, procedures, exercises, measurements, home_exercises, blocks, version)
    VALUES ($1,$2,$3,$4,'finalized',$5,'','RIGHT','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,1)
  `, [pid, apptId, ORG, `${c.dateISO}T${c.startISO}`, evolutionText]);
  console.log('  ✓ Sessão + evolução criadas');
  created++;
}

console.log(`\n===== RESUMO (${DRY_RUN ? 'DRY-RUN' : 'APPLY'}) =====`);
console.log(`Criadas: ${created} | Erros: ${errors}`);
await client.end();
