import { test, expect } from "@playwright/test";

/**
 * Regressão do relato "cliquei em 08:00 e o modal abriu em 08:30".
 *
 * O CSS da agenda impõe `height: var(--agenda-slot-height) !important` nos
 * slots enquanto o FullCalendar roda com `expandRows` + `height="100%"`, então
 * a suspeita era de que a biblioteca medisse uma geometria e a tela mostrasse
 * outra. O teste mede as duas: o horário que o clique reporta tem que ser o da
 * linha clicada, com o mesmo CSS que a página Schedule carrega.
 */
test.describe("Agenda — clique no slot", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/appointment-modal-harness.html?view=agenda");
    await page.waitForSelector(".fc-timegrid-slot-lane", { timeout: 30_000 });
    await page.waitForTimeout(1200);
  });

  for (const hora of ["08:00:00", "09:30:00", "14:00:00"]) {
    test(`reporta ${hora.slice(0, 5)} ao clicar na faixa de ${hora.slice(0, 5)}`, async ({
      page,
    }) => {
      const faixa = page.locator(`.fc-timegrid-slot-lane[data-time="${hora}"]`).first();
      await expect(faixa).toBeAttached();
      const caixa = await faixa.boundingBox();

      // Clica dentro de uma coluna de dia, não no meio da semana inteira.
      await page.mouse.click(caixa!.x + 120, caixa!.y + caixa!.height / 2);
      await page.waitForTimeout(400);

      await expect(page.getByTestId("slot-clicado")).toContainText(`T${hora.slice(0, 5)}`);
    });
  }

  test("a grade é de 30 min e a faixa dá pra acertar", async ({ page }) => {
    const grade = await page.evaluate(() => {
      const lanes = [...document.querySelectorAll(".fc-timegrid-slot-lane")] as HTMLElement[];
      return {
        primeira: lanes[0]?.getAttribute("data-time"),
        segunda: lanes[1]?.getAttribute("data-time"),
        altura: lanes[0]?.getBoundingClientRect().height ?? 0,
      };
    });

    // 99,7% dos atendimentos da clinica comecam em :00 ou :30; a grade de 15
    // min so tornava o clique impreciso, sem servir a ninguem.
    expect(grade.primeira).toBe("07:00:00");
    expect(grade.segunda).toBe("07:30:00");

    // Abaixo disso, errar a faixa por alguns pixels muda o horário agendado.
    expect(grade.altura).toBeGreaterThan(20);
  });
});
