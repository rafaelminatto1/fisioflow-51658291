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

  page.on('console', msg => console.log('CONSOLE:', msg.type(), msg.text()));

  console.log('1. Acessando tela de login...');
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  console.log('2. Preenchendo credenciais...');
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.click('button[type="submit"]');

  console.log('3. Aguardando login...');
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 20000 });
  await page.waitForTimeout(4000);

  // 4. Capturar Evidências Científicas (/wiki?view=papers)
  console.log('4. Navegando para /wiki?view=papers ...');
  await page.goto('https://www.moocafisio.com.br/wiki?view=papers', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  console.log('URL Wiki Papers:', page.url());
  
  // Aguarda carregar cards ou tabela
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_evidence.png'), fullPage: false });
  console.log('Screenshot final_wiki_evidence.png capturado!');

  // 5. Capturar Journal Club (/wiki?view=journal-club)
  console.log('5. Navegando para /wiki?view=journal-club ...');
  await page.goto('https://www.moocafisio.com.br/wiki?view=journal-club', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  console.log('URL Journal Club:', page.url());
  await page.screenshot({ path: path.join(screenshotsDir, 'final_wiki_journal_club.png'), fullPage: false });
  console.log('Screenshot final_wiki_journal_club.png capturado!');

  // 6. Capturar Exercícios (/exercises)
  console.log('6. Navegando para /exercises ...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'final_exercises_library.png'), fullPage: false });
  console.log('Screenshot final_exercises_library.png capturado!');

  // 7. Capturar Inteligência (/inteligencia)
  console.log('7. Navegando para /inteligencia ...');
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
