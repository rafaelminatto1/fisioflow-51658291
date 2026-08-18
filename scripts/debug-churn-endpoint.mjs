import { chromium } from "playwright";

async function debugChurn() {
  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));

  const context = await browser.newContext();
  const page = await context.newPage();

  console.log("Logging in...");
  await page.goto("https://www.moocafisio.com.br/auth/login", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  await page.locator('#login-email').fill((process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.locator('#login-password').fill((process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.locator('[data-testid="auth-submit-button"]').click();

  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 20000 });
  await page.waitForTimeout(2000);

  console.log("Testing churn-prediction API directly from browser context...");
  const result = await page.evaluate(async () => {
    try {
      const res = await fetch("https://fisioflow-api.rafalegollas.workers.dev/api/churn-prediction/at-risk-signals", {
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });
      const text = await res.text();
      return { status: res.status, text };
    } catch (err) {
      return { error: err.message };
    }
  });

  console.log("Direct API response:", JSON.stringify(result, null, 2));
  await browser.close();
}

debugChurn().catch(console.error);
