#!/usr/bin/env node
/**
 * Roda o teste de pagamento do agendamento contra producao.
 *
 * Pede a senha na hora, com o eco desligado. Ela vai direto para o processo
 * filho pelo ambiente: nao entra em arquivo, nao entra no historico do shell,
 * nao aparece na linha de comando.
 *
 * Uso:  pnpm testar:pagamento
 */
import { spawn } from "node:child_process";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import path from "node:path";

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const NEON_AUTH_PADRAO =
  "https://ep-wandering-bonus-acj4zwvo.neonauth.sa-east-1.aws.neon.tech/neondb/auth";

/** Le tudo que vier por pipe (uso nao-interativo: CI, script). */
async function lerEntradaCanalizada() {
  if (process.stdin.isTTY) return [];
  let bruto = "";
  for await (const pedaco of process.stdin) bruto += pedaco;
  return bruto.split(/\r?\n/).map((l) => l.trim());
}

/** Pergunta no terminal, ocultando o eco quando for senha. */
function perguntarNoTerminal(rotulo, { oculto = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    let mudo = false;
    const escrever = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (texto) => {
      if (!mudo) escrever(texto);
    };

    rl.question(rotulo, (resposta) => {
      if (oculto) process.stdout.write("\n");
      rl.close();
      resolve(resposta.trim());
    });
    mudo = oculto;
  });
}

// Se a credencial ja estiver no .env da raiz, nem pergunta.
try {
  const dotenv = await import("dotenv");
  dotenv.default.config({ path: path.join(RAIZ, ".env") });
} catch {
  // dotenv ausente: segue perguntando.
}

const canalizado = await lerEntradaCanalizada();

const email =
  process.env.E2E_LOGIN_EMAIL ||
  canalizado[0] ||
  (await perguntarNoTerminal("E-mail de login: "));

const senha =
  process.env.E2E_LOGIN_PASSWORD ||
  canalizado[1] ||
  (await perguntarNoTerminal("Senha (nao aparece): ", { oculto: true }));

if (!email || !senha) {
  console.error("E-mail e senha sao obrigatorios.");
  process.exit(1);
}

console.log("\nRodando o teste contra producao...\n");

const filho = spawn(
  "npx",
  ["playwright", "test", "--config", "playwright-pagamento.config.ts"],
  {
    cwd: RAIZ,
    stdio: "inherit",
    // No Windows, `npx` e um .cmd: sem shell o spawn falha com EINVAL.
    shell: process.platform === "win32",
    env: {
      ...process.env,
      E2E_LOGIN_EMAIL: email,
      E2E_LOGIN_PASSWORD: senha,
      // O spec usa testUsers.fisio, que le E2E_EMAIL / E2E_PASSWORD.
      E2E_EMAIL: email,
      E2E_PASSWORD: senha,
      VITE_NEON_AUTH_URL: process.env.VITE_NEON_AUTH_URL || NEON_AUTH_PADRAO,
    },
  },
);

filho.on("exit", (codigo) => process.exit(codigo ?? 1));
