const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function main() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1.5
  });

  const page = await context.newPage();

  console.log('Login...');
  await page.goto('https://moocafisio.com.br/auth/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.locator('button:has-text("Entrar"), button[type="submit"]').first().click();
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(4000);

  // 1. Calculadora 1RM no /exercises
  console.log('Acessando /exercises para abrir modal Calculadora 1RM...');
  await page.goto('https://moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);

  const calcBtn = page.locator('button:has-text("Calculadora 1RM"), button:has-text("1RM")').first();
  if (await calcBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await calcBtn.click();
    await page.waitForTimeout(1500);
    console.log('Capturando real_03_load_calculator.png...');
    await page.screenshot({ path: path.join(screenshotsDir, 'real_03_load_calculator.png') });
    
    // Fecha modal
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
    await page.waitForTimeout(1000);
  }

  // 2. Traduzir Artigo em Protocolo no /wiki
  console.log('Acessando /wiki para abrir modal Traduzir Protocolo...');
  await page.goto('https://moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);

  const protocolBtn = page.locator('button:has-text("Traduzir em Protocolo"), button:has-text("Protocolo")').first();
  if (await protocolBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
    await protocolBtn.click();
    await page.waitForTimeout(1500);
    console.log('Capturando real_07_protocol_dialog.png...');
    await page.screenshot({ path: path.join(screenshotsDir, 'real_07_protocol_dialog.png') });
  }

  await browser.close();
  console.log('Modais capturados!');
}

main().catch(console.error);
