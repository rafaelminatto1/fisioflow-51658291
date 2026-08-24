const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ 
    headless: true, 
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' 
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await page.goto('https://moocafisio.com.br/auth');
  await page.waitForTimeout(3000);
  await page.fill('[data-testid="auth-email-input"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('[data-testid="auth-password-input"]', 'Yukari30@');
  await page.click('[data-testid="auth-submit-button"]');
  await page.waitForURL('**/agenda*');
  
  const results = {};
  
  // Test IA Studio
  console.log("Indo para /inteligencia?tab=studio...");
  await page.goto('https://moocafisio.com.br/inteligencia?tab=studio');
  await page.waitForTimeout(5000);
  
  const ta = page.locator('textarea, input[type="text"]').last();
  if (await ta.isVisible()) {
      await ta.fill("Quais exercícios fortalecem o manguito rotador?");
      await page.keyboard.press('Enter');
      await page.waitForTimeout(10000);
      
      const text = await page.locator('body').innerText();
      results.iastudio = text;
  } else {
      results.iastudio = "Input not found";
  }
  
  fs.writeFileSync('ai_ui_results2.json', JSON.stringify(results, null, 2));
  console.log("Finalizado!");
  await browser.close();
})();
