import { chromium } from "playwright";

(async () => {
  console.log("🚀 Running Playwright test for updated Blue AI Widget...");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    // 1. Login
    console.log("🔐 Logging in...");
    await page.goto("https://moocafisio.com.br/login", { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
    await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
    await page.click('button[type="submit"]');

    // Wait 6 seconds for full page load and MainLayout mounting
    await page.waitForTimeout(6000);

    // Look for fixed bottom-right button
    const launcher = page.locator('button[title*="Cloudflare Workers AI"]').first();
    await launcher.waitFor({ state: "visible", timeout: 15000 });
    
    // Closed state screenshot
    await page.screenshot({ path: "/home/rafael/.gemini/antigravity/brain/1a754bce-1b29-4649-98cc-6e12bca2cdfb/prod_widget_blue_icon_closed.png" });
    console.log("📸 Closed state screenshot captured!");

    // Open widget
    await launcher.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: "/home/rafael/.gemini/antigravity/brain/1a754bce-1b29-4649-98cc-6e12bca2cdfb/prod_widget_blue_open_filters.png" });
    console.log("📸 Open widget with filters screenshot captured!");

    // Click PubMed filter button
    const pubmedBtn = page.locator('button:has-text("PubMed")').first();
    if (await pubmedBtn.isVisible()) {
      await pubmedBtn.click();
      await page.waitForTimeout(500);
    }

    // Send query
    await page.fill('input[placeholder*="Buscar evidencias"]', "Quais as evidencias de LCA?");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(5000);

    await page.screenshot({ path: "/home/rafael/.gemini/antigravity/brain/1a754bce-1b29-4649-98cc-6e12bca2cdfb/prod_widget_blue_response.png" });
    console.log("📸 Response screenshot captured!");

    console.log("🎉 Test completed successfully!");
  } catch (err) {
    console.error("❌ Test error:", err);
  } finally {
    await browser.close();
  }
})();
