#!/usr/bin/env node
/**
 * Trava de seguranca para drizzle-kit migrate/generate.
 *
 * Por que isto existe:
 *
 * O schema de producao (343 tabelas, 371 policies) NAO foi construido pelas
 * migrations deste repo. Ele veio de `db:push` inicial + ~130 migrations SQL
 * aplicadas a mao + drift. Nenhuma das cinco pastas de migration descreve o
 * caminho que o banco realmente percorreu, e `schema_migration_ledger` tem
 * 2 linhas para ~130 migrations.
 *
 * Consequencia pratica de cada comando, hoje:
 *
 *   db:migrate  -> `drizzle.__drizzle_migrations` esta vazia para esta pasta,
 *                  entao o migrator tentaria aplicar as 14 migrations do
 *                  journal contra um banco que ja tem tudo. Inclui
 *                  DROP POLICY / CREATE POLICY, ou seja, reescrita de RLS em
 *                  producao. O journal ainda por cima esta inconsistente: 16
 *                  arquivos .sql para 14 entradas.
 *
 *   db:generate -> o schema Drizzle modela 147 das 343 tabelas (43%). Com
 *                  `strict: true` no drizzle.config.ts, o diff geraria uma
 *                  migration que DROPA as ~196 tabelas nao modeladas.
 *
 * Ate o baseline ser criado e verificado (ver specs/limpeza-consolidacao,
 * fase F5), os dois comandos ficam travados.
 *
 * Para destravar deliberadamente, em ambiente descartavel:
 *   DRIZZLE_GUARD_OFF=1 pnpm db:generate
 */

const comando = process.argv.slice(2);

if (process.env.DRIZZLE_GUARD_OFF === "1") {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(comando[0], comando.slice(1), { stdio: "inherit", shell: false });
  process.exit(r.status ?? 1);
}

const alvo = comando.join(" ");
console.error(`
BLOQUEADO: ${alvo}

O banco de producao nao foi construido por estas migrations, e rodar isto
contra ele causa dano real:

  drizzle-kit migrate   aplica 14 migrations historicas sobre um schema que ja
                        as tem, incluindo DROP/CREATE POLICY (reescreve RLS)

  drizzle-kit generate  o schema Drizzle cobre 43% das tabelas; com strict:true
                        o diff gera DROP das ~196 tabelas nao modeladas

Isto fica travado ate o baseline existir e ser verificado.
Ver: specs/limpeza-consolidacao/tasks.md (F5) e packages/db/baselines/.

Se voce sabe o que esta fazendo e o alvo e descartavel:
  DRIZZLE_GUARD_OFF=1 <comando>
`);
process.exit(1);
