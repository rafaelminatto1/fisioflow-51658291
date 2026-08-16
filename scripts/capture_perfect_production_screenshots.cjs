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
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5
  });

  const page = await context.newPage();

  console.log('1. Acessando https://www.moocafisio.com.br/login ...');
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  console.log('2. Preenchendo credenciais...');
  await page.fill('input[type="email"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('input[type="password"]', 'Yukari30@');
  await page.click('button[type="submit"]');

  console.log('3. Aguardando login ser processado...');
  // Aguarda sair de /login ou aguarda navegação
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30000 }).catch((e) => {
    console.log('URL ainda em login ou erro no timeout de URL:', e.message);
  });
  await page.waitForTimeout(5000);

  const currentUrl = page.url();
  console.log('URL atual após login:', currentUrl);

  // 4. Capturar Wiki / Evidências
  console.log('4. Navegando para /wiki ...');
  await page.goto('https://www.moocafisio.com.br/wiki', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  console.log('Wiki URL:', page.url());
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_evidence.png'), fullPage: false });

  // Clica no Journal Club
  console.log('5. Clicando na aba Journal Club...');
  const jcButton = page.locator('button:has-text("Journal Club")').first();
  if (await jcButton.isVisible({ timeout: 4000 }).catch(() => false)) {
    await jcButton.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_journal_club.png'), fullPage: false });
  }

  // 6. Capturar Biblioteca de Exercícios
  console.log('6. Navegando para /exercises ...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  console.log('Exercises URL:', page.url());
  await page.screenshot({ path: path.join(screenshotsDir, 'final_exercises_library.png'), fullPage: false });

  // Clica na Calculadora de 1RM
  console.log('7. Abrindo Calculadora 1RM...');
  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
    await calcBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(screenshotsDir, 'final_calculator_modal.png'), fullPage: false });
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
  }

  // 8. Capturar Central de Inteligência
  console.log('8. Navegando para /inteligencia ...');
  await page.goto('https://www.moocafisio.com.br/inteligencia', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'final_ia_central.png'), fullPage: false });

  await browser.close();
  console.log('Screenshots capturados com sucesso!');
}

main().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
