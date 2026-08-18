import { chromium } from "playwright";

async function run() {
  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));

  const context = await browser.newContext();
  const page = await context.newPage();

  console.log("Logging in...");
  await page.goto("https://www.moocafisio.com.br/auth/login", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);

  await page.locator('#login-email').fill((process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.locator('#login-password').fill((process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.locator('[data-testid="auth-submit-button"]').click();

  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 20000 });
  await page.waitForTimeout(1500);

  console.log("Navigating to /inteligencia...");
  page.on("response", async (res) => {
    if (res.url().includes("churn-prediction")) {
      console.log(`[API Response] ${res.status()} ${res.url()}`);
      try {
        const body = await res.text();
        console.log(`[API Body] ${body}`);
      } catch (e) {}
    }
  });

  await page.goto("https://www.moocafisio.com.br/inteligencia", { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);

  console.log("Done!");
  await browser.close();
}

run().catch(console.error);
