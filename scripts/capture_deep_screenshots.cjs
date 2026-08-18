const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function run() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });

  const page = await context.newPage();

  console.log('1. Acessando login...');
  await page.goto('https://moocafisio.com.br/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);

  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
  const passInput = page.locator('input[type="password"], input[name="password"]').first();

  if (await emailInput.isVisible()) {
    await emailInput.fill((process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
    await passInput.fill((process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
    
    const submitBtn = page.locator('button[type="submit"], button:has-text("Entrar"), button:has-text("Login")').first();
    await submitBtn.click();
    console.log('Login submetido...');
    // Aguarda carregar o dashboard
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(5000);
  }

  console.log('Salvando prod_01_dashboard.png...');
  await page.screenshot({ path: path.join(screenshotsDir, 'prod_01_dashboard.png') });

  // 2. Biblioteca de Exercícios
  console.log('Navegando para /exercises...');
  await page.goto('https://moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'prod_02_exercises_with_quick_selector.png') });

  // Abrir Calculadora de 1RM
  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible()) {
    console.log('Abrindo Calculadora 1RM...');
    await calcBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(screenshotsDir, 'prod_03_load_calculator.png') });
    
    // Fecha modal
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
    await page.waitForTimeout(1000);
  }

  // 3. Wiki Clínica & EBP
  console.log('Navegando para /wiki...');
  await page.goto('https://moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'prod_04_wiki_evidence_workspace.png') });

  // Clica no Journal Club
  const journalClubBtn = page.locator('button:has-text("Journal Club")').first();
  if (await journalClubBtn.isVisible()) {
    console.log('Acessando aba Journal Club...');
    await journalClubBtn.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(screenshotsDir, 'prod_05_wiki_journal_club.png') });
  }

  await browser.close();
  console.log('Captura profunda concluída!');
}

run().catch(err => {
  console.error('Erro na captura profunda:', err);
  process.exit(1);
});
