const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ 
    headless: true, 
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' 
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  let urls = [];
  page.on('request', request => {
    if (request.url().includes('moocafisio.com.br')) {
        urls.push(request.url());
    }
  });
  
  await page.goto('https://moocafisio.com.br/auth');
  await page.waitForTimeout(3000);
  await page.fill('[data-testid="auth-email-input"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('[data-testid="auth-password-input"]', 'Yukari30@');
  await page.click('[data-testid="auth-submit-button"]');
  
  await page.waitForURL('**/agenda*');
  
  console.log("URLs API interceptadas:");
  const apiUrls = urls.filter(u => u.includes('api-'));
  console.log([...new Set(apiUrls)]);
  
  await browser.close();
})();
