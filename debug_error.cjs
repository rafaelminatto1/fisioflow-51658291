const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on('console', msg => console.log('PAGE LOG:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message, err.stack));

  await page.goto('https://moocafisio.com.br/auth');
  await page.fill('[data-testid="auth-email-input"], input[type="email"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('[data-testid="auth-password-input"], input[type="password"]', 'Yukari30@');
  await page.click('[data-testid="auth-submit-button"], button[type="submit"]');
  await page.waitForTimeout(4000);

  await page.goto('https://moocafisio.com.br/dashboard');
  await page.waitForTimeout(3000);

  // Click on "DETALHES TÉCNICOS PARA SUPORTE" if present
  try {
    const errorDetails = await page.textContent('.text-red-600, pre, [data-testid="error-boundary-details"], p');
    console.log("Error details on page:", errorDetails);
  } catch (e) {}

  await browser.close();
})();
