import { test, expect, type Page } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shotsDir = path.resolve(repoRoot, "visual-tests/__shots__");

const DESKTOP = { width: 1280, height: 880 };
const MOBILE = { width: 375, height: 812 };

async function abrir(page: Page, view: string) {
  await page.goto(`/appointment-modal-harness.html?view=${view}`);
  await page.waitForSelector('[role="dialog"]', { timeout: 30_000 });
  // Deixa as fontes assentarem antes da screenshot, senão o texto "pula".
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

test.describe("Modal de agendamento — layout", () => {
  test("desktop: duas colunas, sem rolagem horizontal", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "modal");

    await expect(page.getByText("Novo Agendamento")).toBeVisible();
    await expect(page.getByText("PAGAMENTO DESTA SESSÃO")).toBeVisible();
    await expect(page.getByText("EQUIPE")).toBeVisible();

    // O corpo nunca pode rolar na horizontal.
    const estouro = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouro).toBe(false);

    await page.screenshot({ path: path.join(shotsDir, "modal-desktop.png"), fullPage: false });
  });

  test("mobile 375px: empilha e não estoura a largura", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await abrir(page, "modal");

    const estouro = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouro).toBe(false);

    // Empilhado: o card de pagamento fica ABAIXO do bloco do paciente, não ao lado.
    const paciente = await page.getByText("PACIENTE").first().boundingBox();
    const pagamento = await page.getByText("PAGAMENTO DESTA SESSÃO").first().boundingBox();
    expect(paciente).not.toBeNull();
    expect(pagamento).not.toBeNull();
    expect(pagamento!.y).toBeGreaterThan(paciente!.y);

    await page.screenshot({ path: path.join(shotsDir, "modal-mobile.png"), fullPage: false });
  });

  test("botões de ação continuam alcançáveis no mobile", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await abrir(page, "modal");

    await expect(page.getByRole("button", { name: /confirmar agendamento/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /mais opções/i })).toBeVisible();
  });
});

test.describe("Diálogos filhos", () => {
  for (const [view, titulo] of [
    ["pagamento", /registrar pagamento/i],
    ["recorrencia", /agendamento recorrente/i],
    ["serie", /excluir agendamento/i],
  ] as const) {
    test(`${view}: abre e cabe em 375px`, async ({ page }) => {
      await page.setViewportSize(MOBILE);
      await abrir(page, view);

      await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
      const estouro = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(estouro).toBe(false);

      await page.screenshot({ path: path.join(shotsDir, `${view}-mobile.png`) });
    });

    test(`${view}: desktop`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await abrir(page, view);
      await page.screenshot({ path: path.join(shotsDir, `${view}-desktop.png`) });
    });
  }
});

test.describe("Modo editar — mesmo layout do novo", () => {
  test("desktop: duas colunas, título de edição e ação de excluir", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "editar");

    await expect(page.getByText("Editar Agendamento")).toBeVisible();
    await expect(page.getByRole("button", { name: /salvar alterações/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /excluir/i })).toBeVisible();

    // As mesmas seções do "novo" — o layout nao pode divergir entre os modos.
    for (const secao of ["PACIENTE", "DATA E HORA", "OBSERVAÇÕES", "EQUIPE", "PAGAMENTO DESTA SESSÃO"]) {
      await expect(page.getByText(secao, { exact: true }).first()).toBeVisible();
    }

    const estouro = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouro).toBe(false);

    await page.screenshot({ path: path.join(shotsDir, "modal-editar-desktop.png") });
  });

  test("mobile 375px: empilha sem estourar", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await abrir(page, "editar");
    const estouro = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(estouro).toBe(false);
    await page.screenshot({ path: path.join(shotsDir, "modal-editar-mobile.png") });
  });
});
