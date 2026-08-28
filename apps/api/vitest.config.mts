import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

const workersTest = [
  "src/agents/__tests__/EvolutionCollaboration.sync.test.ts",
  "src/agents/__tests__/EvolutionCollaboration.auth.test.ts",
  "src/agents/__tests__/EvolutionCollaboration.persist.test.ts",
  "src/agents/__tests__/NotesCollaboration.auth.test.ts",
  "src/agents/__tests__/NotesCollaboration.persist.test.ts",
];

// 30s em vez dos 5s default: sob a suíte completa o primeiro teste de cada
// arquivo paga o custo de transform/import em paralelo e estoura de forma
// intermitente (passa isolado, falha no gate).
//
// Foi 5s -> 15s antes; a suíte passou de 216 arquivos e 15s ficou curto de
// novo. Medido em 27/08/2026 com --reporter=verbose: em
// instagram-concierge-dispatch o PRIMEIRO teste leva 5309ms e os outros seis
// levam 1-4ms cada. O custo e de inicializacao do modulo real (o mock usa
// importOriginal de services/ai-concierge, 1380 linhas), cobrado uma vez no
// primeiro `it`. Isolado cabe folgado; com 216 arquivos disputando CPU, nao.
//
// 30s absorve o pico sem mascarar um hang real -- um teste travado de verdade
// nao passa isolado em 5s. Se voltar a estourar, a correcao deixa de ser o
// teto e passa a ser tirar o custo do primeiro `it`.
const CONTENTION_TIMEOUT_MS = 30_000;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          globals: true,
          include: ["src/**/*.test.ts"],
          exclude: workersTest,
          testTimeout: CONTENTION_TIMEOUT_MS,
          hookTimeout: CONTENTION_TIMEOUT_MS,
        },
      },
      {
        plugins: [
          cloudflareTest({ wrangler: { configPath: "./wrangler.test.toml" } }),
        ],
        test: {
          name: "workers",
          include: workersTest,
        },
      },
      {
        test: {
          name: "integration",
          environment: "node",
          include: ["src/integration/**/*.integration.test.ts"],
          testTimeout: CONTENTION_TIMEOUT_MS,
          hookTimeout: CONTENTION_TIMEOUT_MS,
        },
      },
    ],
  },
});
