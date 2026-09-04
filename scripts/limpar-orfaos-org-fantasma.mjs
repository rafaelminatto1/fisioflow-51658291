#!/usr/bin/env node
/**
 * Remove linhas que apontam para uma organizacao inexistente.
 *
 * Encontradas por `scripts/check-orphans.mjs`: 8 tags de WhatsApp e 3
 * protocolos de exercicio da org 04f4477c-7833-4f96-8571-33157940787e, que nao
 * existe. Sao invisiveis ao sistema (o RLS filtra por organizacao).
 *
 * Conferido antes de apagar:
 *   - a organizacao real ja tem as MESMAS 8 tags, com nomes identicos;
 *   - nenhuma tag fantasma esta em uso em `wa_conversation_tags`;
 *   - nenhum exercicio esta ligado aos protocolos fantasma.
 *
 * Roda em transacao: confere a contagem antes do COMMIT e desfaz se algo
 * divergir. Idempotente — rodar de novo nao acha nada.
 *
 * Uso:
 *   PGURL="$(neon connection-string <branch> ...)" node scripts/limpar-orfaos-org-fantasma.mjs
 */
import pg from "pg";

const ALVOS = [
  {
    tabela: "wa_tags",
    esperado: 8,
    where: `NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = t.organization_id)`,
  },
  {
    tabela: "exercise_protocols",
    esperado: 3,
    where: `t.organization_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = t.organization_id)`,
  },
  {
    tabela: "appointment_status_settings",
    esperado: 11,
    where: `NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = t.organization_id)`,
  },
];

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
await client.query("BEGIN");

try {
  let total = 0;

  for (const alvo of ALVOS) {
    const antes = (
      await client.query(`SELECT count(*)::int AS n FROM "${alvo.tabela}" t WHERE ${alvo.where}`)
    ).rows[0].n;

    if (antes === 0) {
      console.log(`${alvo.tabela}: nada a remover`);
      continue;
    }
    if (antes !== alvo.esperado) {
      throw new Error(
        `${alvo.tabela}: esperava ${alvo.esperado} linhas, encontrei ${antes}. ` +
          `Revise antes de apagar — nada foi alterado.`,
      );
    }

    const r = await client.query(`DELETE FROM "${alvo.tabela}" t WHERE ${alvo.where}`);
    const depois = (
      await client.query(`SELECT count(*)::int AS n FROM "${alvo.tabela}" t WHERE ${alvo.where}`)
    ).rows[0].n;
    if (depois !== 0) throw new Error(`${alvo.tabela}: restaram ${depois} linhas`);

    console.log(`${alvo.tabela}: ${r.rowCount} linhas removidas`);
    total += r.rowCount;
  }

  await client.query("COMMIT");
  console.log(`\nOK — ${total} linhas removidas.`);
} catch (e) {
  await client.query("ROLLBACK");
  console.error(`FALHOU, nada foi alterado: ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
