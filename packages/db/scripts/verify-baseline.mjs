#!/usr/bin/env node
/**
 * Verificador de paridade do baseline de schema.
 *
 * POR QUE ISTO EXISTE
 *
 * O schema de producao (343 tabelas, 371 policies) nao foi construido pelas
 * migrations deste repo: veio de `db:push` + ~130 migrations SQL aplicadas a
 * mao + drift. Por isso `db:migrate` e `db:generate` estao travados por
 * `scripts/db-guard.mjs`, e por isso existe um baseline auditavel em
 * `packages/db/baselines/<data>/`.
 *
 * Um baseline so vale alguma coisa se der para PROVAR, a qualquer momento, que
 * ele ainda descreve o banco. Este script e essa prova. Enquanto ele nao passar
 * verde, o baseline nao pode ser marcado como aplicado em lugar nenhum.
 *
 * AS DUAS CAMADAS, E PARA QUE SERVE CADA UMA
 *
 *   camada 1 - DUMP NORMALIZADO (`--mode full`)
 *     Compara o `pg_dump --schema-only` do banco vivo com o `schema.sql`
 *     commitado, ambos passados pelo mesmo normalizador. Pega qualquer
 *     diferenca de DDL: coluna, default, constraint, indice, corpo de funcao,
 *     texto de policy.
 *     VALE PARA: detectar drift do MESMO BANCO FISICO (a branch de onde o
 *     baseline saiu, ou a producao que ela copia).
 *     NAO VALE PARA: um banco restaurado do zero. Ali a ordem de dump muda com
 *     os OIDs novos e a comparacao acusa diferenca sem haver drift.
 *
 *   camada 2 - HASHES DE CATALOGO (`--mode catalog`, tambem incluida em full)
 *     Reexecuta as mesmas consultas de catalogo do snapshot, todas com ORDER BY
 *     explicito sobre colunas textuais (nunca sobre oid), e compara os sha256
 *     dos TSVs e as contagens contra o `manifest.json`.
 *     VALE PARA: qualquer banco, inclusive um restaurado do zero — e a UNICA
 *     camada valida nesse caso, porque nao depende de OID.
 *     NAO VALE PARA: pegar o que as consultas nao olham (ex.: um indice novo).
 *
 * Ou seja: as duas se cobrem. Rode `full` contra a branch original; rode
 * `catalog` contra qualquer restore.
 *
 * O PROBLEMA DO HASH NAO REPRODUZIVEL — a razao de existir o normalizador
 *
 * `manifest.schema_sha256` NAO e reproduzivel executando `pg_dump | sha256sum`.
 * Desde a 17.6 (mitigacao do CVE-2025-8714) o pg_dump emite um par
 * `\restrict <token>` / `\unrestrict <token>` com token ALEATORIO A CADA
 * EXECUCAO. Confira em packages/db/baselines/2026-08-11/schema.sql, linhas 5 e
 * 23885: o token esta la.
 *
 * Um verificador ingenuo que faca `pg_dump | sha256sum` e compare com o
 * manifesto falha 100% das vezes — INCLUSIVE COM O BANCO INTACTO. Um gate que
 * sempre falha e desligado em uma semana, e ai o baseline deixa de ser
 * verificado. Por isso a comparacao de dump acontece sobre a forma normalizada,
 * e `schema_sha256` fica valendo so para o que ele de fato prova: a integridade
 * do arquivo commitado em repouso.
 *
 * MODOS
 *
 *   --mode offline   nao conecta em nada. Confere a integridade do baseline
 *                    commitado e roda o autoteste do normalizador. Serve para
 *                    rodar em todo PR.
 *   --mode catalog   offline + camada 2. Use contra banco restaurado.
 *   --mode full      offline + camada 2 + camada 1. Padrao.
 *
 * CODIGOS DE SAIDA (a distincao importa — ver secao FALHA RUIDOSA)
 *
 *   0  paridade confirmada
 *   1  divergencia real encontrada (drift)
 *   2  o verificador NAO PODE CONCLUIR (crash, dump truncado, saida vazia,
 *      config errada). Nunca e sucesso, e nunca deve ser confundido com 1.
 *
 * FALHA RUIDOSA
 *
 * `scripts/typecheck-ratchet.mjs` ja teve exatamente este bug: o `tsc` morria
 * por falta de heap, nao emitia nenhuma linha de erro, e o script lia isso como
 * "zero erros" — um crash virava aprovacao. Aqui o equivalente seria:
 *   - pg_dump morrer no meio e o dump truncado bater com... nada, ou pior,
 *     normalizar para algo curto;
 *   - o psql devolver TSV vazio e o sha do vazio virar "igual" ao esperado se
 *     alguem tivesse gerado o manifesto com o mesmo vazio;
 *   - qualquer excecao nao tratada escapar com exit code 0.
 * Contramedidas: todo comando externo tem exit status conferido; todo artefato
 * tem piso de tamanho e marcador de completude; a saida vazia e tratada como
 * exit 2 antes de qualquer comparacao; e o topo do arquivo instala handlers que
 * transformam qualquer excecao/rejeicao em exit 2.
 *
 * SEGREDO
 *
 * `DATABASE_URL` vem SOMENTE do ambiente. Passar connection string em argv e
 * recusado (argv vaza em `ps`, em log de CI e no histórico do shell). Alem
 * disso, `process.stdout.write`/`process.stderr.write` sao interceptados por um
 * redator que apaga a URL e cada uma de suas partes (host, usuario, senha,
 * banco) de TUDO que sair — inclusive de mensagem de erro vinda do driver, que
 * costuma ecoar a conninfo inteira.
 *
 * NAO LE DADO. Somente catalogo (pg_catalog / pg_policies) e contagens de
 * catalogo. Nenhuma linha de tabela de aplicacao e lida em nenhum modo.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const BASELINE_PADRAO = join(AQUI, '..', 'baselines', '2026-08-11');

export const SAIDA_OK = 0;
export const SAIDA_DIVERGENCIA = 1;
export const SAIDA_INCONCLUSIVO = 2;

// Pisos de sanidade. Servem para que um artefato truncado ou vazio nunca chegue
// a fase de comparacao. Sao propositalmente muito abaixo do real (o dump de
// 2026-08-11 tem ~23.9k linhas e ~800KB) — sao detector de catastrofe, nao
// catraca de tamanho.
const MIN_BYTES_DUMP = 4096;
const MIN_LINHAS_NORMALIZADAS = 100;
const MARCADOR_FINAL_DUMP = 'PostgreSQL database dump complete';

// ---------------------------------------------------------------------------
// Redator de segredos
// ---------------------------------------------------------------------------

// Palavras genericas demais para serem redigidas: se o banco se chamar
// "postgres", apagar toda ocorrencia de "postgres" destroi a saida inteira
// ("PostgreSQL", "pg_dump (PostgreSQL)"...) sem proteger nada, porque o nome
// nao identifica ninguem.
const GENERICAS = new Set(['postgres', 'postgresql', 'public', 'template1', 'main', 'db']);

export function criarRedator(url) {
  const pedacos = new Set();

  const adicionar = (valor) => {
    if (typeof valor !== 'string') return;
    const v = valor.trim();
    if (v.length < 4) return; // curto demais: redigir "db" quebraria tudo
    if (GENERICAS.has(v.toLowerCase())) return;
    pedacos.add(v);
    try {
      const decodificado = decodeURIComponent(v);
      if (decodificado !== v && decodificado.length >= 4) pedacos.add(decodificado);
    } catch {
      // percent-encoding invalido: a forma crua ja foi adicionada
    }
  };

  if (url) {
    adicionar(url);
    adicionar(url.split('?')[0]);
    try {
      const u = new URL(url);
      adicionar(u.password);
      adicionar(u.username);
      adicionar(u.host);
      adicionar(u.hostname);
      adicionar(u.pathname.replace(/^\//, ''));
      if (u.username || u.password) adicionar(`${u.username}:${u.password}@${u.host}`);
    } catch {
      // URL malformada: a string inteira ja esta na lista de pedacos
    }
  }

  // Mais longo primeiro: senao apagar o host isolado deixaria a URL inteira
  // parcialmente legivel e o pedaco maior nunca casaria.
  const ordenados = [...pedacos].sort((a, b) => b.length - a.length);

  return function redigir(texto) {
    let saida = String(texto);
    for (const p of ordenados) saida = saida.split(p).join('[REDIGIDO]');
    // Rede de seguranca: qualquer conninfo que apareca por outro caminho (uma
    // URL de outra variavel de ambiente, um exemplo ecoado pelo driver).
    saida = saida.replace(/\b(?:postgres|postgresql):\/\/\S+/gi, '[REDIGIDO]');
    saida = saida.replace(/\bpassword=[^\s&'"]+/gi, 'password=[REDIGIDO]');
    return saida;
  };
}

let redigir = criarRedator(null);

// Intercepta a escrita nos dois descritores. Assim nao existe caminho de saida
// que escape do redator: nem console.log distraido, nem stack trace de excecao,
// nem stderr repassado de um processo filho.
function instalarRedator(url) {
  redigir = criarRedator(url);
  for (const fluxo of [process.stdout, process.stderr]) {
    if (fluxo.__redatorInstalado) continue;
    const original = fluxo.write.bind(fluxo);
    fluxo.write = (pedaco, ...resto) =>
      original(typeof pedaco === 'string' ? redigir(pedaco) : pedaco, ...resto);
    fluxo.__redatorInstalado = true;
  }
}

// ---------------------------------------------------------------------------
// Normalizacao do dump
// ---------------------------------------------------------------------------

/**
 * Normaliza um dump `pg_dump --schema-only` para uma forma comparavel entre
 * execucoes. Cada regra existe por um motivo concreto:
 *
 *  R1. Descartar `\restrict <token>` e `\unrestrict <token>`.
 *      MOTIVO: pg_dump >= 17.6 gera um token ALEATORIO por execucao (mitigacao
 *      do CVE-2025-8714, que permitia injecao via nome de objeto hostil). Sem
 *      esta regra o hash nunca bate — nem contra o proprio banco, intacto,
 *      dois segundos depois. E a regra que justifica o script inteiro.
 *
 *  R2. Descartar `-- Dumped from database version ...`.
 *      MOTIVO: e a versao do SERVIDOR. O Neon aplica patch de Postgres sem
 *      aviso (17.10 -> 17.11); isso mudaria o hash sem uma linha de DDL ter
 *      mudado. A versao continua sendo conferida a parte, contra
 *      `manifest.postgres_version`, como informacao — nao como hash.
 *
 *  R3. Descartar `-- Dumped by pg_dump version ...`.
 *      MOTIVO: e a versao/empacotamento do CLIENTE, e inclui a distro
 *      ("17.10 (Ubuntu 17.10-1.pgdg24.04+1)"). O runner do CI e a maquina de
 *      quem roda local jamais coincidem nessa string.
 *
 *  R4. Descartar linhas que sao SO comentario (`--`), em nivel de topo.
 *      MOTIVO: o pg_dump embute um cabecalho de tres linhas antes de cada
 *      objeto ("-- Name: x; Type: TABLE; Schema: public; Owner: -"). Sao
 *      decoracao derivada do proprio DDL que vem logo abaixo, e mudam de forma
 *      com dono/ordem sem que o schema mude. Nada de DDL vive nelas.
 *
 *  R5. Descartar linhas vazias/so-espaco, em nivel de topo.
 *      MOTIVO: a quantidade de linhas em branco entre blocos varia por secao, e
 *      depois da R4 sobrariam sequencias de brancos de tamanho variavel.
 *
 *  R6. Trim de whitespace nas bordas das linhas de topo restantes.
 *      MOTIVO: espaco a direita e invisivel, nao muda semantica, e diferentes
 *      versoes de pg_dump o emitem de formas diferentes.
 *
 * LIMITE DELIBERADO: R4/R5/R6 valem SOMENTE fora de literal dollar-quoted
 * (`$$ ... $$`, `$tag$ ... $tag$`). Dentro do corpo de uma funcao, um comentario
 * `--` e uma linha em branco FAZEM PARTE do texto armazenado em `prosrc`;
 * descarta-los faria duas funcoes diferentes hashearem igual, ou seja, drift
 * invisivel — exatamente o que este verificador precisa impedir. Dentro de
 * dollar-quote as linhas passam intactas.
 *
 * O rastreador de dollar-quote ignora literais entre aspas simples, entao um
 * `$$` dentro de uma string poderia dessincronizar. Se isso acontecer, o dump
 * termina "dentro" de um dollar-quote aberto e o resultado e reportado como
 * inconclusivo (exit 2), nunca como igual.
 */
export function normalizarDump(texto) {
  const linhas = String(texto).split('\n');
  const saida = [];
  const diag = {
    restrictDescartadas: 0,
    versaoDescartadas: 0,
    comentarioDescartadas: 0,
    vaziaDescartadas: 0,
    linhasEmDollarQuote: 0,
    tokensRestrict: [],
    tokensUnrestrict: [],
  };

  let tagAberta = null;
  const reDollar = /\$([A-Za-z_][A-Za-z0-9_]*)?\$/g;

  for (const bruta of linhas) {
    if (tagAberta === null) {
      const t = bruta.trim();

      // R1
      const mRestrict = /^\\(un)?restrict\s+(\S+)\s*$/.exec(t);
      if (mRestrict) {
        diag.restrictDescartadas += 1;
        (mRestrict[1] ? diag.tokensUnrestrict : diag.tokensRestrict).push(mRestrict[2]);
        continue;
      }
      // R2 / R3
      if (/^--\s*Dumped (from database|by pg_dump) version\b/.test(t)) {
        diag.versaoDescartadas += 1;
        continue;
      }
      // R5
      if (t === '') {
        diag.vaziaDescartadas += 1;
        continue;
      }
      // R4
      if (t.startsWith('--')) {
        diag.comentarioDescartadas += 1;
        continue;
      }
      // R6
      saida.push(t);
    } else {
      diag.linhasEmDollarQuote += 1;
      saida.push(bruta);
    }

    // Atualiza o estado de dollar-quote com a linha BRUTA (o trim nao muda
    // delimitadores, mas a linha bruta e a fonte da verdade).
    reDollar.lastIndex = 0;
    let m;
    while ((m = reDollar.exec(bruta)) !== null) {
      const tag = m[0];
      if (tagAberta === null) tagAberta = tag;
      else if (tagAberta === tag) tagAberta = null;
    }
  }

  diag.dollarQuoteAbertoNoFim = tagAberta;
  return { linhas: saida, texto: `${saida.join('\n')}\n`, diag };
}

export function sha256(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

/**
 * Procura sinais de dump incompleto ANTES de comparar qualquer hash. Um dump
 * truncado que passasse adiante viraria "divergencia" (exit 1, culpando o
 * banco) ou, no pior caso, um falso igual.
 */
export function inspecionarDump(texto, { origem }) {
  const problemas = [];
  const bytes = Buffer.byteLength(texto ?? '', 'utf8');

  if (!texto || bytes === 0) {
    problemas.push(
      `${origem}: saida vazia (0 byte) — isto nao e "schema vazio", e falha de coleta`
    );
    return { problemas, bytes };
  }
  if (bytes < MIN_BYTES_DUMP) {
    problemas.push(
      `${origem}: ${bytes} bytes, abaixo do piso de ${MIN_BYTES_DUMP} — dump truncado`
    );
  }
  if (!texto.includes(MARCADOR_FINAL_DUMP)) {
    problemas.push(
      `${origem}: falta o marcador final "${MARCADOR_FINAL_DUMP}" — pg_dump nao chegou ao fim`
    );
  }

  const { linhas, diag } = normalizarDump(texto);

  if (diag.dollarQuoteAbertoNoFim !== null) {
    problemas.push(
      `${origem}: terminou dentro de um literal dollar-quoted aberto (${diag.dollarQuoteAbertoNoFim}) — dump truncado ou normalizador dessincronizado`
    );
  }
  if (diag.tokensRestrict.length !== diag.tokensUnrestrict.length) {
    problemas.push(
      `${origem}: ${diag.tokensRestrict.length} \\restrict para ${diag.tokensUnrestrict.length} \\unrestrict — par incompleto, dump truncado`
    );
  }
  if (linhas.length < MIN_LINHAS_NORMALIZADAS) {
    problemas.push(
      `${origem}: apenas ${linhas.length} linhas apos normalizacao (piso ${MIN_LINHAS_NORMALIZADAS}) — dump vazio ou truncado`
    );
  }

  return { problemas, bytes, linhas: linhas.length, diag };
}

// ---------------------------------------------------------------------------
// Consultas de catalogo
// ---------------------------------------------------------------------------

// ATENCAO: estas consultas precisam ser BYTE-EQUIVALENTES (a menos de espaco em
// branco) as de `.github/workflows/schema-baseline-snapshot.yml`. Se divergirem,
// os TSVs mudam de forma e o hash do manifesto nunca mais bate, sem drift
// nenhum. Existe um teste que compara as duas fontes justamente para isso.
//
// Todo ORDER BY e sobre coluna textual. Nunca sobre oid: OID muda em restore, e
// a camada 2 precisa valer para banco restaurado do zero.
export const CONSULTAS = {
  catalog: `
              SELECT c.relkind, n.nspname, c.relname, c.relrowsecurity,
                c.relforcerowsecurity, coalesce(array_to_string(c.relacl, ','), '')
              FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
              WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'S')
              ORDER BY c.relkind, c.relname;
            `,
  policies: `
              SELECT schemaname, tablename, policyname, permissive, roles,
                cmd, coalesce(qual, ''), coalesce(with_check, '')
              FROM pg_policies WHERE schemaname = 'public'
              ORDER BY tablename, policyname;
            `,
  functions: `
              SELECT p.oid::regprocedure::text, pg_get_functiondef(p.oid)
              FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.prokind = 'f'
              ORDER BY p.oid::regprocedure::text;
            `,
};

export const CONSULTA_CONTAGENS = `
            SELECT json_build_object(
              'postgres_version', current_setting('server_version'),
              'extensions', (SELECT coalesce(json_agg(extname || '=' || extversion ORDER BY extname), '[]'::json) FROM pg_extension),
              'roles', (SELECT coalesce(json_agg(rolname ORDER BY rolname), '[]'::json) FROM pg_roles WHERE rolname IN ('app_migration', 'app_runtime', 'authenticated')),
              'public_table_count', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'),
              'rls_enabled_count', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity),
              'rls_forced_count', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relforcerowsecurity),
              'policy_count', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public'),
              'function_count', (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.prokind = 'f')
            );`;

// ---------------------------------------------------------------------------
// Conexao: a URL nunca vira argumento
// ---------------------------------------------------------------------------

// Parametros de query string que sabemos mapear para variavel de ambiente do
// libpq. Um parametro desconhecido e ERRO, nao algo a ignorar: ignorar mudaria
// silenciosamente como a conexao e feita (ex.: `options=endpoint=...`), e um
// verificador que conecta em outro lugar do que pensa nao verifica nada.
const PARAMS_LIBPQ = {
  sslmode: 'PGSSLMODE',
  channel_binding: 'PGCHANNELBINDING',
  options: 'PGOPTIONS',
  application_name: 'PGAPPNAME',
  connect_timeout: 'PGCONNECT_TIMEOUT',
  sslrootcert: 'PGSSLROOTCERT',
  target_session_attrs: 'PGTARGETSESSIONATTRS',
};

/**
 * Converte a DATABASE_URL em variaveis de ambiente do libpq. Motivo de nao
 * passar a URL para o psql/pg_dump como argumento: argv e legivel por qualquer
 * processo da maquina (`ps aux`), aparece em log de CI e em `set -x`. Como
 * env do filho, a credencial fica fora de argv.
 */
export function ambienteDeConexao(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new ErroInconclusivo('DATABASE_URL nao e uma URL valida');
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) {
    throw new ErroInconclusivo(`DATABASE_URL com esquema inesperado: ${u.protocol}`);
  }

  const env = { PGCONNECT_TIMEOUT: '20' };
  if (u.hostname) env.PGHOST = decodeURIComponent(u.hostname);
  if (u.port) env.PGPORT = u.port;
  if (u.username) env.PGUSER = decodeURIComponent(u.username);
  if (u.password) env.PGPASSWORD = decodeURIComponent(u.password);
  const banco = u.pathname.replace(/^\//, '');
  if (banco) env.PGDATABASE = decodeURIComponent(banco);

  const desconhecidos = [];
  for (const [chave, valor] of u.searchParams) {
    const alvo = PARAMS_LIBPQ[chave];
    if (!alvo) {
      desconhecidos.push(chave);
      continue;
    }
    env[alvo] = valor;
  }
  if (desconhecidos.length) {
    throw new ErroInconclusivo(
      `DATABASE_URL tem parametros que este script nao sabe traduzir para env do libpq: ${desconhecidos.join(', ')}.\n` +
        '  Remova-os ou adicione o mapeamento em PARAMS_LIBPQ. Ignorar mudaria a conexao em silencio.'
    );
  }
  return env;
}

class ErroInconclusivo extends Error {}

function rodar(comando, args, { env, entrada } = {}) {
  const r = spawnSync(comando, args, {
    env: { ...process.env, ...env },
    input: entrada,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    shell: false,
  });
  if (r.error) {
    throw new ErroInconclusivo(`falha ao executar ${comando}: ${r.error.message}`);
  }
  if (r.status !== 0) {
    const stderr = (r.stderr ?? '').trim().split('\n').slice(-8).join('\n');
    throw new ErroInconclusivo(
      `${comando} terminou com exit=${r.status ?? r.signal}.\n${stderr || '(sem stderr)'}`
    );
  }
  return r.stdout ?? '';
}

function psql(sql, env) {
  return rodar(
    'psql',
    ['--no-psqlrc', '--tuples-only', '--no-align', '--field-separator', '\t', '--command', sql],
    { env }
  );
}

// ---------------------------------------------------------------------------
// Verificacoes
// ---------------------------------------------------------------------------

function lerBaseline(dir) {
  const caminhoManifesto = join(dir, 'manifest.json');
  const caminhoSchema = join(dir, 'schema.sql');
  const caminhoSha = join(dir, 'schema.sha256');

  for (const c of [caminhoManifesto, caminhoSchema, caminhoSha]) {
    if (!existsSync(c)) throw new ErroInconclusivo(`baseline incompleto: falta ${c}`);
  }

  let manifesto;
  try {
    manifesto = JSON.parse(readFileSync(caminhoManifesto, 'utf8'));
  } catch (e) {
    throw new ErroInconclusivo(`manifest.json ilegivel: ${e.message}`);
  }

  const obrigatorios = [
    'public_table_count',
    'rls_enabled_count',
    'rls_forced_count',
    'policy_count',
    'function_count',
    'schema_sha256',
    'catalog_sha256',
    'policies_sha256',
    'functions_sha256',
  ];
  const faltando = obrigatorios.filter((k) => manifesto[k] === undefined || manifesto[k] === null);
  if (faltando.length) {
    throw new ErroInconclusivo(`manifest.json sem os campos: ${faltando.join(', ')}`);
  }

  return {
    dir,
    manifesto,
    caminhoSchema,
    caminhoSha,
    schema: readFileSync(caminhoSchema, 'utf8'),
    shaArquivo: readFileSync(caminhoSha, 'utf8'),
  };
}

/** Camada 0: o artefato commitado ainda e o que diz ser? */
function verificarIntegridadeCommitada(base, achados) {
  const shaCru = sha256(base.schema);
  const shaEsperadoNoArquivo = base.shaArquivo.trim().split(/\s+/)[0];

  achados.push({
    nome: 'schema.sql vs schema.sha256',
    esperado: shaEsperadoNoArquivo,
    obtido: shaCru,
    ok: shaCru === shaEsperadoNoArquivo,
    camada: 'integridade',
  });
  achados.push({
    nome: 'schema.sql vs manifest.schema_sha256',
    esperado: base.manifesto.schema_sha256,
    obtido: shaCru,
    ok: shaCru === base.manifesto.schema_sha256,
    camada: 'integridade',
  });

  const inspecao = inspecionarDump(base.schema, { origem: 'schema.sql commitado' });
  if (inspecao.problemas.length) {
    throw new ErroInconclusivo(
      `o baseline commitado nao passa na inspecao de completude:\n  - ${inspecao.problemas.join('\n  - ')}`
    );
  }

  const normalizado = normalizarDump(base.schema);
  const shaNormalizado = sha256(normalizado.texto);

  // Prova viva de que R1 e necessaria: se o token aleatorio ainda estivesse na
  // forma normalizada, nenhuma comparacao entre execucoes teria valor.
  if (/\\(un)?restrict\s/.test(normalizado.texto)) {
    throw new ErroInconclusivo(
      'a forma normalizada ainda contem \\restrict — a regra R1 nao funcionou'
    );
  }
  if (normalizado.diag.tokensRestrict.length === 0) {
    console.log(
      '  nota: este baseline nao tem par \\restrict (pg_dump < 17.6). A regra R1 fica inerte, sem efeito colateral.'
    );
  }

  const caminhoShaNorm = join(base.dir, 'schema.normalized.sha256');
  if (existsSync(caminhoShaNorm)) {
    const esperado = readFileSync(caminhoShaNorm, 'utf8').trim().split(/\s+/)[0];
    achados.push({
      nome: 'forma normalizada vs schema.normalized.sha256',
      esperado,
      obtido: shaNormalizado,
      ok: esperado === shaNormalizado,
      camada: 'integridade',
    });
  }

  return { shaCru, shaNormalizado, normalizado, linhas: normalizado.linhas.length };
}

/** Autoteste do normalizador: roda sempre, inclusive offline. */
function autotesteNormalizador() {
  const molde = (token) =>
    [
      '--',
      '-- PostgreSQL database dump',
      '--',
      '',
      `\\restrict ${token}`,
      '',
      '-- Dumped from database version 17.10 (29ad1b7)',
      `-- Dumped by pg_dump version 17.10 (Ubuntu ${token})`,
      '',
      'CREATE TABLE public.t (id integer);   ',
      '',
      'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $$',
      'BEGIN',
      '  -- comentario dentro do corpo: NAO pode ser descartado',
      '',
      '  RETURN;',
      'END;',
      '$$;',
      '',
      '--',
      '-- PostgreSQL database dump complete',
      '--',
      '',
      `\\unrestrict ${token}`,
      '',
    ].join('\n');

  const a = normalizarDump(molde('TOKEN_ALEATORIO_A'));
  const b = normalizarDump(molde('TOKEN_ALEATORIO_B'));

  const falhas = [];
  if (sha256(a.texto) !== sha256(b.texto)) {
    falhas.push(
      'dois dumps identicos com tokens \\restrict diferentes nao normalizaram para o mesmo hash'
    );
  }
  if (!a.texto.includes('-- comentario dentro do corpo')) {
    falhas.push(
      'comentario dentro de dollar-quote foi descartado (drift em corpo de funcao ficaria invisivel)'
    );
  }
  if (a.texto.includes('Dumped by pg_dump version')) falhas.push('R3 nao aplicada');
  if (a.diag.dollarQuoteAbertoNoFim !== null)
    falhas.push('rastreador de dollar-quote terminou desbalanceado');

  if (falhas.length) {
    throw new ErroInconclusivo(`autoteste do normalizador falhou:\n  - ${falhas.join('\n  - ')}`);
  }
}

function verificarVersaoPgDump(manifesto) {
  const saida = rodar('pg_dump', ['--version']);
  const m = /(\d+)\.(\d+)/.exec(saida);
  if (!m) throw new ErroInconclusivo(`nao consegui ler a versao do pg_dump: ${saida.trim()}`);
  const maiorCliente = Number(m[1]);
  const maiorManifesto = Number(/(\d+)/.exec(String(manifesto.postgres_version ?? ''))?.[1] ?? 0);
  if (maiorManifesto && maiorCliente !== maiorManifesto) {
    throw new ErroInconclusivo(
      `pg_dump major ${maiorCliente} != major ${maiorManifesto} do baseline. Dumps de majors diferentes divergem em formatacao, ` +
        'entao a camada 1 nao pode concluir nada. Instale o cliente certo ou rode --mode catalog.'
    );
  }
  return saida.trim();
}

/** Camada 2 — independente de OID. */
function verificarCatalogo(base, env, achados) {
  const bruto = psql(CONSULTA_CONTAGENS, env).trim();
  if (!bruto) {
    throw new ErroInconclusivo(
      "a consulta de contagens devolveu saida vazia. Isto nao e 'zero tabelas': e falha de coleta."
    );
  }
  let vivo;
  try {
    vivo = JSON.parse(bruto);
  } catch (e) {
    throw new ErroInconclusivo(`resposta de contagens nao e JSON: ${e.message}`);
  }

  for (const chave of [
    'public_table_count',
    'rls_enabled_count',
    'rls_forced_count',
    'policy_count',
    'function_count',
  ]) {
    achados.push({
      nome: chave,
      esperado: base.manifesto[chave],
      obtido: vivo[chave],
      ok: Number(vivo[chave]) === Number(base.manifesto[chave]),
      camada: 'catalogo',
    });
  }

  const listas = { extensions: 'extensions', roles: 'roles' };
  for (const chave of Object.keys(listas)) {
    const esperado = [...(base.manifesto[chave] ?? [])].sort();
    const obtido = [...(vivo[chave] ?? [])].sort();
    achados.push({
      nome: chave,
      esperado: esperado.join(', '),
      obtido: obtido.join(', '),
      ok: JSON.stringify(esperado) === JSON.stringify(obtido),
      camada: 'catalogo',
    });
  }

  // Versao do servidor e informativa: patch do Neon muda a string sem mudar o
  // schema, e a R2 justamente tira isso do hash. Registrar, nao reprovar.
  if (String(vivo.postgres_version) !== String(base.manifesto.postgres_version)) {
    console.log(
      `  nota: versao do servidor mudou (${base.manifesto.postgres_version} -> ${vivo.postgres_version}). Informativo; nao reprova.`
    );
  }

  for (const [nome, sql] of Object.entries(CONSULTAS)) {
    const tsv = psql(sql, env);
    const linhas = tsv.split('\n').filter((l) => l !== '').length;
    if (linhas === 0) {
      throw new ErroInconclusivo(
        `a consulta '${nome}' devolveu 0 linha. O sha256 do vazio nunca deve ser comparado — isto e falha de coleta, nao paridade.`
      );
    }
    const esperado = base.manifesto[`${nome}_sha256`];
    achados.push({
      nome: `${nome}.tsv sha256 (${linhas} linhas)`,
      esperado,
      obtido: sha256(tsv),
      ok: sha256(tsv) === esperado,
      camada: 'catalogo',
    });
  }
}

/** Camada 1 — mesmo banco fisico. */
function verificarDump(base, env, integridade, achados) {
  const versao = verificarVersaoPgDump(base.manifesto);
  console.log(`  cliente: ${versao}`);

  const dump = rodar('pg_dump', ['--schema-only', '--no-owner', '--no-privileges'], { env });
  const inspecao = inspecionarDump(dump, { origem: 'pg_dump ao vivo' });
  if (inspecao.problemas.length) {
    throw new ErroInconclusivo(
      `o dump coletado nao passa na inspecao de completude:\n  - ${inspecao.problemas.join('\n  - ')}`
    );
  }

  const normalizado = normalizarDump(dump);
  achados.push({
    nome: `dump normalizado (${normalizado.linhas.length} vs ${integridade.linhas} linhas)`,
    esperado: integridade.shaNormalizado,
    obtido: sha256(normalizado.texto),
    ok: sha256(normalizado.texto) === integridade.shaNormalizado,
    camada: 'dump',
  });

  return normalizado;
}

function diffResumido(esperadoTexto, obtidoTexto, limite = 25) {
  const a = esperadoTexto.split('\n');
  const b = obtidoTexto.split('\n');
  const conjuntoA = new Set(a);
  const conjuntoB = new Set(b);
  const somenteBaseline = a.filter((l) => !conjuntoB.has(l));
  const somenteBanco = b.filter((l) => !conjuntoA.has(l));
  const linhas = [];
  for (const l of somenteBaseline.slice(0, limite)) linhas.push(`  - ${l}`);
  if (somenteBaseline.length > limite) linhas.push(`  - ... (+${somenteBaseline.length - limite})`);
  for (const l of somenteBanco.slice(0, limite)) linhas.push(`  + ${l}`);
  if (somenteBanco.length > limite) linhas.push(`  + ... (+${somenteBanco.length - limite})`);
  return { linhas, totalBaseline: somenteBaseline.length, totalBanco: somenteBanco.length };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function analisarArgv(argv) {
  const opcoes = {
    modo: 'full',
    baseline: BASELINE_PADRAO,
    json: null,
    atualizarNormalizado: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    // Recusa explicita: connection string em argv vaza em `ps`, em log de CI e
    // no historico do shell. A credencial so entra por ambiente.
    if (/^\s*postgres(ql)?:\/\//i.test(arg) || /(^|[?&])password=/i.test(arg)) {
      throw new ErroInconclusivo(
        'recusado: connection string em argv.\n' +
          '  argv e visivel para qualquer processo da maquina e vaza em log de CI.\n' +
          '  Use: DATABASE_URL=... node packages/db/scripts/verify-baseline.mjs'
      );
    }

    if (arg === '--mode') {
      opcoes.modo = argv[++i];
    } else if (arg?.startsWith('--mode=')) {
      opcoes.modo = arg.slice(7);
    } else if (arg === '--baseline') {
      opcoes.baseline = resolve(argv[++i] ?? '');
    } else if (arg?.startsWith('--baseline=')) {
      opcoes.baseline = resolve(arg.slice(11));
    } else if (arg === '--json') {
      opcoes.json = resolve(argv[++i] ?? '');
    } else if (arg?.startsWith('--json=')) {
      opcoes.json = resolve(arg.slice(7));
    } else if (arg === '--update-normalized') {
      opcoes.atualizarNormalizado = true;
    } else if (arg === '--help' || arg === '-h') {
      opcoes.ajuda = true;
    } else {
      throw new ErroInconclusivo(`argumento desconhecido: ${arg}`);
    }
  }

  if (!['full', 'catalog', 'offline'].includes(opcoes.modo)) {
    throw new ErroInconclusivo(`--mode invalido: ${opcoes.modo} (use full, catalog ou offline)`);
  }
  return opcoes;
}

const AJUDA = `
verify-baseline — verificador de paridade do baseline de schema

  DATABASE_URL=... node packages/db/scripts/verify-baseline.mjs [opcoes]

  --mode full|catalog|offline   full (padrao): integridade + catalogo + dump
                                catalog: sem dump — unico valido contra banco
                                         restaurado do zero (OID muda)
                                offline: sem banco, so o artefato commitado
  --baseline <dir>              diretorio do baseline
  --json <arquivo>              grava o relatorio em JSON
  --update-normalized           (re)grava schema.normalized.sha256
  -h, --help

  A connection string vem SOMENTE de DATABASE_URL. Passa-la em argv e recusado.
  Saida: 0 paridade, 1 divergencia, 2 inconclusivo (crash/truncado/config).
`;

function principal(argv) {
  const opcoes = analisarArgv(argv);
  if (opcoes.ajuda) {
    console.log(AJUDA);
    return SAIDA_OK;
  }

  const precisaBanco = opcoes.modo !== 'offline';
  const url = process.env.DATABASE_URL;
  instalarRedator(url);

  if (precisaBanco && !url) {
    throw new ErroInconclusivo(
      'DATABASE_URL nao esta no ambiente. Use --mode offline para verificar so o artefato commitado.'
    );
  }

  const achados = [];
  const base = lerBaseline(opcoes.baseline);

  console.log(`baseline: ${opcoes.baseline}`);
  console.log(`modo:     ${opcoes.modo}`);
  console.log('');

  console.log('[0/2] integridade do artefato commitado + autoteste do normalizador');
  autotesteNormalizador();
  const integridade = verificarIntegridadeCommitada(base, achados);
  console.log(`  sha cru        ${integridade.shaCru}`);
  console.log(`  sha normalizado ${integridade.shaNormalizado}  (${integridade.linhas} linhas)`);

  if (opcoes.atualizarNormalizado) {
    const destino = join(base.dir, 'schema.normalized.sha256');
    writeFileSync(destino, `${integridade.shaNormalizado}  schema.sql (normalizado)\n`);
    console.log(`  gravado: ${destino}`);
  }

  let normalizadoVivo = null;
  if (precisaBanco) {
    const env = ambienteDeConexao(url);

    console.log('');
    console.log('[1/2] catalogo (independente de OID — vale para banco restaurado)');
    verificarCatalogo(base, env, achados);

    if (opcoes.modo === 'full') {
      console.log('');
      console.log('[2/2] dump normalizado (so vale para o MESMO banco fisico)');
      normalizadoVivo = verificarDump(base, env, integridade, achados);
    } else {
      console.log('');
      console.log('[2/2] dump normalizado: PULADO (--mode catalog).');
      console.log('      Correto contra banco restaurado: os OIDs novos mudam a ordem do dump.');
    }
  } else {
    console.log('');
    console.log('[1/2] catalogo: PULADO (--mode offline)');
    console.log('[2/2] dump:     PULADO (--mode offline)');
  }

  console.log('');
  console.log('resultado');
  for (const a of achados) {
    const marca = a.ok ? 'ok  ' : 'FALHA';
    const esperado = String(a.esperado ?? '');
    const obtido = String(a.obtido ?? '');
    console.log(`  ${marca} [${a.camada}] ${a.nome}`);
    if (!a.ok) {
      console.log(`        esperado: ${esperado}`);
      console.log(`        obtido:   ${obtido}`);
    }
  }

  const falhas = achados.filter((a) => !a.ok);

  if (falhas.length && normalizadoVivo) {
    const d = diffResumido(integridade.normalizado.texto, normalizadoVivo.texto);
    if (d.linhas.length) {
      console.log('');
      console.log(
        `diferencas de DDL (- baseline / + banco; ${d.totalBaseline}/${d.totalBanco} linhas):`
      );
      for (const l of d.linhas) console.log(l);
    }
  }

  if (opcoes.json) {
    writeFileSync(
      opcoes.json,
      `${JSON.stringify(
        {
          modo: opcoes.modo,
          baseline: opcoes.baseline,
          verificadoEm: new Date().toISOString(),
          schemaShaCru: integridade.shaCru,
          schemaShaNormalizado: integridade.shaNormalizado,
          achados,
          divergencias: falhas.length,
        },
        null,
        2
      )}\n`
    );
  }

  console.log('');
  if (falhas.length) {
    console.log(`✘ ${falhas.length} divergencia(s). O baseline NAO descreve este banco.`);
    console.log('  Nao marque o baseline como aplicado e nao destrave o db-guard.');
    return SAIDA_DIVERGENCIA;
  }

  if (opcoes.modo === 'offline') {
    console.log('✔ artefato commitado integro. NAO e prova de paridade com banco nenhum.');
  } else if (opcoes.modo === 'catalog') {
    console.log('✔ paridade de catalogo confirmada (valida inclusive para banco restaurado).');
  } else {
    console.log('✔ paridade confirmada nas duas camadas.');
  }
  return SAIDA_OK;
}

// Qualquer excecao vira exit 2. Nunca 0: crash nao e aprovacao — foi
// exatamente esse o bug do typecheck-ratchet, onde um `tsc` morto por falta de
// heap era lido como "zero erros".
function executar(argv) {
  try {
    return principal(argv);
  } catch (e) {
    if (e instanceof ErroInconclusivo) {
      console.error(`\n✘ INCONCLUSIVO: ${e.message}\n`);
    } else {
      console.error('\n✘ INCONCLUSIVO: o verificador quebrou. Isto NAO e paridade confirmada.');
      console.error(`${e?.stack ?? e}\n`);
    }
    return SAIDA_INCONCLUSIVO;
  }
}

const esteArquivo = fileURLToPath(import.meta.url);
const invocadoDireto = process.argv[1] && resolve(process.argv[1]) === resolve(esteArquivo);

if (invocadoDireto) {
  process.on('uncaughtException', (e) => {
    console.error(`\n✘ INCONCLUSIVO: excecao nao tratada. ${e?.stack ?? e}\n`);
    process.exit(SAIDA_INCONCLUSIVO);
  });
  process.on('unhandledRejection', (e) => {
    console.error(`\n✘ INCONCLUSIVO: rejeicao nao tratada. ${e?.stack ?? e}\n`);
    process.exit(SAIDA_INCONCLUSIVO);
  });
  // `process.exitCode` em vez de `process.exit()`: com stdout ligado a um pipe
  // (todo CI) a escrita e assincrona, e `process.exit()` corta a saida pela
  // metade — inclusive a linha que explica a falha.
  process.exitCode = executar(process.argv.slice(2));
}

export { executar, principal, ErroInconclusivo, BASELINE_PADRAO };
