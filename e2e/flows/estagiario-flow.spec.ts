import { test, expect } from "@playwright/test";
import { testUsers } from "../fixtures/test-data";

test.describe("Fluxo Completo do Estagiário (E2E & RBAC)", () => {
  test.beforeEach(async ({ page }) => {
    // Configura credenciais se fornecidas via ambiente
    if (!testUsers.estagiario.email || !testUsers.estagiario.password) {
      test.skip(!testUsers.estagiario.password, "Credenciais de estagiário não fornecidas no ambiente");
    }
  });

  test("deve autenticar com sucesso e acessar rotas clínicas permitidas", async ({ page }) => {
    await page.goto("/auth");
    await page.fill('input[name="email"]', testUsers.estagiario.email);
    await page.fill('input[name="password"]', testUsers.estagiario.password);
    await page.click('button[type="submit"]');

    // Aguarda redirecionamento para rota autenticada padrão
    await page.waitForURL(/\/(agenda|schedule|dashboard|patients)/, { timeout: 15000 });

    // 1. Validar acesso a /agenda
    await page.goto("/agenda");
    await page.waitForLoadState("domcontentloaded");
    expect(page.url()).toContain("/agenda");

    // 2. Validar acesso a /patients
    await page.goto("/patients");
    await page.waitForLoadState("domcontentloaded");
    expect(page.url()).toContain("/patients");

    // 3. Validar acesso a /exercises
    await page.goto("/exercises");
    await page.waitForLoadState("domcontentloaded");
    expect(page.url()).toContain("/exercises");

    // 4. Validar acesso a /boards
    await page.goto("/boards");
    await page.waitForLoadState("domcontentloaded");
    expect(page.url()).toContain("/boards");

    // 5. Validar acesso a /notes
    await page.goto("/notes");
    await page.waitForLoadState("domcontentloaded");
    expect(page.url()).toContain("/notes");
  });

  test("deve bloquear acesso a rotas administrativas e financeiras", async ({ page }) => {
    await page.goto("/auth");
    await page.fill('input[name="email"]', testUsers.estagiario.email);
    await page.fill('input[name="password"]', testUsers.estagiario.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(agenda|schedule|dashboard|patients)/, { timeout: 15000 });

    const forbiddenRoutes = [
      "/admin/users",
      "/admin/security",
      "/admin/audit-logs",
      "/financial",
    ];

    for (const route of forbiddenRoutes) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(1000);

      const currentUrl = page.url();
      const isBlocked =
        !currentUrl.includes(route) ||
        currentUrl.includes("/error") ||
        (await page
          .locator("text=/Acesso Negado|Página restrita|sem permissão/i")
          .isVisible({ timeout: 2000 })
          .catch(() => false));

      expect(isBlocked).toBeTruthy();
    }
  });

  test("deve exibir identificação de Estagiário na interface", async ({ page }) => {
    await page.goto("/auth");
    await page.fill('input[name="email"]', testUsers.estagiario.email);
    await page.fill('input[name="password"]', testUsers.estagiario.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(agenda|schedule|dashboard|patients)/, { timeout: 15000 });

    // Verifica se a badge "Estagiário" está visível no rodapé da Sidebar
    const internBadge = page.locator("text=/Estagiário/i").first();
    await expect(internBadge).toBeVisible({ timeout: 5000 });
  });
});
