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
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.click('button[type="submit"]');

  console.log('3. Aguardando login ser processado...');
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30000 }).catch((e) => {
    console.log('URL após login timeout:', e.message);
  });
  await page.waitForTimeout(5000);

  // 1. Central de Inteligência
  console.log('4. Capturando Central de Inteligência (/inteligencia)...');
  await page.goto('https://www.moocafisio.com.br/inteligencia', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'final_ia_central.png'), fullPage: false });
  console.log('Screenshot final_ia_central.png capturado!');

  // 2. Wiki / Artigos e Evidências
  console.log('5. Navegando para /wiki ...');
  await page.goto('https://www.moocafisio.com.br/wiki', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);

  const papersTab = page.locator('button:has-text("Artigos"), button:has-text("Evidências")').first();
  if (await papersTab.isVisible({ timeout: 5000 }).catch(() => false)) {
    await papersTab.click();
    await page.waitForTimeout(4000);
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_evidence.png'), fullPage: false });
  console.log('Screenshot final_wiki_evidence.png capturado!');

  // 3. Journal Club (com sessões ativas do Neon DB)
  console.log('6. Clicando na aba Journal Club...');
  const jcButton = page.locator('button:has-text("Journal Club")').first();
  if (await jcButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    await jcButton.click();
    await page.waitForTimeout(4000);
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_journal_club.png'), fullPage: false });
  console.log('Screenshot final_wiki_journal_club.png capturado!');

  // 4. Biblioteca de Exercícios & Calculadora de 1RM
  console.log('7. Navegando para /exercises ...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'final_exercises_library.png'), fullPage: false });
  console.log('Screenshot final_exercises_library.png capturado!');

  await browser.close();
  console.log('Todas as capturas foram concluídas!');
}

main().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
