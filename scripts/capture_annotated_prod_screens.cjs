const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function main() {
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
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1.5 // Alta definição para o PDF
  });

  const page = await context.newPage();

  console.log('1. Acessando https://moocafisio.com.br/auth/login ...');
  await page.goto('https://moocafisio.com.br/auth/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Preenche formulário de login
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  const submitBtn = page.locator('button:has-text("Entrar"), button[type="submit"]').first();
  await submitBtn.click();
  
  console.log('Aguardando autenticação e redirecionamento...');
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(4000);

  // 1. Dashboard
  console.log('Capturando real_01_dashboard.png...');
  await page.screenshot({ path: path.join(screenshotsDir, 'real_01_dashboard.png'), fullPage: false });

  // 2. Biblioteca de Exercícios (/exercises)
  console.log('Navegando para /exercises ...');
  await page.goto('https://moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  console.log('Capturando real_02_exercises_library.png...');
  await page.screenshot({ path: path.join(screenshotsDir, 'real_02_exercises_library.png'), fullPage: false });

  // 3. Abrir e preencher Calculadora de 1RM
  console.log('Abrindo Calculadora de 1RM...');
  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await calcBtn.click();
    await page.waitForTimeout(1000);
    
    // Preenche valores na calculadora
    const weightInput = page.locator('input[type="number"]').first();
    if (await weightInput.isVisible()) {
      await weightInput.fill('100');
    }
    await page.waitForTimeout(1000);
    console.log('Capturando real_03_load_calculator.png...');
    await page.screenshot({ path: path.join(screenshotsDir, 'real_03_load_calculator.png'), fullPage: false });
    
    // Fecha modal
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
    await page.waitForTimeout(500);
  }

  // 4. Navegar para Wiki (/wiki)
  console.log('Navegando para /wiki ...');
  await page.goto('https://moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  console.log('Capturando real_04_wiki_evidence.png...');
  await page.screenshot({ path: path.join(screenshotsDir, 'real_04_wiki_evidence.png'), fullPage: false });

  // 5. Journal Club
  console.log('Acessando aba Journal Club...');
  const journalClubBtn = page.locator('button:has-text("Journal Club")').first();
  if (await journalClubBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
    await journalClubBtn.click();
    await page.waitForTimeout(2500);
    console.log('Capturando real_05_journal_club.png...');
    await page.screenshot({ path: path.join(screenshotsDir, 'real_05_journal_club.png'), fullPage: false });
  }

  // 6. Central de Inteligência (/inteligencia)
  console.log('Navegando para /inteligencia ...');
  await page.goto('https://moocafisio.com.br/inteligencia', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  console.log('Capturando real_06_ia_central.png...');
  await page.screenshot({ path: path.join(screenshotsDir, 'real_06_ia_central.png'), fullPage: false });

  await browser.close();
  console.log('Todos os screenshots reais em produção capturados com sucesso!');
}

main().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
