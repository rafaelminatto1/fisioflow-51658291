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

  console.log('1. Navegando para https://moocafisio.com.br ...');
  await page.goto('https://moocafisio.com.br/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(screenshotsDir, '01_login.png'), fullPage: false });
  console.log('Screenshot 01_login salvo.');

  console.log('2. Realizando Login...');
  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
  const passInput = page.locator('input[type="password"], input[name="password"]').first();

  if (await emailInput.isVisible()) {
    await emailInput.fill((process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
    await passInput.fill((process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
    
    const submitBtn = page.locator('button[type="submit"], button:has-text("Entrar"), button:has-text("Login")').first();
    await submitBtn.click();
    console.log('Botão de login clicado, aguardando redirecionamento...');
    await page.waitForTimeout(6000);
  }

  // Captura Dashboard
  await page.screenshot({ path: path.join(screenshotsDir, '02_dashboard.png'), fullPage: false });
  console.log('Screenshot 02_dashboard salvo.');

  // 3. Navega para Biblioteca de Exercícios (/exercises)
  console.log('3. Navegando para /exercises ...');
  await page.goto('https://moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, '03_exercises_library.png'), fullPage: false });
  console.log('Screenshot 03_exercises_library salvo.');

  // 4. Abrir Calculadora de 1RM
  console.log('4. Abrindo Calculadora 1RM...');
  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible()) {
    await calcBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(screenshotsDir, '04_load_calculator_modal.png'), fullPage: false });
    console.log('Screenshot 04_load_calculator_modal salvo.');
    // Fecha modal
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
    await page.waitForTimeout(500);
  }

  // 5. Navega para Wiki / Journal Club
  console.log('5. Navegando para /wiki ...');
  await page.goto('https://moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, '05_wiki_evidence.png'), fullPage: false });
  console.log('Screenshot 05_wiki_evidence salvo.');

  // Clica na aba Journal Club
  const journalClubBtn = page.locator('button:has-text("Journal Club")').first();
  if (await journalClubBtn.isVisible()) {
    await journalClubBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(screenshotsDir, '06_wiki_journal_club.png'), fullPage: false });
    console.log('Screenshot 06_wiki_journal_club salvo.');
  }

  await browser.close();
  console.log('Todos os screenshots capturados com sucesso!');
}

run().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
