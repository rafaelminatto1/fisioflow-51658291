#!/usr/bin/env node
/**
 * Importa TODAS as evoluções da pasta pending/ para o MoocaFisio (Neon).
 *
 * USO:
 *   node scripts/import-zenfisio-batch.mjs [--apply]
 *   (por padrão DRY-RUN)
 */
import pg from 'file:///C:/Users/rafal/Documents/PROJETOS%20PROGRAMACAO/FISIOFLOW/fisioflow-51658291/node_modules/pg/lib/index.js';
import fs from 'fs';
import path from 'path';

const { Client } = pg;
const ORG = '00000000-0000-0000-0000-000000000001';
const PENDING_DIR = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending';
const DRY_RUN = !process.argv.includes('--apply');

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

function extractProfessional(text) {
  let m = text.match(/([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})\s*[-–]?\s*\(?CREFITO[^)]*\)?/i);
  if (m) return (m[1] + ' ' + (text.match(/CREFITO[^)]*\)?/i)?.[0] || '')).replace(/\s+/g, ' ').trim();
  m = text.match(/\(?CREFITO[^)]*\)?\s*[-\s]*([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})/i);
  if (m) return ((text.match(/CREFITO[^)]*\)?/i)?.[0] || '') + ' ' + m[1]).replace(/\s+/g, ' ').trim();
  m = text.match(/CREFITO[^)]*\)?/i);
  if (m) return m[0].replace(/\s+/g, ' ').trim();
  return null;
}

console.log(`Modo: ${DRY_RUN ? 'DRY-RUN' : 'APPLY'}`);
console.log(`Pasta: ${PENDING_DIR}\n`);

const files = fs.readdirSync(PENDING_DIR).filter(f => f.endsWith('.json'));
console.log(`Arquivos: ${files.length}\n`);

let totalCreated = 0, totalUpdated = 0, totalSkipped = 0, totalErrors = 0, totalProcessed = 0;

for (const file of files) {
  const fullPath = path.join(PENDING_DIR, file);
  let data;
  try { data = JSON.parse(fs.readFileSync(fullPath, 'utf-8')); }
  catch (e) { console.error(`  ✗ ${file}: JSON inválido`); totalErrors++; continue; }

  const slug = data.slug;
  const slugParts = slug.split('-');
  const slugName = slug.replace(/-/g, ' ');
  const slugName2 = slugParts.slice(0, 2).join(' ');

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
    LIMIT 1
  `, [ORG, slugName, `%${slugName}%`, `%${slugName2}%`]);

  if (!pat.rows.length) {
    console.error(`  ✗ ${file}: paciente não encontrado no MoocaFisio (slug: ${slug})`);
    totalErrors++;
    continue;
  }
  const patientId = pat.rows[0].id;
  const patientName = pat.rows[0].full_name;

  let created = 0, updated = 0, skipped = 0, errors = 0;
  for (const ev of data.evaluations) {
    let zenApptId, dateStr, startStr, evolutionText, professional;
    if (ev.fields) {
      const get = (n) => { const f = ev.fields.find(x => x.name === n); return f ? f.value : null; };
      zenApptId = get('appointment_id');
      dateStr = get('date');
      startStr = get('start');
      evolutionText = htmlToText(get('evolution') || '');
      professional = extractProfessional(evolutionText);
    } else {
      zenApptId = ev.contact_id || ev.appointment_id_zen;
      dateStr = ev.date;
      startStr = ev.start;
      evolutionText = ev.evolution_text || htmlToText(ev.evolution_html || '');
      professional = ev.professional || '';
    }

    // Se date/start vieram null, tentar extrair do texto da evolução
    if ((!dateStr || !startStr) && evolutionText) {
      const dm = evolutionText.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (dm) {
        let year = parseInt(dm[3]);
        // Corrigir ano se estiver muito no passado (migração é de 2026)
        if (year < 2026) year = 2026;
        dateStr = dateStr || `${year}-${dm[2]}-${dm[1]}`;
        startStr = startStr || '08:00:00';
        console.log(`   ↳ data extraída do texto: ${dateStr} ${startStr}`);
      }
    }

    if (!dateStr || !startStr) { errors++; continue; }
    // Normalizar data: ZenFisio vem como DD/MM/YYYY ou YYYY-MM-DD
    let dateISO;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts[0].length <= 2) {
        // DD/MM/YYYY
        const [dd, mm, yyyy] = parts;
        dateISO = `${yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
      } else {
        dateISO = dateStr;
      }
    } else {
      dateISO = dateStr;
    }
    const startISO = (startStr || '00:00:00').slice(0, 8);

    const appt = await client.query(`
      SELECT id FROM appointments
      WHERE organization_id=$1 AND patient_id=$2 AND date::date=$3 AND start_time=$4 AND deleted_at IS NULL
    `, [ORG, patientId, dateISO, startISO]);
    
    let apptId;
    if (appt.rows.length) {
      apptId = appt.rows[0].id;
    } else {
      // Não achou por data+hora: tentar appointment "atendido" do paciente em agosto sem sessão com evolução
      const fallback = await client.query(`
        SELECT a.id FROM appointments a
        WHERE a.organization_id=$1 AND a.patient_id=$2 AND a.deleted_at IS NULL
          AND a.date::date >= '2026-08-01' AND a.date::date <= '2026-08-31'
          AND a.status='atendido'
          AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.appointment_id=a.id AND s.deleted_at IS NULL AND length(s.observacao) > 50)
        ORDER BY a.date, a.start_time
        LIMIT 1
      `, [ORG, patientId]);
      if (fallback.rows.length) {
        apptId = fallback.rows[0].id;
        console.log(`   ↳ appointment sem sessão encontrado: ${apptId}`);
      }
    }
    if (!apptId) { errors++; continue; }

    const existing = await client.query(`
      SELECT id, observacao FROM sessions WHERE organization_id=$1 AND appointment_id=$2 AND deleted_at IS NULL
    `, [ORG, apptId]);

    if (existing.rows.length) {
      const s = existing.rows[0];
      const hasEvo = s.observacao && /CREFITO|Amanda|Gabriele|Let|Isabella|Evolu|ADM|Flex|Ext/i.test(s.observacao);
      if (hasEvo) skipped++;
      else { if (!DRY_RUN) await client.query(`UPDATE sessions SET observacao=$1, updated_at=now() WHERE id=$2`, [evolutionText, s.id]); updated++; }
    } else {
      if (!DRY_RUN) await client.query(`
        INSERT INTO sessions (patient_id, appointment_id, organization_id, date, status, observacao, protocol_name, body_part, side, raw_force_data, procedures, exercises, measurements, home_exercises, blocks, version)
        VALUES ($1,$2,$3,$4,'finalized',$5,'','RIGHT','[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,1)
      `, [patientId, apptId, ORG, `${dateISO}T${startISO}`, evolutionText]);
      created++;
    }
  }

  totalCreated += created; totalUpdated += updated; totalSkipped += skipped;
  totalErrors += errors; totalProcessed++;
  console.log(`✓ ${patientName.padEnd(40)} +${created} ~${updated} ⊘${skipped} ✗${errors}`);
}

console.log(`\n===== RESUMO (${DRY_RUN ? 'DRY-RUN' : 'APPLY'}) =====`);
console.log(`Pacientes processados: ${totalProcessed}/${files.length}`);
console.log(`Criadas: ${totalCreated} | Atualizadas: ${totalUpdated} | Puladas: ${totalSkipped} | Erros: ${totalErrors}`);

await client.end();
