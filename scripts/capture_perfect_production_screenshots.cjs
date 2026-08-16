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

  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.type(), msg.text()));

  console.log('1. Acessando https://www.moocafisio.com.br/login ...');
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  console.log('2. Preenchendo credenciais...');
  await page.fill('input[type="email"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('input[type="password"]', 'Yukari30@');
  await page.click('button[type="submit"]');

  console.log('3. Aguardando login ser processado...');
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30000 }).catch((e) => {
    console.log('URL após login timeout:', e.message);
  });
  await page.waitForTimeout(6000);

  console.log('URL atual:', page.url());

  // 4. Navegando para Wiki
  console.log('4. Navegando para /wiki ...');
  await page.goto('https://www.moocafisio.com.br/wiki', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);

  // Clica na aba Artigos / Evidências
  console.log('4.1 Clicando na aba de Artigos/Evidências...');
  const papersTab = page.locator('button:has-text("Artigos"), button:has-text("Evidências"), button:has-text("Papers")').first();
  if (await papersTab.isVisible({ timeout: 5000 }).catch(() => false)) {
    await papersTab.click();
    await page.waitForTimeout(4000);
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_evidence.png'), fullPage: false });
  console.log('Screenshot final_wiki_evidence.png capturado!');

  // 5. Clica no Journal Club
  console.log('5. Clicando na aba Journal Club...');
  const jcButton = page.locator('button:has-text("Journal Club")').first();
  if (await jcButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    await jcButton.click();
    await page.waitForTimeout(4000);
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_journal_club.png'), fullPage: false });
  console.log('Screenshot final_wiki_journal_club.png capturado!');

  // 6. Capturar Biblioteca de Exercícios
  console.log('6. Navegando para /exercises ...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  console.log('Exercises URL:', page.url());
  await page.screenshot({ path: path.join(screenshotsDir, 'final_exercises_library.png'), fullPage: false });
  console.log('Screenshot final_exercises_library.png capturado!');

  // Clica na Calculadora de 1RM
  console.log('7. Abrindo Calculadora 1RM...');
  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await calcBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(screenshotsDir, 'final_calculator_modal.png'), fullPage: false });
    const closeBtn = page.locator('button:has-text("Fechar")').first();
    if (await closeBtn.isVisible()) await closeBtn.click();
  }

  // 8. Capturar Central de Inteligência
  console.log('8. Navegando para /inteligencia ...');
  await page.goto('https://www.moocafisio.com.br/inteligencia', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'final_ia_central.png'), fullPage: false });
  console.log('Screenshot final_ia_central.png capturado!');

  await browser.close();
  console.log('Todas as capturas foram concluídas!');
}

main().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
