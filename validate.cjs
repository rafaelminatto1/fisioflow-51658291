const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  console.log("Acessando moocafisio.com.br...");
  await page.goto('https://moocafisio.com.br/auth');
  
  console.log("Preenchendo credenciais...");
  await page.waitForTimeout(3000);
  await page.fill('[data-testid="auth-email-input"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('[data-testid="auth-password-input"]', 'Yukari30@');
  await page.click('[data-testid="auth-submit-button"]');
  
  console.log("Aguardando login...");
  await page.waitForURL('**/agenda*');
  
  console.log("Screenshot do login:");
  await page.screenshot({ path: 'validate_screenshot.png' });
  console.log("Screenshot salvo.");
  
  await browser.close();
})();
