import { defineConfig, devices } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * Config separada para as screenshots do harness visual.
 *
 * A config principal (`apps/web/playwright.config.ts`) exige login: tem
 * `globalSetup` e `storageState`. O harness roda sem autenticação e sem rede,
 * justamente para conferir layout sem depender de uma clínica de verdade.
 */
export default defineConfig({
  testDir: path.resolve(repoRoot, "visual-tests"),
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:5173",
    serviceWorkers: "block",
    screenshot: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm --dir apps/web run dev",
    url: "http://localhost:5173/appointment-modal-harness.html",
    reuseExistingServer: true,
    timeout: 180_000,
    cwd: repoRoot,
  },
});
