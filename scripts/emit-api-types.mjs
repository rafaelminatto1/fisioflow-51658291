#!/usr/bin/env node
/**
 * Gera as declaracoes do Worker em apps/api/dist-types.
 *
 * POR QUE EXISTE
 *
 * src/lib/api/rpc-client.ts importa `AppType` de apps/api/dist-types/index para
 * ter RPC tipado sem arrastar o Worker inteiro para o grafo de tipos da web. O
 * diretorio e gerado e nao versionado, e o script que deveria gera-lo era
 * `tsc --noEmit` -- que, por definicao, nao emite nada. Ou seja: o caminho
 * importado nunca podia existir, e o type-check da web ficava com um erro fixo
 * que reprovava o ratchet em qualquer push que tocasse src/.
 *
 * POR QUE NAO OLHA SO O EXIT CODE
 *
 * O tsc sai com 2 aqui por TS6059: com `rootDir: src`, todo arquivo importado de
 * packages/ fica "fora da raiz". Sao 40 avisos sobre LAYOUT de saida, e o
 * index.d.ts sai correto do mesmo jeito. Tratar isso como falha travaria o gate
 * por um problema que nao existe; ignorar o exit code sem mais nada aceitaria
 * qualquer falha real em silencio.
 *
 * Entao o criterio de sucesso e a SAIDA, nao o codigo de retorno: o arquivo
 * precisa existir e conter AppType. Qualquer erro que nao seja TS6059 reprova.
 * Mesma logica do check-migrations.sh, que recusa aprovar quando nao encontra
 * migration nenhuma.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const api = join(raiz, "apps", "api");
const saida = join(api, "dist-types", "index.d.ts");

let bruto = "";
try {
  // Binario direto, sem npx e sem shell: com shell:true o node avisa (DEP0190)
  // que os argumentos vao concatenados, sem escape.
  execFileSync(
    process.execPath,
    [join(raiz, "node_modules", "typescript", "bin", "tsc"),
     "-p", "tsconfig.json", "--noEmit", "false", "--emitDeclarationOnly",
     "--declaration", "--rootDir", "src", "--outDir", "dist-types"],
    { cwd: api, stdio: "pipe",
      env: { ...process.env, NODE_OPTIONS: "--max-old-space-size=12288" } },
  );
} catch (e) {
  bruto = `${e.stdout ?? ""}${e.stderr ?? ""}`;
}

const outros = bruto
  .split("\n")
  .filter((l) => / error TS\d+: /.test(l) && !/error TS6059:/.test(l));

if (outros.length > 0) {
  console.error("✘ A emissao de tipos da API falhou por algo alem de TS6059:");
  for (const l of outros.slice(0, 10)) console.error(`  ${l.trim()}`);
  if (outros.length > 10) console.error(`  ... e mais ${outros.length - 10}`);
  process.exit(1);
}

if (!existsSync(saida) || !readFileSync(saida, "utf8").includes("AppType")) {
  console.error("✘ dist-types/index.d.ts nao saiu, ou saiu sem AppType.");
  console.error("  O tsc pode ter morrido sem emitir. Isto NAO e sucesso.");
  process.exit(1);
}

console.log("✔ Tipos da API gerados em apps/api/dist-types (AppType presente).");
