const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ 
    headless: true, 
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' 
  });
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
  
  console.log("Indo para uma sessao...");
  await page.goto('https://moocafisio.com.br/pacientes');
  await page.waitForTimeout(5000);
  
  console.log("Screenshot:");
  await page.screenshot({ path: 'validate_screenshot.png' });
  console.log("Screenshot salvo.");
  
  await browser.close();
})();
