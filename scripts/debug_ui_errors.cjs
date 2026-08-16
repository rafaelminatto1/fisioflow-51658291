const { chromium } = require('playwright');

async function debug() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));
  page.on('pageerror', err => console.log('BROWSER PAGEERROR:', err.message));

  console.log('Login...');
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.fill('input[type="email"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('input[type="password"]', 'Yukari30@');
  await page.click('button[type="submit"]');
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 20000 });
  await page.waitForTimeout(3000);

  console.log('Testando /wiki...');
  await page.goto('https://www.moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  const jcBtn = page.locator('button:has-text("Journal Club")').first();
  if (await jcBtn.isVisible()) {
    console.log('Clicando Journal Club...');
    await jcBtn.click();
    await page.waitForTimeout(3000);
  }

  const wikiError = await page.locator('.error, [role="alert"], :has-text("Erro"), :has-text("erro")').allTextContents().catch(() => []);
  console.log('Textos de alerta na Wiki:', wikiError);

  console.log('Testando /exercises...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  const exercisesError = await page.locator('.error, [role="alert"], :has-text("Erro"), :has-text("erro")').allTextContents().catch(() => []);
  console.log('Textos de alerta em Exercises:', exercisesError);

  await browser.close();
}

debug().catch(console.error);
