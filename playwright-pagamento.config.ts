import { defineConfig, devices } from "@playwright/test";

/**
 * Config isolada do teste de pagamento do agendamento.
 *
 * As configs existentes nao servem: `e2e/playwright.config.ts` so olha
 * `e2e/flows/`, e `playwright-audit.config.ts` esta presa a `prod-audit.spec.ts`
 * via testMatch. Em vez de mexer nas duas, esta aponta so para o spec novo.
 *
 * Rode por `pnpm testar:pagamento`, que pede a credencial na hora.
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "pagamento-agendamento.spec.ts",
  // O teste fala com a API, nao com a tela: sem paralelismo para as asserções
  // sobre lançamento financeiro não competirem entre si.
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: "https://moocafisio.com.br",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
