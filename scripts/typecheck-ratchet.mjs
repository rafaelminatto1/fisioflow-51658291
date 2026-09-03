#!/usr/bin/env node
/**
 * Catraca de erros de tipo da web.
 *
 * A web tem ~3.5 mil erros de tipo pré-existentes. Corrigir todos é trabalho de
 * semanas, e enquanto isso o `tsc` não serve de rede de proteção: ninguém
 * consegue distinguir um erro novo no meio de milhares antigos.
 *
 * Esta catraca resolve o problema intermediário. Ela não exige zero erros —
 * exige que o número NÃO CRESÇA. Assim a dívida fica congelada, código novo
 * nasce limpo, e cada correção baixa o teto permanentemente.
 *
 * Se você baixou o número: rode com --update e commite o baseline novo.
 * Se você subiu: o build falha e mostra em quais arquivos, para você corrigir
 * antes de mesclar.
 */

import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(raiz, "typecheck-baseline.json");
const atualizar = process.argv.includes("--update");

const HEAP_MB = process.env.TSC_HEAP_MB ?? "8192";

function extrairErros(saida) {
  return saida
    .split("\n")
    .filter((l) => / error TS\d+: /.test(l))
    .map((l) => l.split("(")[0].trim())
    .filter(Boolean);
}

// O tsc pode morrer sem emitir uma unica linha `error TS` — tipicamente por
// estouro de heap, que aparece como exit 134 e `FATAL ERROR: ... out of
// memory`. A versao anterior desta funcao tratava esse caso como "zero erros",
// entao um crash virava uma melhora de -3475 e um `--update` nesse estado
// congelaria o baseline em 0, desligando o gate para sempre. Crash agora aborta.
function coletarErros() {
  try {
    execSync("npx tsc --noEmit -p tsconfig.app.json", {
      cwd: raiz,
      stdio: "pipe",
      env: { ...process.env, NODE_OPTIONS: `--max-old-space-size=${HEAP_MB}` },
    });
    return [];
  } catch (e) {
    const saida = `${e.stdout ?? ""}${e.stderr ?? ""}`;
    const erros = extrairErros(saida);
    // Saida vazia NUNCA e "zero erros". Estamos no catch, entao o tsc terminou
    // com falha; um tsc que falhou por causa do CODIGO sempre imprime ao menos
    // uma linha `error TS`. Se nao imprimiu nenhuma, ele nao chegou a checar:
    // estouro de heap (exit 134), binario ausente ("This is not the tsc command
    // you are looking for", que sai com exit 1 e nenhuma linha), tsconfig
    // invalido.
    //
    // A versao anterior so desconfiava quando o status NAO era 1 nem 2, entao o
    // binario ausente passava como sucesso e o script anunciava
    // "DIMINUIRAM 3476 -> 0" -- e um `--update` nesse estado congelaria o
    // baseline em zero, desligando o gate para sempre.
    //
    // Nao procure a mensagem do erro de execucao no texto: strings como
    // "Cannot find module" aparecem tambem em diagnostico legitimo (TS2307), e
    // usa-las como sinal reprova uma checagem que funcionou. A contagem de
    // diagnosticos ja separa os dois casos sem ambiguidade.
    const crashou =
      /FATAL ERROR|out of memory|Killed|Segmentation fault/i.test(saida) ||
      erros.length === 0;

    if (crashou) {
      console.error("✘ O tsc nao terminou — isto NAO e 'zero erros'.");
      console.error(`  exit=${e.status ?? e.signal} | heap=${HEAP_MB}MB | linhas de erro=${erros.length}`);
      const pista = saida.split("\n").find((l) => /FATAL ERROR|out of memory|Killed/i.test(l));
      if (pista) console.error(`  ${pista.trim()}`);
      console.error("");
      console.error("  Causas comuns:");
      console.error("   - falta de memoria: TSC_HEAP_MB=12288 node scripts/typecheck-ratchet.mjs");
      console.error("   - tsc nao encontrado (ex.: node_modules por symlink/junction):");
      console.error("     rode a partir da raiz do repositorio, com as dependencias instaladas");
      process.exit(2);
    }

    return erros;
  }
}

const erros = coletarErros();
const total = erros.length;

// Contagem por diretório de primeiro nível: um arquivo renomeado não deve
// disparar alarme falso, mas uma área piorando deve aparecer.
const porArea = {};
for (const arquivo of erros) {
  const area = arquivo.split("/").slice(0, 2).join("/");
  porArea[area] = (porArea[area] ?? 0) + 1;
}

// Contagem por arquivo: sem isto, uma regressao de +1 diz apenas "piorou em
// src/lib" (551 erros) e vira caca ao tesouro. Com isto, o gate nomeia o
// arquivo.
const porArquivo = {};
for (const arquivo of erros) porArquivo[arquivo] = (porArquivo[arquivo] ?? 0) + 1;

if (atualizar || !existsSync(BASELINE)) {
  writeFileSync(
    BASELINE,
    `${JSON.stringify({ total, porArea, porArquivo, atualizadoEm: new Date().toISOString().slice(0, 10) }, null, 2)}\n`,
  );
  console.log(`Baseline gravado: ${total} erros.`);
  process.exit(0);
}

const base = JSON.parse(readFileSync(BASELINE, "utf8"));

if (total > base.total) {
  console.error(`\n✘ Erros de tipo AUMENTARAM: ${base.total} → ${total} (+${total - base.total})\n`);
  const piores = Object.entries(porArea)
    .map(([area, n]) => [area, n - (base.porArea[area] ?? 0)])
    .filter(([, d]) => d > 0)
    .sort((a, b) => b[1] - a[1]);
  if (piores.length) {
    console.error("Áreas que pioraram:");
    for (const [area, d] of piores.slice(0, 10)) console.error(`  +${d}  ${area}`);
  }

  if (base.porArquivo) {
    const arquivosPiores = Object.entries(porArquivo)
      .map(([arq, n]) => [arq, n - (base.porArquivo[arq] ?? 0)])
      .filter(([, d]) => d > 0)
      .sort((a, b) => b[1] - a[1]);
    if (arquivosPiores.length) {
      console.error("\nArquivos que pioraram:");
      for (const [arq, d] of arquivosPiores.slice(0, 20)) console.error(`  +${d}  ${arq}`);
    }
  } else {
    console.error("\n(baseline antigo, sem contagem por arquivo — rode `--update` no CI");
    console.error(" para que a proxima regressao aponte o arquivo exato)");
  }
  console.error("\nCorrija antes de mesclar. A dívida existente está congelada;");
  console.error("o que não pode é crescer.\n");
  process.exit(1);
}

if (total < base.total) {
  console.log(`✔ Erros de tipo DIMINUÍRAM: ${base.total} → ${total} (−${base.total - total}).`);
  console.log("Rode `node scripts/typecheck-ratchet.mjs --update` e commite o baseline novo,");
  console.log("para o ganho ficar travado.");
  process.exit(0);
}

console.log(`✔ Erros de tipo estáveis em ${total}.`);
