import { test, expect } from "@playwright/test";

test.use({ storageState: "playwright/.auth/user.json" });

const BASE = process.env.BASE_URL || "https://www.moocafisio.com.br";

async function ensureLoggedIn(page: any) {
  await page.goto("/wiki");
  if (page.url().includes("auth") || page.url().includes("login")) {
    await page.fill('input[type="email"]', process.env.E2E_USER || "rafael.minatto@yahoo.com.br");
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD || "");
    const submit = page.getByRole("button", { name: "Acessar Minha Conta" });
    await submit.click({ timeout: 30000 });
    await page.waitForURL(
      (url: URL) => !url.pathname.includes("auth") && !url.pathname.includes("login"),
      { timeout: 30000 }
    );
    await page.goto("/wiki");
  }
}

test("Paper System: galeria, tradução PT-BR e notas persistentes", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await ensureLoggedIn(page);

  // 1) Navegação até a galeria de artigos
  await page.getByRole("button", { name: "Evidência" }).click();
  await page.getByRole("tab", { name: "Artigos" }).click();

  const galleryHeading = page.getByRole("heading", { name: "Artigos Científicos" });
  await expect(galleryHeading).toBeVisible({ timeout: 15000 });

  const importBtn = page.getByRole("button", { name: /Importar DOI\/PMID/ });
  await expect(importBtn).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/paper-gallery.png" });

  // 2) Tenta importar um DOI novo (best-effort; não falha o teste se já existir)
  try {
    await importBtn.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog.getByPlaceholder(/10\.3390/).fill("10.3390/jcm12062197");
    await dialog.getByRole("button", { name: "Importar" }).click();
    await expect(page.getByText("Artigo importado e indexado com sucesso!")).toBeVisible({
      timeout: 60000,
    });
  } catch (e) {
    console.log("Import best-effort pulado/falhou:", (e as Error).message);
  }

  // 3) Abre o primeiro artigo da galeria
  const firstCard = page.getByRole("link", { name: /Ver artigo:/ }).first();
  await expect(firstCard).toBeVisible({ timeout: 10000 });
  await firstCard.click();

  // 4) Tradução PT-BR
  const translateBtn = page.getByRole("button", { name: "Traduzir" });
  await expect(translateBtn).toBeVisible({ timeout: 10000 });
  await translateBtn.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await expect(dialog.getByText("Tradução (PT-BR)")).toBeVisible();
  const ptText = await dialog.innerText();
  expect(/[ãáéíóúç]/i.test(ptText)).toBeTruthy();
  await page.screenshot({ path: "e2e/screenshots/paper-translation.png" });
  await page.keyboard.press("Escape");

  // 5) Notas: aba Notas, digita e salva
  await page.getByRole("button", { name: "Notas" }).click();
  const notesArea = page.getByPlaceholder(/Comece a digitar suas anotações/);
  await expect(notesArea).toBeVisible({ timeout: 10000 });
  await notesArea.fill(
    "Teste E2E FisioFlow: artigo relevante para reabilitação de ombro pós-cirúrgica."
  );
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Nota salva com sucesso!")).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: "e2e/screenshots/paper-note-saved.png" });
});
