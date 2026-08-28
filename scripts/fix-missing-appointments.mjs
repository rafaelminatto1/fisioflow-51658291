#!/usr/bin/env node
/**
 * Cria appointments + sessões + evoluções para casos onde o agendamento
 * não foi importado na migração inicial mas o ZenFisio tem a evolução.
 * USO: node scripts/fix-missing-appointments.mjs [--apply]
 */
import pg from 'file:///C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const DRY_RUN = !process.argv.includes('--apply');

function slugToName(slug) { return slug.replace(/-\d+$/, '').replace(/-/g, ' '); }
function htmlToText(html) { return (html||'').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function extractProfessional(text) {
  const m = text.match(/([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})\s*[-–]?\s*\(?CREFITO[^)]*\)?/i);
  if (m) return m[1].trim();
  const m2 = text.match(/([A-ZÀ-Ý][a-zà-ý]+\s+[A-ZÀ-Ý][a-zà-ý]+)\s*[–-]\s*\(?CREFITO[^)]*\)?/i);
  return m2 ? m2[1].trim() : '';
}

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

// Casos a criar: { slug, dateISO, startISO, zenEvolutionId }
const cases = [
  { slug: 'edimario-santos', dateISO: '2026-08-01', startISO: '09:00:00', zenId: '27303536' },
  { slug: 'rayane-miranda-dias', dateISO: '2026-08-03', startISO: '09:00:00', zenId: '27323491' },
];

let created = 0, errors = 0;

for (const c of cases) {
  const name = slugToName(c.slug);
  console.log(`\n=== ${c.slug} (${name}) | ${c.dateISO} ${c.startISO} ===`);
  
  // Paciente
  const pat = await client.query(`SELECT id, full_name FROM patients WHERE organization_id=$1 AND unaccent(lower(full_name)) = unaccent(lower($2))`, [ORG, name]);
  if (!pat.rows.length) { console.log('  ✗ Paciente não encontrado'); errors++; continue; }
  const pid = pat.rows[0].id;
  
  // Ver se appointment já existe
  const existing = await client.query(`SELECT id FROM appointments WHERE organization_id=$1 AND patient_id=$2 AND date::date=$3 AND start_time=$4 AND deleted_at IS NULL`, [ORG, pid, c.dateISO, c.startISO]);
  if (existing.rows.length) { console.log('  ⊘ Appointment já existe'); continue; }
  
  // Ler evolução do JSON
  const jsonFile = `C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending/${c.slug}.json`;
  const data = JSON.parse(fs.readFileSync(jsonFile, 'utf-8'));
  const ev = data.evaluations.find(e => e.evolution_id == c.zenId);
  if (!ev) { console.log('  ✗ Evolução não encontrada no JSON'); errors++; continue; }
  
  const evolutionText = ev.evolution_text || htmlToText(ev.evolution_html || '');
  const professional = extractProfessional(evolutionText);
  console.log(`  Profissional: ${professional || '(não detectado)'}`);
  console.log(`  Texto (100): ${evolutionText.slice(0,100).replace(/\n/g,' ')}`);
  
  if (DRY_RUN) { console.log('  [DRY-RUN] Seria criado appointment + sessão'); created++; continue; }
  
  // Criar appointment
  const apptRes = await client.query(`
    INSERT INTO appointments (patient_id, organization_id, therapist_id, date, start_time, end_time, status, created_at, updated_at)
    VALUES ($1,$2,$3,$4::date,$5::time,'18:00:00','atendido',NOW(),NOW())
    RETURNING id
  `, [pid, ORG, '95314f6c-da97-4409-a61f-c67234dec2b3', c.dateISO, c.startISO]);
  const apptId = apptRes.rows[0].id;
  console.log(`  ✓ Appointment criado: ${apptId}`);
  
  // Criar sessão com evolução
  await client.query(`
    INSERT INTO sessions (patient_id, appointment_id, organization_id, date, status, observacao, protocol_name, body_part, side, raw_force_data, procedures, exercises, measurements, home_exercises, blocks, version)
    VALUES ($1,$2,$3,$4,'finalized',$5,'','RIGHT','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,1)
  `, [pid, apptId, ORG, `${c.dateISO}T${c.startISO}`, evolutionText]);
  console.log('  ✓ Sessão + evolução criadas');
  created++;
}

console.log(`\n===== RESUMO (${DRY_RUN ? 'DRY-RUN' : 'APPLY'}) =====`);
console.log(`Criados: ${created} | Erros: ${errors}`);

await client.end();
