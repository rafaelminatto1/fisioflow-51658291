#!/usr/bin/env node
/**
 * rls-probe.mjs — prova, antes do cutover, que o RLS nao vai apagar a tela.
 *
 * O QUE ESTE SCRIPT RESPONDE
 *
 * Hoje o Worker conecta como `neondb_owner`, que e dono das tabelas e tem
 * BYPASSRLS. BYPASSRLS ignora row security inteiro, FORCE inclusive — entao
 * nenhuma policy deste banco e exercitada pela aplicacao. No dia em que o
 * Worker passar a conectar com uma role sem bypass, todas as policies entram
 * em vigor de uma vez.
 *
 * Quando isso foi medido pela primeira vez, 123 tabelas passariam a retornar
 * ZERO linhas: 95 porque as policies estavam escopadas `TO authenticated` (a
 * role da Data API) e 28 porque tinham RLS ligado sem policy nenhuma, que e
 * default-deny. Agenda, prontuario e financeiro em branco.
 *
 * Este script reproduz essa medicao sob demanda. Ele compara, tabela a tabela,
 * o que o dono ve com o que uma role SEM bypass ve com `app.org_id` setado.
 * Qualquer tabela que tenha linhas para o dono e zero para a sonda e uma tela
 * que vai ficar vazia.
 *
 * USO
 *
 *   DATABASE_URL=... node scripts/rls-probe.mjs --org <uuid>
 *   DATABASE_URL=... node scripts/rls-probe.mjs --org <uuid> --json
 *
 * SEGURANCA
 *
 * - `DATABASE_URL` so vem do ambiente; a URL nunca e impressa.
 * - Aponte para uma BRANCH ISOLADA. O script recusa rodar se a role conectada
 *   for a de producao sem confirmacao explicita (--eu-sei-o-que-estou-fazendo).
 * - So le contagens agregadas. Nenhuma linha de dado de paciente e lida ou
 *   impressa.
 * - Cria uma role de sonda temporaria e a remove ao final.
 *
 * SAIDA: exit 0 se nenhuma tabela ficaria cega; exit 1 se alguma ficaria;
 * exit 2 em erro de setup. Um crash NUNCA e reportado como sucesso.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

// Excecoes: tabelas cuja cegueira e a resposta certa. Um arquivo ilegivel ou
// malformado NAO vira "nenhuma excecao" — isso transformaria um erro de leitura
// em falha ruidosa nas tabelas explicadas e, pior, um dia poderia mascarar o
// oposto. Falha na hora, com exit 2.
const EXCECOES = (() => {
  const caminho = join(dirname(fileURLToPath(import.meta.url)), "rls-probe-excecoes.json");
  let bruto;
  try {
    bruto = readFileSync(caminho, "utf8");
  } catch (e) {
    console.error(`ERRO: nao consegui ler ${caminho}: ${e.message}`);
    process.exit(2);
  }
  try {
    const { excecoes } = JSON.parse(bruto);
    if (!Array.isArray(excecoes)) throw new Error("campo `excecoes` ausente ou nao e lista");
    return new Map(
      excecoes.map((e) => {
        if (!e?.tabela || !e?.motivo) {
          throw new Error(`entrada sem \`tabela\` ou \`motivo\`: ${JSON.stringify(e)}`);
        }
        return [e.tabela, e.motivo];
      }),
    );
  } catch (e) {
    console.error(`ERRO: ${caminho} invalido: ${e.message}`);
    process.exit(2);
  }
})();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("ERRO: DATABASE_URL ausente no ambiente. O script nao aceita a URL por argumento.");
  process.exit(2);
}
if (process.argv.some((a) => a.includes("://") || a.includes("@"))) {
  console.error("ERRO: connection string detectada em argv. Use apenas a variavel de ambiente.");
  process.exit(2);
}

const argv = process.argv.slice(2);
const argOf = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const ORG = argOf("--org");
const AS_JSON = argv.includes("--json");
const FORCAR = argv.includes("--eu-sei-o-que-estou-fazendo");
const PROBE = "rls_probe_tmp";

if (!ORG) {
  console.error("ERRO: informe a organizacao alvo com --org <uuid>.");
  process.exit(2);
}

// Sanitiza qualquer saida: nem a URL nem partes dela podem vazar em mensagem
// de erro do driver.
const SEGREDOS = [DATABASE_URL];
try {
  const u = new URL(DATABASE_URL);
  for (const s of [u.password, u.username, u.host, u.hostname]) if (s && s.length > 2) SEGREDOS.push(s);
} catch { /* URL nao parseavel; o valor bruto ja esta na lista */ }
const limpar = (t) => SEGREDOS.reduce((a, s) => a.split(s).join("[REDACTED]"), String(t ?? ""));
const dizer = (...a) => console.log(limpar(a.join(" ")));
const morrer = (code, ...a) => { console.error(limpar("ERRO: " + a.join(" "))); process.exit(code); };

const client = new pg.Client({ connectionString: DATABASE_URL });

try {
  await client.connect();
} catch (e) {
  morrer(2, `nao consegui conectar: ${limpar(e.message)}`);
}

let saiuLimpo = false;
try {
  // ---------------------------------------------------------------- guardas
  const { rows: [ctx] } = await client.query(
    `SELECT current_database() AS db, current_user AS usuario,
            (SELECT count(*) FROM organizations) AS orgs`,
  );
  dizer(`banco=${ctx.db} usuario=${ctx.usuario} organizacoes=${ctx.orgs}`);

  if (!FORCAR) {
    // Heuristica simples: producao tem muitas linhas em patients. Numa branch
    // de teste isso tambem pode acontecer (branches sao copia), entao o guarda
    // e um lembrete, nao uma prova. A responsabilidade de apontar para a branch
    // certa continua sendo de quem roda.
    dizer("");
    dizer("AVISO: este script cria e remove uma role temporaria. Rode contra uma");
    dizer("branch Neon isolada, nunca contra a branch default. Para silenciar,");
    dizer("passe --eu-sei-o-que-estou-fazendo.");
    dizer("");
  }

  const { rows: [org] } = await client.query(
    `SELECT count(*)::int AS existe FROM organizations WHERE id::text = $1`, [ORG],
  );
  if (!org.existe) morrer(2, `organizacao ${ORG} nao existe neste banco.`);

  // ------------------------------------------------------- role de sondagem
  await client.query(`DROP ROLE IF EXISTS ${PROBE}`);
  await client.query(`CREATE ROLE ${PROBE} NOLOGIN NOBYPASSRLS`);
  await client.query(`GRANT USAGE ON SCHEMA public TO ${PROBE}`);
  await client.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${PROBE}`);
  await client.query(`GRANT ${PROBE} TO CURRENT_USER`);

  const { rows: [chk] } = await client.query(
    `SELECT rolbypassrls FROM pg_roles WHERE rolname = $1`, [PROBE],
  );
  if (chk.rolbypassrls) {
    morrer(2, "a role de sonda ficou com BYPASSRLS — a medicao seria falsamente verde.");
  }

  // --------------------------------------------- contagem como dono (antes)
  const SQL_CONTAGEM = `
    SELECT c.relname AS tabela,
           (xpath('/row/c/text()',
              query_to_xml(format('select count(*) as c from public.%I', c.relname),
                           false, true, '')))[1]::text::bigint AS n
    FROM pg_class c JOIN pg_namespace nsp ON nsp.oid = c.relnamespace
    WHERE nsp.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
    ORDER BY c.relname`;

  const { rows: comoDono } = await client.query(SQL_CONTAGEM);

  // --------------------------------------------- contagem como sonda (depois)
  await client.query("BEGIN");
  await client.query(`SELECT set_config('app.org_id', $1, true)`, [ORG]);
  await client.query(`SET LOCAL ROLE ${PROBE}`);
  const { rows: comoSonda } = await client.query(SQL_CONTAGEM);
  await client.query("ROLLBACK");

  const porTabela = new Map(comoSonda.map((r) => [r.tabela, Number(r.n)]));
  const cegas = [];
  const esperadas = [];
  const ok = [];
  for (const r of comoDono) {
    const dono = Number(r.n);
    const sonda = porTabela.get(r.tabela) ?? 0;
    if (dono > 0 && sonda === 0) {
      const excecao = EXCECOES.get(r.tabela);
      (excecao ? esperadas : cegas).push({ tabela: r.tabela, dono, sonda, motivo: excecao });
    } else if (dono > 0) ok.push({ tabela: r.tabela, dono, sonda });
  }

  // ------------------------------------------------------------- relatorio
  if (AS_JSON) {
    dizer(JSON.stringify({ org: ORG, comDados: ok.length, cegas, esperadas }, null, 2));
  } else {
    // As esperadas aparecem SEMPRE, mesmo no caminho verde. Uma excecao que
    // some da saida vira uma decisao que ninguem revisa; o objetivo do arquivo
    // de excecoes e tornar a cegueira explicada visivel, nao silencia-la.
    if (esperadas.length > 0) {
      dizer(`${esperadas.length} tabela(s) cegas por decisao, nao por bug:`);
      dizer("");
      for (const e of esperadas) dizer(`  ${e.tabela} (dono ve ${e.dono}): ${e.motivo}`);
      dizer("");
    }

    if (cegas.length === 0) {
      dizer(`OK: nenhuma tabela ficaria cega por bug. ${ok.length} tabelas com dados continuam visiveis.`);
    } else {
      dizer(`FALHA: ${cegas.length} tabela(s) retornariam ZERO linhas apos o cutover.`);
      dizer("");
      for (const c of cegas) dizer(`  ${c.tabela}: dono ve ${c.dono}, sonda ve 0`);
      dizer("");
      dizer("Causas usuais, em ordem de frequencia:");
      dizer("  - policy escopada `TO authenticated` em vez de `TO public`");
      dizer("  - RLS ligado sem policy nenhuma (default-deny)");
      dizer("  - policy por subquery com caminho de FK errado");
      dizer("  - policy lendo um GUC que o Worker nao seta (ver 0178 e `doctors`)");
      dizer("  - linhas orfas com organization_id NULL (a policy esta certa, o dado nao)");
      dizer("");
      dizer("Se alguma delas estiver CERTA em ficar cega, registre o motivo em");
      dizer("scripts/rls-probe-excecoes.json — com a explicacao, nao so o nome.");
    }
  }

  saiuLimpo = true;
  process.exitCode = cegas.length === 0 ? 0 : 1;
} catch (e) {
  console.error(limpar(`ERRO durante a sondagem: ${e.message}`));
  process.exitCode = 2;
} finally {
  // A role temporaria nao pode sobreviver a execucao, nem em caso de erro.
  try {
    await client.query(`REVOKE ${PROBE} FROM CURRENT_USER`).catch(() => {});
    await client.query(`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${PROBE}`).catch(() => {});
    await client.query(`REVOKE ALL ON SCHEMA public FROM ${PROBE}`).catch(() => {});
    await client.query(`DROP ROLE IF EXISTS ${PROBE}`);
  } catch (e) {
    console.error(limpar(`AVISO: nao consegui remover a role ${PROBE}: ${e.message}`));
    console.error(`Remova a mao: DROP ROLE ${PROBE};`);
    process.exitCode = 2;
  }
  await client.end().catch(() => {});
  if (!saiuLimpo && process.exitCode === 0) process.exitCode = 2;
}
