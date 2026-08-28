#!/usr/bin/env node
/**
 * Remove o bloco "Envelopes" (artefato de UI do ZenFisio) de sessions.observacao.
 *
 * O bloco sempre está no FINAL do texto e começa com "\n Envelopes".
 * Recorte tudo a partir da primeira ocorrência de "Envelopes" e faça rtrim.
 *
 * USO:
 *   node scripts/clean-envelope-observacoes.mjs <cs-file>            # DRY-RUN (default)
 *   node scripts/clean-envelope-observacoes.mjs <cs-file> --apply    # grava
 *   node scripts/clean-envelope-observacoes.mjs <cs-file> --rollback # restaura do backup
 *
 * Backup das linhas afetadas é salvo em %LOCALAPPDATA%/Temp/sessions-envelope-backup.json
 */
import fs from 'fs';
import pg from 'pg';
const { Client } = pg;

const csPath = process.argv[2];
const mode = process.argv.includes('--apply') ? 'apply'
  : process.argv.includes('--rollback') ? 'rollback' : 'dryrun';
if (!csPath) { console.error('Uso: node clean-envelope-observacoes.mjs <cs-file> [--apply|--rollback]'); process.exit(1); }

const conn = fs.readFileSync(csPath, 'utf-8').trim();
const BACKUP = `${process.env.LOCALAPPDATA || process.env.TMP || '/tmp'}/sessions-envelope-backup.json`;

// corta no primeiro "Envelopes" e remove espaços/quebras finais
function clean(text) {
  if (!text) return text;
  const pos = text.indexOf('Envelopes');
  if (pos === -1) return text;
  return text.slice(0, pos).replace(/\s+$/, '');
}

const client = new Client({ connectionString: conn });
await client.connect();

async function run() {
  if (mode === 'rollback') {
    if (!fs.existsSync(BACKUP)) { console.error('Backup não encontrado:', BACKUP); process.exit(1); }
    const rows = JSON.parse(fs.readFileSync(BACKUP, 'utf-8'));
    console.log(`ROLLBACK: restaurando ${rows.length} linhas...`);
    await client.query('BEGIN');
    for (const r of rows) {
      await client.query('UPDATE sessions SET observacao=$1, updated_at=now() WHERE id=$2', [r.observacao, r.id]);
    }
    await client.query('COMMIT');
    const left = await client.query(`SELECT count(*) AS n FROM sessions WHERE observacao ILIKE '%Envelopes%'`);
    console.log('ROLLBACK concluído. Linhas ainda com Envelopes:', left.rows[0].n);
    return;
  }

  const aff = await client.query(`
    SELECT id, observacao FROM sessions
    WHERE deleted_at IS NULL AND observacao ILIKE '%Envelopes%'
    ORDER BY id
  `);
  console.log(`Modo: ${mode.toUpperCase()} | Linhas afetadas: ${aff.rows.length}`);

  // backup (sempre, antes de qualquer gravação)
  if (mode === 'apply') {
    fs.writeFileSync(BACKUP, JSON.stringify(aff.rows.map(r => ({ id: r.id, observacao: r.observacao })), null, 2));
    console.log('Backup salvo em', BACKUP);
  }

  let changed = 0, unchanged = 0, residual = 0;
  const samples = [];
  if (mode === 'apply') await client.query('BEGIN');

  for (const r of aff.rows) {
    const cleaned = clean(r.observacao);
    const stillHas = /Envelopes|Criar envelope|Fechar Criar novo envelope|Selecione as informações que deseja incluir no PDF/i.test(cleaned);
    if (cleaned !== r.observacao) {
      changed++;
      if (mode === 'apply') {
        await client.query('UPDATE sessions SET observacao=$1, updated_at=now() WHERE id=$2', [cleaned, r.id]);
      }
      if (stillHas) residual++;
      if (samples.length < 4) samples.push({ id: r.id, before_tail: r.observacao.slice(-80), after_tail: cleaned.slice(-80) });
    } else {
      unchanged++;
    }
  }

  if (mode === 'apply') await client.query('COMMIT');

  console.log(`Alteradas: ${changed} | Iguais: ${unchanged} | Com resíduo (ainda tem marcador): ${residual}`);
  console.log('\n--- AMOSTRAS (tail antes -> depois) ---');
  for (const s of samples) {
    console.log(`\n[id ${s.id}]`);
    console.log('  ANTES :', JSON.stringify(s.before_tail));
    console.log('  DEPOIS:', JSON.stringify(s.after_tail));
  }

  if (mode === 'apply') {
    const left = await client.query(`SELECT count(*) AS n FROM sessions WHERE observacao ILIKE '%Envelopes%'`);
    console.log(`\nVERIFICAÇÃO: linhas restantes com "Envelopes": ${left.rows[0].n}`);
  } else {
    console.log('\n(DRY-RUN — nenhuma alteração gravada. Rode com --apply para aplicar.)');
  }
}

await run();
await client.end();
