#!/usr/bin/env node
/**
 * Importa evoluções clínicas do ZenFisio → MoocaFisio (Neon).
 *
 * PRÉ: rodar extract-zenfisio-evolutions.cjs primeiro para gerar o JSON.
 *
 * USO:
 *   node scripts/import-zenfisio-evolutions.mjs --json=<arquivo.json> [--apply]
 *
 * Por padrão roda em DRY-RUN (não escreve). Use --apply para gravar.
 *
 * Lógica:
 *   - Acha paciente no MoocaFisio por nome (ILIKE, case/accent-insensitive via unaccent se disponível)
 *   - Acha appointment por (paciente, data, hora)
 *   - Se session existe e já tem CREFITO/nome de profissional → pula
 *   - Se session existe sem evolução → atualiza observacao
 *   - Se não existe session → cria vinculada ao appointment
 */
import pg from 'file:///C:/Users/rafal/Documents/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
const { Client } = pg;

const ORG = '00000000-0000-0000-0000-000000000001';
const args = process.argv.slice(2);
const JSON_PATH = args.find(a => a.startsWith('--json='))?.split('=')[1];
const DRY_RUN = !args.includes('--apply');

if (!JSON_PATH) { console.error('Uso: node import-zenfisio-evolutions.mjs --json=<arquivo.json> [--apply]'); process.exit(1); }

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const raw = fs.readFileSync(JSON_PATH, 'utf-8');
const data = JSON.parse(raw);
const slug = data.slug;
console.log(`Paciente (slug): ${slug} | Evoluções: ${data.total} | Modo: ${DRY_RUN ? 'DRY-RUN' : 'APPLY'}\n`);

// Paciente — busca priorizando nome completo do slug (case/accent-insensitive via unaccent)
const slugParts = slug.split('-');
const slugName = slug.replace(/-/g, ' ');           // "flavia bastos dos santos"
const slugName2 = slugParts.slice(0, 2).join(' ');  // "flavia bastos"
const pat = await client.query(`
  SELECT id, full_name,
    CASE
      WHEN unaccent(lower(full_name)) = unaccent(lower($2)) THEN 0
      WHEN unaccent(lower(full_name)) LIKE unaccent(lower($3)) THEN 1
      WHEN unaccent(lower(full_name)) LIKE unaccent(lower($4)) THEN 2
      ELSE 3
    END AS prio
  FROM patients
  WHERE organization_id=$1
    AND (unaccent(lower(full_name)) = unaccent(lower($2))
         OR unaccent(lower(full_name)) LIKE unaccent(lower($3))
         OR unaccent(lower(full_name)) LIKE unaccent(lower($4)))
  ORDER BY prio ASC, length(full_name) ASC
  LIMIT 5
`, [ORG, slugName, `%${slugName}%`, `%${slugName2}%`]);
if (!pat.rows.length) { console.error('Paciente não encontrado no MoocaFisio para slug:', slug); process.exit(1); }
const patientId = pat.rows[0].id;
console.log(`MoocaFisio paciente: ${pat.rows[0].full_name} (${patientId})\n`);

let created = 0, updated = 0, skipped = 0, errors = 0;

function extractProfessional(text) {
  let m = text.match(/([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})\s*[-–]?\s*\(?CREFITO[^)]*\)?/i);
  if (m) return (m[1] + ' ' + (text.match(/CREFITO[^)]*\)?/i)?.[0] || '')).replace(/\s+/g, ' ').trim();
  m = text.match(/\(?CREFITO[^)]*\)?\s*[-\s]*([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})/i);
  if (m) return ((text.match(/CREFITO[^)]*\)?/i)?.[0] || '') + ' ' + m[1]).replace(/\s+/g, ' ').trim();
  m = text.match(/CREFITO[^)]*\)?/i);
  if (m) return m[0].replace(/\s+/g, ' ').trim();
  return null;
}

for (const ev of data.evaluations) {
  // Suporta tanto formato novo (date/start diretos) quanto antigo (fields[])
  let zenApptId, dateStr, startStr, evolutionText, professional;
  if (ev.fields) {
    const get = (n) => { const f = ev.fields.find(x => x.name === n); return f ? f.value : null; };
    zenApptId = get('appointment_id');
    dateStr = get('date');
    startStr = get('start');
    evolutionText = htmlToText(get('evolution') || '');
    professional = extractProfessional(evolutionText);
  } else {
    zenApptId = ev.appointment_id_zen;
    dateStr = ev.date;
    startStr = ev.start;
    evolutionText = ev.evolution_text || htmlToText(ev.evolution_html || '');
    professional = ev.professional || '';
  }

  if (!dateStr || !startStr) { console.log(`Evol ${ev.evolution_id}: sem data/hora — pulando`); errors++; continue; }
  const [dd, mm, yyyy] = dateStr.split('/');
  const dateISO = `${yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
  const startISO = (startStr || '00:00:00').slice(0, 8);

  console.log(`--- Evol ${ev.evolution_id} | ZenAppt ${zenApptId} | ${dateISO} ${startISO} | ${professional || '(sem prof)'} ---`);

  const appt = await client.query(`
    SELECT id, date, start_time FROM appointments
    WHERE organization_id=$1 AND patient_id=$2 AND date::date=$3 AND start_time=$4 AND deleted_at IS NULL
  `, [ORG, patientId, dateISO, startISO]);

  if (!appt.rows.length) { console.log('  ✗ SEM appointment no MoocaFisio'); errors++; continue; }
  const apptId = appt.rows[0].id;

  const existing = await client.query(`
    SELECT id, observacao FROM sessions WHERE organization_id=$1 AND appointment_id=$2 AND deleted_at IS NULL
  `, [ORG, apptId]);

  if (existing.rows.length) {
    const s = existing.rows[0];
    const hasEvo = s.observacao && /CREFITO|Amanda|Gabriele|Let|Isabella|Evolu/i.test(s.observacao);
    if (hasEvo) { console.log(`  ⊘ Session ${s.id} já tem evolução — pulando`); skipped++; }
    else {
      console.log(`  ↻ Session ${s.id} atualizando observacao`);
      if (!DRY_RUN) await client.query(`UPDATE sessions SET observacao=$1, updated_at=now() WHERE id=$2`, [evolutionText, s.id]);
      updated++;
    }
  } else {
    console.log(`  + Criando session → appt ${apptId}`);
    if (!DRY_RUN) await client.query(`
      INSERT INTO sessions (patient_id, appointment_id, organization_id, date, status, observacao, protocol_name, body_part, side, raw_force_data, procedures, exercises, measurements, home_exercises, blocks, version)
      VALUES ($1,$2,$3,$4,'finalized',$5,'','','RIGHT','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,1)
    `, [patientId, apptId, ORG, `${dateISO}T${startISO}`, evolutionText]);
    created++;
  }
}

console.log(`\n===== RESUMO (${DRY_RUN ? 'DRY-RUN' : 'APPLY'}) =====`);
console.log(`Criadas: ${created} | Atualizadas: ${updated} | Puladas: ${skipped} | Erros: ${errors}`);
await client.end();
