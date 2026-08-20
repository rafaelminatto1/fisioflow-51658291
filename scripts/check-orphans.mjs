#!/usr/bin/env node
/**
 * Procura registro filho vivo cujo pai foi apagado.
 *
 * MOTIVADOR
 * ---------
 * Excluir um atendimento pago deixava a receita em `financial_accounts` para
 * sempre: o DELETE marcava `deleted_at` no atendimento e nao tocava no que ele
 * havia gerado. Cinco lancamentos de dinheiro inexistente ficaram em producao
 * ate um teste E2E olhar o estado depois da limpeza.
 *
 * Os outros verificadores olham ESTRUTURA (coluna existe? enum bate?). Este
 * olha DADO: percorre as chaves estrangeiras e conta, para cada uma, quantas
 * linhas filhas vivas apontam para um pai que sumiu ou foi marcado como
 * deletado.
 *
 * COBERTURA
 * ---------
 * Percorre as FKs declaradas E as referencias logicas (coluna `<tabela>_id` sem
 * constraint). A extensao nao e cosmetica: `financial_accounts` — a tabela do
 * bug que motivou o script — nao tem NENHUMA chave estrangeira. So com as FKs
 * declaradas, este verificador seria cego exatamente onde o defeito estava.
 *
 * Duas categorias:
 *   - orfao          — o pai nao existe mais na tabela (FK logica, sem constraint)
 *   - pai-deletado   — o pai existe mas esta com deleted_at preenchido
 *
 * "pai-deletado" nem sempre e defeito: historico e auditoria costumam
 * sobreviver de proposito ao pai. Por isso o script REPORTA e nao falha por
 * padrao; use --strict em CI depois de revisar e listar as excecoes.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/check-orphans.mjs [--strict]
 */
import pg from "pg";

const ESTRITO = process.argv.includes("--strict");

// Relacoes em que o filho sobreviver ao pai e o comportamento desejado.
// Cada entrada precisa de justificativa: e uma excecao que cega o verificador.
const ESPERADOS = new Set([
  // Trilha de auditoria existe justamente para sobreviver ao que audita.
  "audit_logs.organization_id",
  "note_audit_logs.note_id",
  "note_audit_logs.patient_id",
  "restore_audit_logs.organization_id",
  // Histórico de identidade do contato no WhatsApp.
  "identity_history.contact_id",
  // Versao de pagina de wiki e historico: sobrevive a pagina para permitir
  // restaurar o que foi apagado.
  "wiki_page_versions.page_id",
  // Log de lembrete enviado: registra o que a clinica de fato disparou, mesmo
  // que o agendamento tenha sido cancelado depois.
  "appointment_reminder_log.appointment_id",
  // Excluir paciente e ARQUIVAR de proposito (ver routes/patients.ts: exigencia
  // legal de preservar prontuario). O vinculo com o contato do WhatsApp segue
  // o paciente arquivado; some so no hard delete de admin.
  "whatsapp_contacts.patient_id",
]);

// Tabela de backup e um retrato congelado: por definicao aponta para o que
// existia quando foi tirada. Cobrar integridade dela nao faz sentido.
const PADROES_IGNORADOS = [/^backup_/, /_backup(_|$)/, /^snapshot_/];

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();

// Chaves estrangeiras declaradas.
const { rows: fks } = await client.query(`
  SELECT
    con.conname                                        AS constraint_name,
    filho.relname                                      AS tabela_filho,
    att_filho.attname                                  AS coluna_filho,
    pai.relname                                        AS tabela_pai,
    att_pai.attname                                    AS coluna_pai
  FROM pg_constraint con
  JOIN pg_class filho ON filho.oid = con.conrelid
  JOIN pg_class pai   ON pai.oid = con.confrelid
  JOIN pg_namespace n ON n.oid = filho.relnamespace
  JOIN unnest(con.conkey)  WITH ORDINALITY AS ck(attnum, ord) ON true
  JOIN unnest(con.confkey) WITH ORDINALITY AS pk(attnum, ord) ON pk.ord = ck.ord
  JOIN pg_attribute att_filho ON att_filho.attrelid = con.conrelid  AND att_filho.attnum = ck.attnum
  JOIN pg_attribute att_pai   ON att_pai.attrelid   = con.confrelid AND att_pai.attnum   = pk.attnum
  WHERE con.contype = 'f' AND n.nspname = 'public'
  ORDER BY 2, 3`);

// Todas as colunas, para inferir referencia logica e saber quem tem deleted_at.
const { rows: todasColunas } = await client.query(`
  SELECT table_name, column_name FROM information_schema.columns
   WHERE table_schema = 'public'`);

const tabelas = new Set(todasColunas.map((c) => c.table_name));
const temColunaId = new Set(
  todasColunas.filter((c) => c.column_name === "id").map((c) => c.table_name),
);

/** `patient_id` -> `patients`; `appointment_id` -> `appointments`. */
function tabelaProvavel(coluna) {
  const base = coluna.replace(/_id$/, "");
  for (const candidata of [`${base}s`, base, `${base}es`, base.replace(/y$/, "ies")]) {
    if (tabelas.has(candidata) && temColunaId.has(candidata)) return candidata;
  }
  return null;
}

const declaradas = new Set(fks.map((f) => `${f.tabela_filho}.${f.coluna_filho}`));

for (const c of todasColunas) {
  if (!c.column_name.endsWith("_id")) continue;
  const chave = `${c.table_name}.${c.column_name}`;
  if (declaradas.has(chave)) continue;
  const pai = tabelaProvavel(c.column_name);
  if (!pai || pai === c.table_name) continue;
  declaradas.add(chave);
  fks.push({
    constraint_name: "(referencia logica, sem FK)",
    tabela_filho: c.table_name,
    coluna_filho: c.column_name,
    tabela_pai: pai,
    coluna_pai: "id",
    logica: true,
  });
}

// Quais tabelas tem deleted_at (soft delete).
const { rows: colunas } = await client.query(`
  SELECT table_name, column_name FROM information_schema.columns
   WHERE table_schema = 'public' AND column_name = 'deleted_at'`);
const temSoftDelete = new Set(colunas.map((c) => c.table_name));

const achados = [];
// Ha constraints duplicadas no banco (mesma relacao declarada duas vezes);
// sem isto a mesma relacao apareceria repetida no relatorio.
const vistos = new Set();
const registrar = (a) => {
  const chave = `${a.tipo}|${a.chave}|${a.pai}`;
  if (vistos.has(chave)) return;
  vistos.add(chave);
  achados.push(a);
};

for (const fk of fks) {
  const chave = `${fk.tabela_filho}.${fk.coluna_filho}`;
  if (ESPERADOS.has(chave)) continue;
  if (PADROES_IGNORADOS.some((re) => re.test(fk.tabela_filho))) continue;

  const filhoVivo = temSoftDelete.has(fk.tabela_filho) ? "AND f.deleted_at IS NULL" : "";

  // Referencia inferida pelo nome pode apontar para a tabela errada. Em
  // `evidence_resources.article_id`, por exemplo, `article_id` nao aponta para
  // `articles`: e um id compartilhado com `organization_evidence`, e o conteudo
  // vive em `evidence_articles` por pmid. Antes de acusar, exige que ao menos
  // uma linha case com o pai suposto — se nenhuma casa, o palpite e que esta
  // errado, nao o dado. (Custo: uma relacao 100% orfa passaria batida; o ruido
  // de acusar mapeamento errado e pior.)
  if (fk.logica) {
    const casam = await client
      .query(
        `SELECT count(*)::int AS n
           FROM "${fk.tabela_filho}" f
           JOIN "${fk.tabela_pai}" p ON p."${fk.coluna_pai}" = f."${fk.coluna_filho}"
          LIMIT 1`,
      )
      .then((r) => r.rows[0].n)
      .catch(() => 0);
    if (casam === 0) continue;
  }

  // 1. Pai inexistente.
  const orfaos = await client
    .query(
      `SELECT count(*)::int AS n
         FROM "${fk.tabela_filho}" f
        WHERE f."${fk.coluna_filho}" IS NOT NULL ${filhoVivo}
          AND NOT EXISTS (
            SELECT 1 FROM "${fk.tabela_pai}" p WHERE p."${fk.coluna_pai}" = f."${fk.coluna_filho}"
          )`,
    )
    .then((r) => r.rows[0].n)
    .catch(() => -1);

  if (orfaos > 0) {
    registrar({ tipo: "orfao", chave, pai: fk.tabela_pai, n: orfaos, logica: fk.logica });
  }

  // 2. Pai marcado como deletado.
  if (!temSoftDelete.has(fk.tabela_pai)) continue;

  const paiDeletado = await client
    .query(
      `SELECT count(*)::int AS n
         FROM "${fk.tabela_filho}" f
         JOIN "${fk.tabela_pai}" p ON p."${fk.coluna_pai}" = f."${fk.coluna_filho}"
        WHERE p.deleted_at IS NOT NULL ${filhoVivo}`,
    )
    .then((r) => r.rows[0].n)
    .catch(() => -1);

  if (paiDeletado > 0) {
    registrar({ tipo: "pai-deletado", chave, pai: fk.tabela_pai, n: paiDeletado, logica: fk.logica });
  }
}

await client.end();

console.log(`${fks.length} chaves estrangeiras verificadas.\n`);

if (!achados.length) {
  console.log("OK: nenhum filho vivo com pai apagado.");
  process.exit(0);
}

const porTipo = (t) => achados.filter((a) => a.tipo === t).sort((a, b) => b.n - a.n);

for (const [tipo, titulo] of [
  ["orfao", "Filho vivo cujo pai NAO EXISTE mais"],
  ["pai-deletado", "Filho vivo cujo pai esta com deleted_at"],
]) {
  const lista = porTipo(tipo);
  if (!lista.length) continue;
  console.log(`## ${titulo} (${lista.length} relacoes)`);
  for (const a of lista) {
    const marca = a.logica ? "  (sem FK)" : "";
    console.log(`  ${String(a.n).padStart(7)} linhas — ${a.chave} -> ${a.pai}${marca}`);
  }
  console.log();
}

console.log(
  "Nem todo caso e defeito: auditoria e historico sobrevivem de proposito.\n" +
    "Revise cada relacao e, sendo esperada, liste em ESPERADOS neste script.",
);

process.exit(ESTRITO ? 1 : 0);
