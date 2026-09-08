import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';

function parseBrDateTime(raw) {
  const text = String(raw ?? '').trim();
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
  if (!match) return null;
  const [, dd, mm, yyyy, hh = '12', min = '00'] = match;
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:00`;
}

/*
 * Trechos de interface do ZenFisio que o extrator captura junto da nota. O
 * texto e cortado no PRIMEIRO marcador encontrado — o que vem depois e chrome
 * da pagina, nao conteudo clinico. 'Envelopes' abre o modal de assinatura, que
 * sozinho colou ~187 caracteres em 259 sessoes (limpas pela migration 0228).
 */
const STOP_MARKERS = [
  'Envelopes',
  'Criar novo envelope',
  'Criar envelope para assinatura',
  'Selecione as informações que deseja incluir no PDF',
  'Navegação principal',
  'Central de ajuda',
  'Indique o ZenFisio',
];

function cortarBoilerplate(text) {
  let corte = -1;
  for (const marcador of STOP_MARKERS) {
    const i = text.indexOf(marcador);
    if (i >= 0 && (corte < 0 || i < corte)) corte = i;
  }
  // Nunca esvaziar a nota: se o marcador abre o texto, o registro e so chrome
  // e quem decide o que fazer com ele e o chamador, nao esta funcao.
  if (corte > 0) return text.slice(0, corte);
  return text;
}

function cleanClinicalText(value) {
  return cortarBoilerplate(String(value ?? ''))
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
    .replace(/<(p|div|li|h[1-6]|tr|section|article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&/gi, '&')
    .replace(/&times;/gi, '')
    .replace(/×/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .replace(/\s+$/g, '')
    .trim();
}

async function main() {
  const SOURCE_DIR = 'C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future/clinical-from-calendar';
  const DATABASE_URL = process.env.DATABASE_URL;
  const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;

  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  const profileRes = await client.query(
    `SELECT id, organization_id FROM profiles WHERE email ILIKE $1 LIMIT 1`,
    [IMPORT_USER_EMAIL]
  );
  if (!profileRes.rows.length) throw new Error('Profile not found');
  const organizationId = profileRes.rows[0].organization_id;
  const therapistId = profileRes.rows[0].id;

  const entries = await readdir(SOURCE_DIR, { withFileTypes: true });
  const files = entries.filter(e => e.isFile() && /^paciente_.*\.json$/i.test(e.name))
    .map(e => path.join(SOURCE_DIR, e.name)).sort();

  let created = 0, updated = 0, skipped = 0;

  for (const file of files) {
    const patientJson = JSON.parse(await readFile(file, 'utf8'));
    const patientName = patientJson.paciente_nome?.trim().replace(/\s+/g, ' ');
    if (!patientName) continue;

    const patientRes = await client.query(
      `SELECT id FROM patients WHERE organization_id = $1 AND full_name ILIKE $2 LIMIT 1`,
      [organizationId, patientName]
    );
    if (!patientRes.rows.length) continue;
    const patientId = patientRes.rows[0].id;

    const events = (patientJson.historico || [])
      .filter(e => /^(evolução|avaliação)/i.test(e.tipo?.trim()))
      .map(e => ({
        date: parseBrDateTime(e.data_completa),
        observacao: cleanClinicalText(e.conteudo_texto),
        tipo: e.tipo
      }))
      .filter(item => item.date && item.observacao);

    if (!events.length) continue;

    for (const item of events) {
      // Vincula a sessão ao agendamento correspondente. Sem isso a evolução
      // aparece só no Histórico: a aba Evolução hidrata o editor buscando a
      // sessão por `appointment_id` (GET /api/sessions?appointmentId=...).
      const apptRes = await client.query(`
        SELECT a.id
        FROM appointments a
        WHERE a.organization_id = $1
          AND a.patient_id = $2
          AND a.date = $3::timestamp::date
          AND NOT EXISTS (SELECT 1 FROM sessions s2 WHERE s2.appointment_id = a.id)
        ORDER BY ABS(EXTRACT(EPOCH FROM (a.start_time - $3::timestamp::time))) ASC
        LIMIT 2
      `, [organizationId, patientId, item.date]);
      // Só vincula quando o dia tem um único agendamento livre — evita colar a
      // evolução no atendimento errado quando o paciente veio duas vezes no dia.
      const appointmentId = apptRes.rows.length === 1 ? apptRes.rows[0].id : null;

      const existing = await client.query(`
        SELECT id, observacao, session_number, appointment_id
        FROM sessions
        WHERE organization_id = $1
          AND patient_id = $2
          AND date >= ($3::timestamp - interval '2 minutes')
          AND date <= ($3::timestamp + interval '2 minutes')
        ORDER BY ABS(EXTRACT(EPOCH FROM (date - $3::timestamp))) ASC
        LIMIT 1
      `, [organizationId, patientId, item.date]);

      if (existing.rows.length) {
        const row = existing.rows[0];
        const oldObs = String(row.observacao ?? '').trim();
        const newObs = item.observacao.trim();
        const needsLink = !row.appointment_id && !!appointmentId;
        if (oldObs !== newObs || needsLink) {
          await client.query(`
            UPDATE sessions
            SET observacao = $1,
                pain_scale = COALESCE($2, pain_scale),
                appointment_id = COALESCE(appointment_id, $4),
                status = 'finalized',
                updated_at = NOW()
            WHERE id = $3
          `, [item.observacao, 5, row.id, appointmentId]);
          console.log(`UPDATED: ${item.date} - ${patientId}${needsLink ? ' (+appointment)' : ''}`);
        } else {
          console.log(`SKIPPED (same): ${item.date}`);
        }
      } else {
        const maxRes = await client.query(
          `SELECT COALESCE(MAX(session_number), 0) + 1 AS next_number FROM sessions WHERE organization_id = $1 AND patient_id = $2`,
          [organizationId, patientId]
        );
        const sessionNumber = Number(maxRes.rows[0].next_number ?? 1);

        await client.query(`
          INSERT INTO sessions (patient_id, therapist_id, organization_id, appointment_id, date, observacao, pain_scale, session_number, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'finalized', $5, NOW())
        `, [patientId, therapistId, organizationId, appointmentId, item.date, item.observacao, 5, sessionNumber]);
        console.log(`CREATED: ${item.date} - ${patientId}${appointmentId ? ' (+appointment)' : ''}`);
      }
    }
  }
  console.log('Done');
  await client.end();
}

main().catch(console.error);
