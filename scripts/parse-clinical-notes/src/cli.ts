import { parseObservacao, LEXICON_VERSION, ParseResult } from "./index";
import { PROCEDURE_LEXICON, EXERCISE_LEXICON, BODY_REGIONS } from "./lexicon";
import chalk from "chalk";
import { Command } from "commander";
import Table from "cli-table3";
import { Pool } from "pg";
import * as fs from "fs";
import * as path from "path";

interface SessionRecord {
  id: string;
  date: string;
  observacao: string;
  procedures: any;
  exercises: any;
}

const program = new Command();

program
  .name("parse-clinical-notes")
  .description("Parser para extrair procedures e exercises de observações clínicas")
  .version("1.0.0");

program
  .command("dry-run")
  .description("Executa parser em modo dry-run sobre N sessões")
  .option("--limit <number>", "Número de sessões para testar", "100")
  .option("--org-id <uuid>", "ID da organização", "00000000-0000-0000-0000-000000000001")
  .option("--connection-string <string>", "Connection string do Neon")
  .option("--output <path>", "Diretório para salvar relatório JSON")
  .action(async (options) => {
    const limit = parseInt(options.limit, 10);
    const orgId = options.orgId || options.org_id || "00000000-0000-0000-0000-000000000001";
    const connStr = options.connectionString || process.env.DATABASE_URL;

    console.log(chalk.bold.cyan("🧠 FisioFlow Clinical Parser — Dry Run"));
    console.log(chalk.gray(`Lexicon version: ${LEXICON_VERSION}`));
    console.log(chalk.gray(`Organization: ${orgId}`));
    console.log(chalk.gray(`Limit: ${limit} sessões`));
    console.log("");

    if (!connStr) {
      console.log(chalk.yellow("⚠️  Sem DATABASE_URL — testando com exemplos estáticos\n"));
      await runStaticTests();
      return;
    }

    const pool = new Pool({ connectionString: connStr });
    try {
      const { rows } = await pool.query<SessionRecord>(
        `SELECT id, date, observacao, procedures, exercises 
         FROM sessions 
         WHERE organization_id = $1 
         AND observacao IS NOT NULL 
         AND observacao != '' 
         ORDER BY date DESC 
         LIMIT $2`,
        [orgId, limit],
      );

      console.log(chalk.bold(`\n${rows.length} sessões carregadas do banco.\n`));

      const results: { sessionId: string; date: string; result: ParseResult; raw: string }[] = [];
      const summary = {
        totalSessions: rows.length,
        totalProcedures: 0,
        totalExercises: 0,
        avgConfidence: 0,
        categories: {} as Record<string, number>,
        exerciseGroups: {} as Record<string, number>,
        lowConfidence: 0,
      };

      for (const row of rows) {
        const result = parseObservacao(row.observacao);
        results.push({
          sessionId: row.id,
          date: row.date,
          result,
          raw: row.observacao,
        });

        summary.totalProcedures += result.procedures.length;
        summary.totalExercises += result.exercises.length;
        summary.avgConfidence += result.confidence;

        if (result.confidence < 0.5) summary.lowConfidence++;

        for (const p of result.procedures) {
          summary.categories[p.category] = (summary.categories[p.category] || 0) + 1;
        }
        for (const e of result.exercises) {
          summary.exerciseGroups[e.group] = (summary.exerciseGroups[e.group] || 0) + 1;
        }
      }

      if (rows.length > 0) {
        summary.avgConfidence = summary.avgConfidence / rows.length;
      }

      await printSummary(summary, results, options.output);
    } finally {
      await pool.end();
    }
  });

program
  .command("batch")
  .description("Executa migração em batches de N sessões")
  .option("--size <number>", "Tamanho do batch", "500")
  .option("--org-id <uuid>", "ID da organização")
  .option("--connection-string <string>", "Connection string do Neon")
  .option("--dry-run", "Modo dry-run (não persiste no banco)")
  .action(async (options) => {
    const batchSize = parseInt(options.size, 10);
    const connStr = options.connectionString || process.env.DATABASE_URL;
    const pool = new Pool({ connectionString: connStr });

    try {
      const { rows: countResult } = await pool.query(
        `SELECT COUNT(*) as total 
         FROM sessions 
         WHERE organization_id = $1 
         AND observacao IS NOT NULL 
         AND observacao != ''`,
        [options.orgId],
      );

      const total = parseInt(countResult[0].total, 10);
      const totalBatches = Math.ceil(total / batchSize);

      console.log(chalk.bold.cyan("Iniciando migração em batches"));
      console.log(chalk.gray(`Total: ${total} sessões | Batch: ${batchSize} | Batches: ${totalBatches}`));

      for (let i = 0; i < totalBatches; i++) {
        const offset = i * batchSize;
        const { rows } = await pool.query<SessionRecord>(
          `SELECT id, observacao 
           FROM sessions 
           WHERE organization_id = $1 
           AND observacao IS NOT NULL 
           AND observacao != '' 
           ORDER BY date DESC 
           LIMIT $2 OFFSET $3`,
          [options.orgId, batchSize, offset],
        );

        if (options.dryRun) {
          console.log(chalk.gray(`[DRY-RUN] Batch ${i + 1}/${totalBatches}: ${rows.length} sessões processadas`));
          continue;
        }

        for (const row of rows) {
          const result = parseObservacao(row.observacao);

          // Upsert procedures and exercises JSONB
          await pool.query(
            `UPDATE sessions 
             SET procedures = COALESCE(procedures, '[]'::jsonb) || $1::jsonb,
                 exercises = COALESCE(exercises, '[]'::jsonb) || $2::jsonb
             WHERE id = $3`,
            [
              JSON.stringify(result.procedures),
              JSON.stringify(result.exercises),
              row.id,
            ],
          );
        }

        console.log(chalk.green(`✓ Batch ${i + 1}/${totalBatches} concluído (${rows.length} sessões)`));
      }

      console.log(chalk.bold.green("\n✅ Migração completa!"));
    } finally {
      await pool.end();
    }
  });

program
  .command("report")
  .description("Gera relatório CSV de análise de patterns")
  .option("--limit <number>", "Número de sessões", "1000")
  .option("--org-id <uuid>", "ID da organização")
  .option("--connection-string <string>", "Connection string do Neon")
  .option("--output <path>", "Caminho do CSV")
  .action(async (options) => {
    const connStr = options.connectionString || process.env.DATABASE_URL;
    const pool = new Pool({ connectionString: connStr });

    try {
      const { rows } = await pool.query(
        `SELECT id, date, observacao 
         FROM sessions 
         WHERE organization_id = $1 
         AND observacao IS NOT NULL 
         AND observacao != '' 
         ORDER BY date DESC 
         LIMIT $2`,
        [options.orgId, parseInt(options.limit, 10)],
      );

      const csvPath = options.output || "parser-report.csv";
      const fs2 = require("fs");
      const lines: string[] = ["sessionId,date,procedureCount,exerciseCount,confidence,procedures,exercises"];

      for (const row of rows) {
        const result = parseObservacao(row.observacao);
        const procedures = result.procedures.map((p) => `${p.code}:{${p.body_regions.map((r) => r.canonical).join(",")}}`).join(";");
        const exercises = result.exercises.map((e) => `${e.code}:{${e.prescription || "N/A"}}`).join(";");

        lines.push([
          row.id,
          row.date,
          result.procedures.length,
          result.exercises.length,
          result.confidence.toFixed(3),
          `"${procedures}"`,
          `"${exercises}"`,
        ].join(","));
      }

      fs2.writeFileSync(csvPath, lines.join("\n"));
      console.log(chalk.green(`✓ Relatório CSV salvo em: ${csvPath}`));
    } finally {
      await pool.end();
    }
  });

async function runStaticTests() {
  console.log(chalk.bold.yellow("=== TESTES COM EXEMPLOS CLÍNICOS ===\n"));

  const testCases = [
    {
      name: "Lib miofascial manual - múltiplas regiões (E)",
      input:
        "Lib miofascial manual em tibial anterior, fibulares, panturrilha e quadril E",
      expected: { procedures: 1, exercises: 0 },
    },
    {
      name: "Terapia combinada (E)",
      input:
        "Combinada em talo fibular anterior, regiao dorsal de pe E e panturrilha E",
      expected: { procedures: 1, exercises: 0 },
    },
    {
      name: "Laser (E)",
      input:
        "Laser em talo fibular anterior e regiao dorsal de pé E",
      expected: { procedures: 1, exercises: 0 },
    },
    {
      name: "EENM em tríceps sural",
      input: "EENM em tríceps sural realizando panturrilha Uni no step 15/10/5'",
      expected: { procedures: 1, exercises: 1 },
    },
    {
      name: "Soleo em afundo com acqua bag",
      input:
        "Soleo em posição de afundo com acqua bag 2x10rep de cada lado",
      expected: { procedures: 0, exercises: 1 },
    },
    {
      name: "Educativo de corrida na parede",
      input: "Educativo de corrida na parede 3x10rep",
      expected: { procedures: 0, exercises: 1 },
    },
    {
      name: "Exercícios combinados com /",
      input:
        "Tibial anterior batendo o pé 3x30' / Siri para fibulares com thera band azul 3x30'",
      expected: { procedures: 0, exercises: 2 },
    },
    {
      name: "Lib mio manual (D)",
      input: "Lib mio manual em quadril D",
      expected: { procedures: 1, exercises: 0 },
    },
    {
      name: "TENS Acup + Bota",
      input: "Tens Acup em região de quadril D + Bota",
      expected: { procedures: 2, exercises: 0 },
    },
  ];

  let passCount = 0;
  let failCount = 0;

  for (const tc of testCases) {
    const result = parseObservacao(tc.input);
    const procCount = result.procedures.length;
    const exCount = result.exercises.length;
    const pass = procCount === tc.expected.procedures && exCount === tc.expected.exercises;

    const status = pass ? chalk.green("✓") : chalk.red("✗");
    const statusText = pass ? "PASS" : "FAIL";

    console.log(`${status} ${chalk.bold(tc.name)}`);
    console.log(`  Input: "${tc.input}"`);
    console.log(`  Expected: ${tc.expected.procedures}p / ${tc.expected.exercises}e | Got: ${procCount}p / ${exCount}e`);
    console.log(`  Confidence: ${result.confidence.toFixed(2)} | Lexicon: ${result.lexicon_version}`);

    if (result.procedures.length > 0) {
      console.log(`  Procedures:`);
      for (const p of result.procedures) {
        console.log(`    → ${chalk.cyan(p.code)} | ${p.name_pt} | side: ${p.side?.side || "N/A"} | regions: ${p.body_regions.map((r) => r.canonical).join(", ")}`);
      }
    }

    if (result.exercises.length > 0) {
      console.log(`  Exercises:`);
      for (const e of result.exercises) {
        console.log(`    → ${chalk.magenta(e.code)} | ${e.name_pt} | rx: ${e.prescription || "N/A"} | equip: ${e.equipment.join(", ")}`);
      }
    }

    console.log("");

    if (pass) passCount++;
    else failCount++;
  }

  console.log(chalk.bold(`\n=== RESULTADO ===`));
  console.log(chalk.green(`PASS: ${passCount}`) + ` / ` + chalk.red(`FAIL: ${failCount}`) + ` / TOTAL: ${testCases.length}`);

  // Print lexicon summary
  console.log(chalk.gray("\n=== CATÁLOGO MASTER ==="));
  const procTable = new Table({
    head: ["Code", "Nome PT", "Category", "Subcategories"],
    style: { head: ["cyan"] },
  });

  for (const p of PROCEDURE_LEXICON) {
    procTable.push([
      p.code,
      p.name_pt,
      p.category,
      p.keywords.join(", "),
    ]);
  }
  console.log(procTable.toString());

  const exTable = new Table({
    head: ["Code", "Nome PT", "Group", "Muscles"],
    style: { head: ["magenta"] },
  });

  for (const e of EXERCISE_LEXICON) {
    exTable.push([
      e.code,
      e.name_pt,
      e.group,
      [...e.muscles_primary, ...e.muscles_secondary].join(", "),
    ]);
  }
  console.log(exTable.toString());

  const regionTable = new Table({
    head: ["Canonical", "Nome PT", "Aliases"],
    style: { head: ["yellow"] },
  });

  for (const r of BODY_REGIONS) {
    regionTable.push([r.canonical, r.name_pt, r.aliases.join(", ")]);
  }
  console.log(regionTable.toString());
}

async function printSummary(
  summary: Record<string, any>,
  results: any[],
  outputPath?: string,
) {
  console.log(chalk.bold.cyan("=== SUMÁRIO DO DRY-RUN ===\n"));

  const table = new Table({
    head: ["Métrica", "Valor"],
    style: { head: ["cyan"] },
  });

  table.push(
    ["Total de Sessões", summary.totalSessions],
    ["Total de Procedures", summary.totalProcedures],
    ["Total de Exercises", summary.totalExercises],
    ["Confiança Média", summary.avgConfidence.toFixed(3)],
    ["Sessões Low Confidence", summary.lowConfidence],
  );

  console.log(table.toString());

  if (Object.keys(summary.categories).length > 0) {
    console.log(chalk.bold.cyan("\n--- Categories (Procedures) ---"));
    const catTable = new Table({
      head: ["Category", "Count"],
      style: { head: ["cyan"] },
    });
    for (const [cat, count] of Object.entries(summary.categories)) {
      catTable.push([cat, count as number]);
    }
    console.log(catTable.toString());
  }

  if (Object.keys(summary.exerciseGroups).length > 0) {
    console.log(chalk.bold.cyan("\n--- Exercise Groups ---"));
    const groupTable = new Table({
      head: ["Group", "Count"],
      style: { head: ["magenta"] },
    });
    for (const [group, count] of Object.entries(summary.exerciseGroups)) {
      groupTable.push([group, count as number]);
    }
    console.log(groupTable.toString());
  }

  if (outputPath) {
    const outputDir = path.resolve(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const jsonPath = path.join(outputDir, "dry-run-results.json");
    fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2));
    console.log(chalk.green(`✓ JSON salvo em: ${jsonPath}`));
  }
}

program.parse();
