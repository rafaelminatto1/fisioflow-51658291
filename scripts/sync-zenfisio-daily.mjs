#!/usr/bin/env node
/**
 * Orquestrador de sincronização incremental ZenFisio -> MoocaFisio (diário).
 *
 * Escopo: EXTRAÇÃO (via Chrome/CDP autenticado no ZenFisio) + IMPORTAÇÃO (banco).
 * Idempotente: rodar toda manhã não cria duplicatas.
 *
 * Requer:
 *  - DATABASE_URL, IMPORT_USER_EMAIL no ambiente
 *  - Chrome aberto com ZenFisio logado e CDP na porta CDP_PORT (padrão 9223)
 *  - node_modules/pg disponível no repo
 *
 * Uso: node scripts/sync-zenfisio-daily.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const REPO = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291';
const TEMP = process.env.ZENFISIO_TEMP_DIR || 'C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future';
const CDP_PORT = process.env.CDP_PORT || '9223'; // alinhado com run-sync-with-chrome.bat
const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
const JSONB_SYNC = process.env.ZENFISIO_JSONB_SYNC === '1';
if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');

mkdirSync(TEMP, { recursive: true });
const ISO = (d) => d.toISOString().slice(0, 10);
const today = new Date();
const start = ISO(today);
const endExclusive = '2028-01-01';

function run(cmd, args, label, extraEnv = {}, timeoutMs = 30 * 60 * 1000) {
  console.log(`[${new Date().toISOString()}] ${label}`);
  try {
    const out = execFileSync(cmd, args, {
      cwd: REPO,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, CDP_PORT, DATABASE_URL, IMPORT_USER_EMAIL, ...extraEnv },
      timeout: timeoutMs,
      killSignal: 'SIGTERM',
    });
    console.log(out.split('\n').filter((l) => l.trim()).slice(-12).join('\n'));
    return true;
  } catch (e) {
    const msg = e.stdout?.toString() || e.stderr?.toString() || e.message;
    const timedOut = e.signal === 'SIGTERM' || /SIGTERM|ETIMEDOUT/.test(String(e.message));
    console.error(`[ERRO${timedOut ? ' (timeout)' : ''}] ${label}: ${msg.split('\n').slice(-5).join('\n')}`);
    return false;
  }
}

// 1) Extração de calendário (todo o futuro)
const rawFile = path.join(TEMP, 'calendar_events_raw.json');
const okExtract = run('node', [
  'C:/Users/rafal/AppData/Local/Temp/zenfisio-fetch-calendar-august.cjs',
], `Extração calendário ${start}..${endExclusive} -> ${rawFile}`);

if (!okExtract) {
  console.error('Extração falhou (Chrome/ZenFisio indisponível?). Abortando importação para evitar dados parciais.');
  process.exit(1);
}

// 2) Filtra futuro e separa agendamentos (reuniões são tratadas depois como bloqueio)
import('node:fs/promises').then(async (fs) => {
  const raw = JSON.parse(await fs.readFile(rawFile, 'utf8'));
  const futuros = raw.filter((e) => String(e.start ?? e.date ?? '').split(' ')[0] >= start);
  const appts = futuros.filter((e) => {
    const t = String(e.title ?? e.name ?? '').trim().toLowerCase();
    // mantém reuniões fora da importação de agendamentos; script dedicado converte
    return !(t.startsWith('reuni') || t === 'reunião');
  });
  const apptFile = path.join(TEMP, 'calendar_appointments_future.json');
  await fs.writeFile(apptFile, JSON.stringify(appts, null, 2));

  // 3) Opcionalmente grava payload bruto no staging JSONB. O modo padrão não muda.
  if (JSONB_SYNC) {
    const okStage = run('node', [
      'scripts/stage-zenfisio-calendar-events.mjs',
      '--staging-only',
    ], 'Staging JSONB ZenFisio (sem alterar appointments)', { SOURCE_FILE: apptFile });
    if (!okStage) {
      console.error('Staging JSONB falhou. Abortando importação operacional.');
      process.exit(1);
    }
  }

  // 4) Importa agendamentos
  run('node', [
    'scripts/import-zenfisio-calendar-events-batch.mjs',
  ], 'Importação de agendamentos (batch)', { SOURCE_FILE: apptFile });

  // 4) Extração clínica (escaneia pacientes, filtra por data)
    // Para catch-up diário: extrair SÓ os pacientes que têm eventos depois da
    // última extração bem-sucedida. Sem isso, varre todos os 1.048 pacientes
    // desde 2010 (~9h) quando se quer apenas "o que mudou desde ontem".
    const lastClinicalMarker = path.join(TEMP, 'last_clinical_sync.txt');
    let clinicalStart = start;
    try {
      const prev = (await fs.readFile(lastClinicalMarker, 'utf8')).trim();
      if (prev && prev < start) {
        clinicalStart = prev; // continua de onde parou — idempotente
        console.log(`[${new Date().toISOString()}] Catch-up clínico desde ${clinicalStart} (última sync: ${prev})`);
      }
    } catch { /* primeira execução — usa hoje */ }
    const okClinical = run('node', [
      'C:/Users/rafal/AppData/Local/Temp/zenfisio-extract-august.cjs',
    ], `Extração clínica ${clinicalStart}..${endExclusive}`, {
      START_DATE_ISO: clinicalStart,
      END_DATE_ISO: endExclusive,
      OUT_DIR: TEMP,
    }, 45 * 60 * 1000); // 45 min — cobre ~1.048 pacientes
    if (okClinical) {
      // 5) Importação incremental (evoluções -> sessões)
      run('node', [
        'scripts/import-zenfisio-incremental.mjs',
      ], 'Importação incremental (evoluções)', { SOURCE_DIR: TEMP, APPLY_IMPORT: '1' });
      // Marca sucesso pra próximo catch-up
      await fs.writeFile(lastClinicalMarker, endExclusive);
    }

  // 6) Corrige "Reunião" -> blocked_slots
  run('node', [
    'scripts/fix-zenfisio-reunioes-blocked-slots.mjs',
  ], 'Correção Reunião -> blocked_slots');

  console.log(`[${new Date().toISOString()}] Sincronização diária concluída.`);
});
