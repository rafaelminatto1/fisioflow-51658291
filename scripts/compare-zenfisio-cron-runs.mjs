import { readFile } from 'node:fs/promises';

const HARD_FIELDS = [
  ['failures', 'falhas'],
  ['statusNulls', 'status nulo'],
  ['uncatalogedStatuses', 'status não catalogado'],
  ['duplicateSourceIdentities', 'identidades duplicadas'],
  ['importedOrphans', 'appointments órfãos'],
  ['clinicalUnlinked', 'evoluções sem vínculo'],
];

function failuresFor(label, run) {
  return HARD_FIELDS
    .filter(([field]) => Number(run?.[field] ?? 0) > 0)
    .map(([field]) => `${label}.${field}`);
}

export function compareRuns(legacy, jsonb) {
  const hardFailures = [...failuresFor('legacy', legacy), ...failuresFor('jsonb', jsonb)];
  const legacyFailures = failuresFor('legacy', legacy);
  const jsonbFailures = failuresFor('jsonb', jsonb);
  const legacyOk = legacyFailures.length === 0;
  const jsonbOk = jsonbFailures.length === 0;
  let winner = 'none';
  if (jsonbOk && !legacyOk) winner = 'jsonb';
  else if (legacyOk && !jsonbOk) winner = 'legacy';
  else if (legacyOk && jsonbOk) {
    winner = Number(jsonb?.durationMs ?? Infinity) <= Number(legacy?.durationMs ?? Infinity) ? 'jsonb' : 'legacy';
  }
  return {
    winner,
    hardFailures,
    legacy: { ...legacy },
    jsonb: { ...jsonb },
    reason: winner === 'jsonb' ? 'JSONB passou os gates e não foi mais lenta.' : winner === 'legacy' ? 'JSONB não passou todos os gates.' : 'Nenhuma cron passou todos os gates.',
  };
}

if (process.argv[1]?.endsWith('compare-zenfisio-cron-runs.mjs')) {
  const [legacyFile, jsonbFile] = process.argv.slice(2);
  if (!legacyFile || !jsonbFile) throw new Error('uso: node compare-zenfisio-cron-runs.mjs legacy.json jsonb.json');
  const legacy = JSON.parse(await readFile(legacyFile, 'utf8'));
  const jsonb = JSON.parse(await readFile(jsonbFile, 'utf8'));
  console.log(JSON.stringify(compareRuns(legacy, jsonb), null, 2));
}
