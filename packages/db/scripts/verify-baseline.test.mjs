/**
 * Testes do verificador de paridade.
 *
 * Nao existe banco disponivel aqui, e depender de um tornaria o teste inutil
 * como gate de PR. Entao o teste constroi FIXTURES: um baseline sintetico
 * (schema.sql + manifest.json + schema.sha256 coerentes entre si) e binarios
 * falsos de `psql` e `pg_dump` colocados na frente do PATH. Com isso da para
 * exercitar o caminho feliz, a divergencia, e — o que mais importa — cada modo
 * de falha que NAO pode virar exit 0.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import {
  CONSULTAS,
  CONSULTA_CONTAGENS,
  SAIDA_DIVERGENCIA,
  SAIDA_INCONCLUSIVO,
  SAIDA_OK,
  ambienteDeConexao,
  analisarArgv,
  criarRedator,
  inspecionarDump,
  normalizarDump,
  sha256,
} from './verify-baseline.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(AQUI, 'verify-baseline.mjs');
const RAIZ_REPO = join(AQUI, '..', '..', '..');
const BASELINE_REAL = join(AQUI, '..', 'baselines', '2026-08-11');

const URL_FALSA =
  'postgresql://usuario_secreto:senha_supersecreta@ep-fake-123.sa-east-1.aws.neon.tech/bancosecreto?sslmode=require';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** Um dump plausivel: cabecalho, par \restrict com token, corpo de funcao com
 *  comentario e linha em branco, marcador final. Repetido para passar do piso
 *  de tamanho da inspecao de completude. */
function dumpFalso({ token = 'TOKEN_ALEATORIO_PADRAO', tabelas = 60, extraDdl = '' } = {}) {
  const linhas = [
    '--',
    '-- PostgreSQL database dump',
    '--',
    '',
    `\\restrict ${token}`,
    '',
    '-- Dumped from database version 17.10 (29ad1b7)',
    `-- Dumped by pg_dump version 17.10 (Ubuntu 17.10-1.pgdg24.04+1)`,
    '',
    'SET statement_timeout = 0;',
    '',
  ];
  for (let i = 0; i < tabelas; i += 1) {
    linhas.push('--', `-- Name: t${i}; Type: TABLE; Schema: public; Owner: -`, '--', '');
    linhas.push(
      `CREATE TABLE public.t${i} (`,
      '    id integer NOT NULL,',
      '    org_id text NOT NULL',
      ');',
      ''
    );
  }
  linhas.push(
    'CREATE FUNCTION public.f() RETURNS void',
    '    LANGUAGE plpgsql',
    '    AS $$',
    'BEGIN',
    '  -- comentario dentro do corpo',
    '',
    '  RETURN;',
    'END;',
    '$$;',
    ''
  );
  if (extraDdl) linhas.push(extraDdl, '');
  linhas.push('--', '-- PostgreSQL database dump complete', '--', '', `\\unrestrict ${token}`, '');
  return linhas.join('\n');
}

function tsvFalso(nome) {
  if (nome === 'catalog') {
    return ['r\tpublic\tpatients\tt\tt\t', 'r\tpublic\tappointments\tt\tf\t'].join('\n') + '\n';
  }
  if (nome === 'policies') {
    return ['public\tpatients\tp_iso\tPERMISSIVE\t{authenticated}\tALL\ttrue\t'].join('\n') + '\n';
  }
  return ['public.f()\tCREATE OR REPLACE FUNCTION public.f()...'].join('\n') + '\n';
}

const CONTAGENS_FALSAS = {
  postgres_version: '17.10 (29ad1b7)',
  extensions: ['pgcrypto=1.3', 'plpgsql=1.0'],
  roles: ['app_runtime', 'authenticated'],
  public_table_count: 343,
  rls_enabled_count: 291,
  rls_forced_count: 221,
  policy_count: 371,
  function_count: 395,
};

/**
 * Monta um diretorio de trabalho com: baseline coerente, e um bin/ com psql e
 * pg_dump falsos. Os falsos leem o que devem responder de arquivos, entao cada
 * teste consegue simular truncamento, vazio ou crash sem tocar em codigo.
 */
function montarAmbiente(opcoes = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'verify-baseline-'));
  const baseline = join(raiz, 'baseline');
  const bin = join(raiz, 'bin');
  const respostas = join(raiz, 'respostas');
  mkdirSync(baseline);
  mkdirSync(bin);
  mkdirSync(respostas);

  // O baseline commitado e um dump com UM token; o banco "vivo" respondera com
  // OUTRO token. Se a normalizacao nao funcionar, o caminho feliz falha.
  const schema = dumpFalso({ token: 'TOKEN_DO_BASELINE' });
  writeFileSync(join(baseline, 'schema.sql'), schema);
  const shaSchema = createHash('sha256').update(schema, 'utf8').digest('hex');
  writeFileSync(join(baseline, 'schema.sha256'), `${shaSchema}  schema.sql\n`);

  const manifesto = {
    ...CONTAGENS_FALSAS,
    schema_sha256: shaSchema,
    catalog_sha256: sha256(tsvFalso('catalog')),
    policies_sha256: sha256(tsvFalso('policies')),
    functions_sha256: sha256(tsvFalso('functions')),
    ...(opcoes.manifesto ?? {}),
  };
  writeFileSync(join(baseline, 'manifest.json'), `${JSON.stringify(manifesto, null, 2)}\n`);

  // Respostas do psql falso, por assinatura de consulta.
  writeFileSync(
    join(respostas, 'contagens'),
    `${JSON.stringify({ ...CONTAGENS_FALSAS, ...(opcoes.contagensVivas ?? {}) })}\n`
  );
  for (const nome of ['catalog', 'policies', 'functions']) {
    writeFileSync(join(respostas, nome), opcoes[`tsv_${nome}`] ?? tsvFalso(nome));
  }
  writeFileSync(
    join(respostas, 'dump'),
    opcoes.dumpVivo ?? dumpFalso({ token: 'TOKEN_DIFERENTE_DO_BANCO' })
  );
  writeFileSync(join(respostas, 'psql_exit'), String(opcoes.psqlExit ?? 0));
  writeFileSync(join(respostas, 'pgdump_exit'), String(opcoes.pgdumpExit ?? 0));
  writeFileSync(
    join(respostas, 'pgdump_version'),
    opcoes.versaoPgDump ?? 'pg_dump (PostgreSQL) 17.10\n'
  );

  // psql falso: escolhe a resposta pela consulta recebida, e grava o argv que
  // recebeu para o teste poder provar que a URL nao passou por ali.
  const psql = `#!/usr/bin/env node
import { readFileSync, appendFileSync } from "node:fs";
const R = ${JSON.stringify(respostas)};
appendFileSync(R + "/argv.log", JSON.stringify(process.argv.slice(2)) + "\\n");
appendFileSync(R + "/env.log", JSON.stringify({
  PGHOST: process.env.PGHOST, PGUSER: process.env.PGUSER,
  PGPASSWORD: process.env.PGPASSWORD, PGDATABASE: process.env.PGDATABASE,
  PGSSLMODE: process.env.PGSSLMODE,
}) + "\\n");
const codigo = Number(readFileSync(R + "/psql_exit", "utf8").trim());
if (codigo !== 0) {
  process.stderr.write("psql: error: connection to server at \\"" + process.env.PGHOST + "\\" failed: senha=" + process.env.PGPASSWORD + "\\n");
  process.exit(codigo);
}
const sql = process.argv[process.argv.length - 1];
// A ordem importa: a consulta de contagens tambem menciona pg_policies e
// prokind, entao ela precisa ser reconhecida primeiro.
let alvo = null;
if (sql.includes("json_build_object")) alvo = "contagens";
else if (sql.includes("relkind IN")) alvo = "catalog";
else if (sql.includes("FROM pg_policies")) alvo = "policies";
else if (sql.includes("prokind")) alvo = "functions";
else { process.stderr.write("psql falso: consulta nao reconhecida\\n"); process.exit(64); }
process.stdout.write(readFileSync(R + "/" + alvo, "utf8"));
`;
  const pgdump = `#!/usr/bin/env node
import { readFileSync, appendFileSync } from "node:fs";
const R = ${JSON.stringify(respostas)};
appendFileSync(R + "/argv.log", JSON.stringify(process.argv.slice(2)) + "\\n");
if (process.argv.includes("--version")) {
  process.stdout.write(readFileSync(R + "/pgdump_version", "utf8"));
  process.exit(0);
}
const codigo = Number(readFileSync(R + "/pgdump_exit", "utf8").trim());
if (codigo !== 0) {
  process.stderr.write("pg_dump: error: query failed on " + process.env.PGHOST + "\\n");
  process.exit(codigo);
}
process.stdout.write(readFileSync(R + "/dump", "utf8"));
`;
  for (const [nome, corpo] of [
    ['psql', psql],
    ['pg_dump', pgdump],
  ]) {
    const alvo = join(bin, nome);
    writeFileSync(alvo, corpo);
    chmodSync(alvo, 0o755);
  }
  // `.mjs` nao e necessario: os scripts declaram import, e o node decide pelo
  // shebang + `--input-type`? Nao. Simplificamos com um wrapper .mjs real.
  for (const nome of ['psql', 'pg_dump']) {
    const impl = join(bin, `${nome}.impl.mjs`);
    writeFileSync(impl, readFileSync(join(bin, nome), 'utf8'));
    writeFileSync(join(bin, nome), `#!/bin/sh\nexec node ${JSON.stringify(impl)} "$@"\n`);
    chmodSync(join(bin, nome), 0o755);
  }

  return { raiz, baseline, bin, respostas };
}

function rodarVerificador(amb, args = [], env = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, '--baseline', amb.baseline, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${amb.bin}:${process.env.PATH}`,
      DATABASE_URL: URL_FALSA,
      ...env,
    },
  });
  return { ...r, saida: `${r.stdout}${r.stderr}` };
}

// ---------------------------------------------------------------------------
// Normalizacao — o coracao do script
// ---------------------------------------------------------------------------

describe('normalizacao', () => {
  it('dois dumps identicos com tokens \\restrict diferentes dao o mesmo hash', () => {
    const a = normalizarDump(dumpFalso({ token: 'AAAAAAAAAAAAAAAAAAAA' }));
    const b = normalizarDump(dumpFalso({ token: 'ZZZZZZZZZZZZZZZZZZZZ' }));
    expect(sha256(a.texto)).toBe(sha256(b.texto));
    expect(a.texto).not.toMatch(/\\restrict/);
    expect(a.diag.tokensRestrict).toEqual(['AAAAAAAAAAAAAAAAAAAA']);
    expect(a.diag.tokensUnrestrict).toEqual(['AAAAAAAAAAAAAAAAAAAA']);
  });

  it('um sha256 cru dos mesmos dois dumps NAO bate — a razao de existir o normalizador', () => {
    expect(sha256(dumpFalso({ token: 'A'.repeat(20) }))).not.toBe(
      sha256(dumpFalso({ token: 'Z'.repeat(20) }))
    );
  });

  it('descarta a versao do servidor e a do cliente', () => {
    const comum = dumpFalso();
    const outroServidor = comum
      .replace('database version 17.10 (29ad1b7)', 'database version 17.11 (aabbcc0)')
      .replace(
        'pg_dump version 17.10 (Ubuntu 17.10-1.pgdg24.04+1)',
        'pg_dump version 17.12 (Homebrew)'
      );
    expect(sha256(normalizarDump(comum).texto)).toBe(sha256(normalizarDump(outroServidor).texto));
  });

  it('preserva comentario e linha em branco DENTRO de dollar-quote', () => {
    const original = dumpFalso();
    const alterado = original.replace('  -- comentario dentro do corpo', '  -- OUTRO comentario');
    const n = normalizarDump(original);
    expect(n.texto).toContain('  -- comentario dentro do corpo');
    // Drift em corpo de funcao tem de ser visivel, mesmo sendo so um comentario.
    expect(sha256(n.texto)).not.toBe(sha256(normalizarDump(alterado).texto));
  });

  it('detecta DDL nova (drift real) apesar da normalizacao', () => {
    const a = normalizarDump(dumpFalso());
    const b = normalizarDump(
      dumpFalso({ extraDdl: 'CREATE INDEX idx_novo ON public.t0 (org_id);' })
    );
    expect(sha256(a.texto)).not.toBe(sha256(b.texto));
  });

  it('o baseline real commitado normaliza sem sobrar token nem dollar-quote aberto', () => {
    const real = readFileSync(join(BASELINE_REAL, 'schema.sql'), 'utf8');
    const n = normalizarDump(real);
    expect(n.diag.tokensRestrict).toHaveLength(1);
    expect(n.diag.tokensUnrestrict).toEqual(n.diag.tokensRestrict);
    expect(n.diag.dollarQuoteAbertoNoFim).toBeNull();
    expect(n.texto).not.toMatch(/^\\(un)?restrict/m);
    expect(n.linhas.length).toBeGreaterThan(5000);
    // idempotente: normalizar de novo nao muda mais nada
    expect(sha256(normalizarDump(n.texto).texto)).toBe(sha256(n.texto));
  });

  it('o sha cru do baseline real bate com o manifesto (integridade em repouso)', () => {
    const real = readFileSync(join(BASELINE_REAL, 'schema.sql'), 'utf8');
    const manifesto = JSON.parse(readFileSync(join(BASELINE_REAL, 'manifest.json'), 'utf8'));
    expect(sha256(real)).toBe(manifesto.schema_sha256);
  });
});

// ---------------------------------------------------------------------------
// Deteccao de dump incompleto
// ---------------------------------------------------------------------------

describe('inspecao de completude', () => {
  it('acusa saida vazia', () => {
    expect(inspecionarDump('', { origem: 'x' }).problemas.join(' ')).toMatch(/vazia/);
  });

  it('acusa dump cortado no meio (sem marcador final, \\unrestrict faltando)', () => {
    const cortado = dumpFalso().split('\n').slice(0, 200).join('\n');
    const p = inspecionarDump(cortado, { origem: 'x' }).problemas.join(' ');
    expect(p).toMatch(/marcador final/);
    expect(p).toMatch(/par incompleto/);
  });

  it('acusa dollar-quote aberto no fim', () => {
    const truncado = `${dumpFalso().split('$$;')[0]}\n-- PostgreSQL database dump complete\n`;
    expect(inspecionarDump(truncado, { origem: 'x' }).problemas.join(' ')).toMatch(/dollar-quoted/);
  });

  it('aprova um dump completo', () => {
    expect(inspecionarDump(dumpFalso(), { origem: 'x' }).problemas).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Segredo
// ---------------------------------------------------------------------------

describe('sanitizacao', () => {
  it('redige a URL e cada uma de suas partes', () => {
    const r = criarRedator(URL_FALSA);
    const saida = r(
      `conectando em ${URL_FALSA}\nhost=ep-fake-123.sa-east-1.aws.neon.tech user=usuario_secreto password=senha_supersecreta db=bancosecreto`
    );
    for (const segredo of [
      URL_FALSA,
      'senha_supersecreta',
      'usuario_secreto',
      'ep-fake-123.sa-east-1.aws.neon.tech',
      'bancosecreto',
    ]) {
      expect(saida).not.toContain(segredo);
    }
  });

  it('redige uma mensagem de erro de driver mesmo de outra URL', () => {
    const r = criarRedator(URL_FALSA);
    const msg =
      'NeonDbError: connection to postgresql://outro:outrasenha@outro.host/outrodb failed';
    expect(r(msg)).not.toContain('outrasenha');
  });

  it('nao destroi a saida quando o banco tem nome generico', () => {
    const r = criarRedator('postgresql://u:p@localhost:5432/postgres');
    expect(r('pg_dump (PostgreSQL) 17.10')).toContain('PostgreSQL');
  });

  it('nenhum segredo escapa pelo stderr quando o psql falha', () => {
    const amb = montarAmbiente({ psqlExit: 2 });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/INCONCLUSIVO/);
    for (const segredo of [
      'senha_supersecreta',
      'usuario_secreto',
      'ep-fake-123',
      'bancosecreto',
    ]) {
      expect(r.saida).not.toContain(segredo);
    }
  });

  it('recusa connection string em argv', () => {
    const amb = montarAmbiente();
    const r = rodarVerificador(amb, [URL_FALSA]);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/connection string em argv/);
    expect(r.saida).not.toContain('senha_supersecreta');
  });

  it('a URL nunca chega ao argv do psql/pg_dump; vai por env do libpq', () => {
    const amb = montarAmbiente();
    expect(rodarVerificador(amb).status).toBe(SAIDA_OK);
    const argv = readFileSync(join(amb.respostas, 'argv.log'), 'utf8');
    expect(argv).not.toContain('senha_supersecreta');
    expect(argv).not.toContain('postgresql://');
    const env = readFileSync(join(amb.respostas, 'env.log'), 'utf8');
    expect(env).toContain('senha_supersecreta');
    expect(env).toContain('ep-fake-123.sa-east-1.aws.neon.tech');
  });

  it('traduz a URL para env do libpq e recusa parametro desconhecido', () => {
    expect(ambienteDeConexao(URL_FALSA)).toMatchObject({
      PGHOST: 'ep-fake-123.sa-east-1.aws.neon.tech',
      PGUSER: 'usuario_secreto',
      PGPASSWORD: 'senha_supersecreta',
      PGDATABASE: 'bancosecreto',
      PGSSLMODE: 'require',
    });
    expect(() => ambienteDeConexao('postgresql://u:p@h/d?parametro_novo=1')).toThrow(
      /nao sabe traduzir/
    );
  });

  it('decodifica senha percent-encoded', () => {
    expect(ambienteDeConexao('postgresql://u:se%40nha%3Ax@h/d').PGPASSWORD).toBe('se@nha:x');
  });
});

// ---------------------------------------------------------------------------
// Comportamento fim a fim
// ---------------------------------------------------------------------------

describe('execucao', () => {
  it('caminho feliz: exit 0 mesmo com token \\restrict diferente no banco', () => {
    const amb = montarAmbiente();
    const r = rodarVerificador(amb);
    expect(r.saida).toMatch(/paridade confirmada nas duas camadas/);
    expect(r.status).toBe(SAIDA_OK);
  });

  it('drift de contagem: exit 1 e nomeia a contagem', () => {
    const amb = montarAmbiente({ contagensVivas: { policy_count: 370 } });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_DIVERGENCIA);
    expect(r.saida).toMatch(/FALHA \[catalogo\] policy_count/);
  });

  it('drift de DDL: exit 1 e mostra a linha nova', () => {
    const amb = montarAmbiente({
      dumpVivo: dumpFalso({
        token: 'OUTRO',
        extraDdl: 'CREATE INDEX idx_intruso ON public.t0 (org_id);',
      }),
    });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_DIVERGENCIA);
    expect(r.saida).toMatch(/FALHA \[dump\]/);
    expect(r.saida).toMatch(/\+ CREATE INDEX idx_intruso/);
  });

  it('TSV de catalogo com hash diferente: exit 1', () => {
    const amb = montarAmbiente({
      tsv_policies: 'public\tpatients\tp_iso\tPERMISSIVE\t{public}\tALL\ttrue\t\n',
    });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_DIVERGENCIA);
    expect(r.saida).toMatch(/FALHA \[catalogo\] policies\.tsv/);
  });

  // As tres provas que replicam a licao do typecheck-ratchet: nao-conclusao
  // jamais pode virar aprovacao.
  it('pg_dump que morre: exit 2, nunca 0', () => {
    const amb = montarAmbiente({ pgdumpExit: 3 });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/exit=3/);
  });

  it('dump truncado: exit 2, nunca 0 nem 1', () => {
    const amb = montarAmbiente({ dumpVivo: dumpFalso().split('\n').slice(0, 150).join('\n') });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/marcador final|truncado/);
  });

  it('TSV vazio (equivalente ao SARIF vazio): exit 2, nunca 0', () => {
    const amb = montarAmbiente({ tsv_functions: '' });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/devolveu 0 linha/);
  });

  it('contagens vazias: exit 2', () => {
    const amb = montarAmbiente();
    writeFileSync(join(amb.respostas, 'contagens'), '');
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/saida vazia/);
  });

  it('baseline adulterado (sha cru nao bate): exit 1', () => {
    const amb = montarAmbiente();
    const alvo = join(amb.baseline, 'schema.sql');
    writeFileSync(alvo, `${readFileSync(alvo, 'utf8')}-- linha injetada\n`);
    const r = rodarVerificador(amb, ['--mode', 'offline'], { DATABASE_URL: '' });
    expect(r.status).toBe(SAIDA_DIVERGENCIA);
    expect(r.saida).toMatch(/schema\.sql vs schema\.sha256/);
  });

  it('schema.normalized.sha256 desatualizado: exit 1', () => {
    const amb = montarAmbiente();
    writeFileSync(
      join(amb.baseline, 'schema.normalized.sha256'),
      `${'0'.repeat(64)}  schema.sql\n`
    );
    const r = rodarVerificador(amb, ['--mode', 'offline'], { DATABASE_URL: '' });
    expect(r.status).toBe(SAIDA_DIVERGENCIA);
    expect(r.saida).toMatch(/forma normalizada vs schema\.normalized\.sha256/);
  });

  it('--update-normalized grava um sha que passa na verificacao seguinte', () => {
    const amb = montarAmbiente();
    expect(
      rodarVerificador(amb, ['--mode', 'offline', '--update-normalized'], { DATABASE_URL: '' })
        .status
    ).toBe(SAIDA_OK);
    expect(rodarVerificador(amb, ['--mode', 'offline'], { DATABASE_URL: '' }).status).toBe(
      SAIDA_OK
    );
  });

  it('o baseline real commitado passa em --mode offline', () => {
    const r = spawnSync(
      process.execPath,
      [SCRIPT, '--mode', 'offline', '--baseline', BASELINE_REAL],
      {
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: '' },
      }
    );
    expect(`${r.stdout}${r.stderr}`).toMatch(/artefato commitado integro/);
    expect(r.status).toBe(SAIDA_OK);
  });

  it('manifesto sem campo obrigatorio: exit 2', () => {
    const amb = montarAmbiente();
    const m = JSON.parse(readFileSync(join(amb.baseline, 'manifest.json'), 'utf8'));
    delete m.policy_count;
    writeFileSync(join(amb.baseline, 'manifest.json'), JSON.stringify(m));
    const r = rodarVerificador(amb, ['--mode', 'offline'], { DATABASE_URL: '' });
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/sem os campos: policy_count/);
  });

  it('pg_dump de major errado: exit 2 e manda usar --mode catalog', () => {
    const amb = montarAmbiente({ versaoPgDump: 'pg_dump (PostgreSQL) 16.4\n' });
    const r = rodarVerificador(amb);
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/--mode catalog/);
  });

  it('--mode catalog nao chama pg_dump (unico modo valido para banco restaurado)', () => {
    const amb = montarAmbiente({ pgdumpExit: 9 });
    const r = rodarVerificador(amb, ['--mode', 'catalog']);
    expect(r.status).toBe(SAIDA_OK);
    expect(r.saida).toMatch(/paridade de catalogo confirmada/);
    expect(r.saida).toMatch(/OIDs novos mudam a ordem do dump/);
  });

  it('--mode offline nao conecta e diz que nao prova paridade', () => {
    const amb = montarAmbiente({ psqlExit: 7, pgdumpExit: 7 });
    const r = rodarVerificador(amb, ['--mode', 'offline'], { DATABASE_URL: '' });
    expect(r.status).toBe(SAIDA_OK);
    expect(r.saida).toMatch(/NAO e prova de paridade/);
  });

  it('sem DATABASE_URL em modo que precisa de banco: exit 2', () => {
    const amb = montarAmbiente();
    const r = rodarVerificador(amb, [], { DATABASE_URL: '' });
    expect(r.status).toBe(SAIDA_INCONCLUSIVO);
    expect(r.saida).toMatch(/DATABASE_URL nao esta no ambiente/);
  });

  it('grava relatorio JSON', () => {
    const amb = montarAmbiente();
    const destino = join(amb.raiz, 'relatorio.json');
    expect(rodarVerificador(amb, ['--json', destino]).status).toBe(SAIDA_OK);
    const rel = JSON.parse(readFileSync(destino, 'utf8'));
    expect(rel.divergencias).toBe(0);
    expect(rel.achados.length).toBeGreaterThan(5);
  });

  it('--mode invalido e argumento desconhecido: exit 2', () => {
    const amb = montarAmbiente();
    expect(rodarVerificador(amb, ['--mode', 'quase']).status).toBe(SAIDA_INCONCLUSIVO);
    expect(rodarVerificador(amb, ['--turbo']).status).toBe(SAIDA_INCONCLUSIVO);
    expect(() => analisarArgv(['--mode', 'xpto'])).toThrow(/--mode invalido/);
  });
});

// ---------------------------------------------------------------------------
// Acoplamento com o workflow que gerou o baseline
// ---------------------------------------------------------------------------

describe('consultas x workflow do snapshot', () => {
  const yaml = readFileSync(
    join(RAIZ_REPO, '.github/workflows/schema-baseline-snapshot.yml'),
    'utf8'
  );
  const achatar = (s) => s.replace(/\s+/g, ' ').trim();

  for (const [nome, sql] of Object.entries({ ...CONSULTAS, contagens: CONSULTA_CONTAGENS })) {
    it(`a consulta '${nome}' e a mesma do snapshot`, () => {
      // Se divergirem, os TSVs mudam de forma e o hash do manifesto nunca mais
      // bate — o gate acusaria drift inexistente e seria desligado.
      expect(achatar(yaml)).toContain(achatar(sql));
    });
  }
});
