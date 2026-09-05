#!/usr/bin/env node
/**
 * Orquestrador incremental ZenFisio -> MoocaFisio.
 * Escopo: pacientes, agenda/status/datas e evoluções clínicas. Sem financeiro.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { acquireSyncLock } from './zenfisio-sync-lock.mjs';

const REPO = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291';
const TEMP = process.env.ZENFISIO_TEMP_DIR || 'C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future';
const CDP_PORT = process.env.CDP_PORT || '9223';
const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
const JSONB_SYNC = process.env.ZENFISIO_JSONB_SYNC === '1';

if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');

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
    console.log(out.split('\n').filter((line) => line.trim()).slice(-12).join('\n'));
    return true;
  } catch (error) {
    const output = error.stdout?.toString() || error.stderr?.toString() || error.message;
    const timedOut = error.signal === 'SIGTERM' || /SIGTERM|ETIMEDOUT/.test(String(error.message));
    console.error(`[ERRO${timedOut ? ' (timeout)' : ''}] ${label}: ${output.split('\n').slice(-5).join('\n')}`);
    return false;
  }
}

async function main() {
  mkdirSync(TEMP, { recursive: true });
  const lock = await acquireSyncLock(path.join(TEMP, 'sync.lock'), JSONB_SYNC ? 'jsonb' : 'legacy');
  try {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const msPerDay = 24 * 60 * 60 * 1000;
    // Janela: semana anterior + semana atual + 5 semanas à frente.
    const windowStart = new Date(now.getTime() - 7 * msPerDay).toISOString().slice(0, 10);
    const windowEnd = new Date(now.getTime() + 35 * msPerDay).toISOString().slice(0, 10);
    const rawFile = path.join(TEMP, 'calendar_events_raw.json');
    if (!run('node', ['scripts/zenfisio-scraper/fetch_calendar_events_local.cjs'], `Extração calendário ${windowStart}..${windowEnd}`, {
      START_DATE: windowStart,
      END_DATE: windowEnd,
      OUT_FILE: rawFile,
    })) return 1;

    const raw = JSON.parse(await readFile(rawFile, 'utf8'));
    const appointments = raw.filter((event) => {
      const date = String(event.start ?? event.date ?? '').split(' ')[0];
      const title = String(event.title ?? event.name ?? '').trim().toLowerCase();
      return date >= windowStart && date <= windowEnd && !(title.startsWith('reuni') || title === 'reunião');
    });
    const appointmentFile = path.join(TEMP, 'calendar_appointments_future.json');
    await writeFile(appointmentFile, JSON.stringify(appointments, null, 2));

    if (JSONB_SYNC && !run('node', ['scripts/stage-zenfisio-calendar-events.mjs', '--staging-only'], 'Staging JSONB (sem alterar appointments)', { SOURCE_FILE: appointmentFile })) return 1;
        if (JSONB_SYNC) {
          // No modo JSONB, roda importação com FORCE_UPDATE para sobrescrever
          const orgEnv = { ORG_ID: '00000000-0000-0000-0000-000000000001', THERAPIST_ID: '95314f6c-da97-4409-a61f-c67234dec2b3' };
          if (!run('node', ['scripts/import-zenfisio-calendar-events-batch.mjs'], 'Importação de agendamentos (FORCE_UPDATE)', { ...orgEnv, FORCE_UPDATE: '1', APPLY_IMPORT: '1', SOURCE_FILE: appointmentFile })) return 1;
          return 0;
        }

    const marker = path.join(TEMP, 'last_clinical_sync.txt');
    let clinicalStart = windowStart;
    try {
      const previous = (await readFile(marker, 'utf8')).trim();
      if (previous && previous < windowStart) clinicalStart = previous;
    } catch { /* primeira execução */ }
    const clinicalOk = run('node', ['C:/Users/rafal/AppData/Local/Temp/zenfisio-extract-august.cjs'], `Extração clínica ${clinicalStart}..${windowEnd}`, {
      START_DATE_ISO: clinicalStart,
      END_DATE_ISO: windowEnd,
      OUT_DIR: TEMP,
    }, 45 * 60 * 1000);
    if (!clinicalOk) return 1;
    if (!run('node', ['scripts/import-zenfisio-incremental.mjs'], 'Importação de evoluções clínicas', { SOURCE_DIR: TEMP, APPLY_IMPORT: '1' })) return 1;
    await writeFile(marker, windowEnd);
    if (!run('node', ['scripts/fix-zenfisio-reunioes-blocked-slots.mjs'], 'Correção de reuniões -> blocked_slots')) return 1;
    return 0;
  } finally {
    await lock.release();
  }
}

process.exitCode = await main();
