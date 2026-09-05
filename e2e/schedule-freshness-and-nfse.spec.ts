import { expect, test, type Page } from "@playwright/test";
import { testUsers } from "./fixtures/test-data";
import { authenticateBrowserContext } from "./helpers/neon-auth";

const TEST_ORG_ID = "00000000-0000-0000-0000-000000000001";

async function mockScheduleWithPaidSessions(page: Page) {
  await page.route(`**/api/organizations/${TEST_ORG_ID}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: TEST_ORG_ID,
          name: "Clínica FisioFlow E2E",
          slug: "clinica-e2e",
          settings: {},
          active: true,
        },
      }),
    });
  });

  await page.route("**/api/organization-members?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "member-admin",
            organization_id: TEST_ORG_ID,
            user_id: "user-admin",
            role: "admin",
            active: true,
            profiles: { full_name: "Admin E2E", email: "admin@e2e.local" },
          },
        ],
        total: 1,
      }),
    });
  });

  await page.route("**/api/profile/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: "user-admin",
          user_id: "user-admin",
          email: "admin@e2e.local",
          full_name: "Admin E2E",
          role: "admin",
          organization_id: TEST_ORG_ID,
          organizationId: TEST_ORG_ID,
          email_verified: true,
        },
      }),
    });
  });

  await page.route("**/api/therapists?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "therapist-1",
            user_id: "therapist-1",
            name: "Dra. Ana Fisioterapeuta",
            role: "fisioterapeuta",
          },
        ],
      }),
    });
  });

  await page.route("**/api/appointments?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "appt-paid-1",
            patient_id: "patient-1",
            patientId: "patient-1",
            patient_name: "Carlos Silveira",
            patient_phone: "11999998888",
            patient_cpf: "123.456.789-00",
            therapist_id: "therapist-1",
            therapist_name: "Dra. Ana Fisioterapeuta",
            start_time: "10:00:00",
            end_time: "10:50:00",
            type: "Fisioterapia Ortopédica",
            status: "atendido",
            payment_status: "paid",
            payment_method: "pix",
            payment_amount: 180.0,
            amount: 180.0,
          },
        ],
        total: 1,
      }),
    });
  });

  await page.route("**/api/nfse?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [] }),
    });
  });
}

test.describe("Schedule Freshness & NFS-e Integration E2E", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await authenticateBrowserContext(
      page.context(),
      testUsers.admin.email,
      testUsers.admin.password,
    );
    await mockScheduleWithPaidSessions(page);
    await page.goto("/agenda?e2e=true");
    await expect(page.locator("body")).toBeVisible({ timeout: 15000 });
  });

  test("deve exibir o StatusIndicator de frescor com botão acessível", async ({ page }) => {
    // Localizar o indicador de frescor da agenda no toolbar
    const indicator = page.locator('button[role="button"][aria-label*="agenda" i], [role="status"]').first();
    await expect(indicator).toBeVisible({ timeout: 10000 });

    // Verificar se possui atributo aria-label informativo
    const ariaLabel = await indicator.getAttribute("aria-label");
    expect(ariaLabel).toBeTruthy();
    expect(ariaLabel?.toLowerCase()).toMatch(/agenda|atualizad|sincroniz/i);

    // Clicar no botão do indicador para acionar refetch
    await indicator.click();
    await page.waitForTimeout(500);
    await expect(indicator).toBeVisible();
  });

  test("deve abrir modal de sessões pagas e exibir ação de emitir NFS-e", async ({ page }) => {
    // Abrir o menu 'Mais opções' no toolbar da agenda
    const moreButton = page.locator('button[aria-label="Mais opções"]').first();
    await expect(moreButton).toBeVisible({ timeout: 10000 });
    await moreButton.click();

    // Clicar no item 'Sessões Pagas Hoje'
    const paidSessionsItem = page.getByRole("menuitem", { name: /Sessões Pagas Hoje/i }).first();
    await expect(paidSessionsItem).toBeVisible({ timeout: 5000 });
    await paidSessionsItem.click();

    // Modal de Sessões Pagas deve abrir
    const modalTitle = page.getByRole("heading", { name: /Sessões Pagas/i }).first();
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    // Verificar coluna de NFS-e na tabela de sessões
    const nfseHeader = page.locator("th", { hasText: "NFS-e" }).first();
    await expect(nfseHeader).toBeVisible();

    // Verificar botão 'Emitir NF'
    const emitButton = page.getByRole("button", { name: /Emitir NF/i }).first();
    await expect(emitButton).toBeVisible();

    // Clicar em Emitir NF deve abrir o Mestre de Emissão (NFSeEmissionDialog)
    await emitButton.click();

    // O dialog de emissão de NFS-e deve abrir com o título ou identificação
    const emissionDialog = page.locator('[role="dialog"]').filter({ hasText: /Mestre de Emissão|NFS-e/i }).first();
    await expect(emissionDialog).toBeVisible({ timeout: 5000 });
  });
});
