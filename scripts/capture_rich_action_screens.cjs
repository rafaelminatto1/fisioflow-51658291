const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function capture() {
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
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 2
  });

  const page = await context.newPage();

  console.log('1. Acessando https://www.moocafisio.com.br/login ...');
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  console.log('2. Efetuando Login...');
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.click('button[type="submit"]');

  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30000 }).catch(e => console.log(e.message));
  await page.waitForTimeout(5000);

  // -------------------------------------------------------------
  // TELA 1: Central de IA & Inteligência Clínica
  // -------------------------------------------------------------
  console.log('3. Capturando Central de Inteligência (/inteligencia)...');
  await page.goto('https://www.moocafisio.com.br/inteligencia', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(screenshotsDir, 'rich_screen_1_ia.png') });
  console.log('Salvo: rich_screen_1_ia.png');

  // -------------------------------------------------------------
  // TELA 2: Wiki / Evidências com Modal "Traduzir em Protocolo" aberto
  // -------------------------------------------------------------
  console.log('4. Navegando para /wiki ...');
  await page.goto('https://www.moocafisio.com.br/wiki', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);

  const papersTab = page.locator('button:has-text("Artigos"), button:has-text("Evidências")').first();
  if (await papersTab.isVisible({ timeout: 5000 }).catch(() => false)) {
    await papersTab.click();
    await page.waitForTimeout(3000);
  }

  console.log('4.1 Abrindo Modal "Traduzir em Protocolo"...');
  const protocolBtn = page.locator('button:has-text("Protocolo")').first();
  if (await protocolBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await protocolBtn.click();
    await page.waitForTimeout(2000);
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'rich_screen_2_protocol_modal.png') });
  console.log('Salvo: rich_screen_2_protocol_modal.png');

  // -------------------------------------------------------------
  // TELA 3: Journal Club com Sessão de Estudo Ativa
  // -------------------------------------------------------------
  console.log('5. Navegando para /wiki?view=journal-club ...');
  await page.goto('https://www.moocafisio.com.br/wiki?view=journal-club', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);

  const jcButton = page.locator('button:has-text("Journal Club")').first();
  if (await jcButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    await jcButton.click();
    await page.waitForTimeout(3000);
  }

  await page.screenshot({ path: path.join(screenshotsDir, 'rich_screen_3_journal_club.png') });
  console.log('Salvo: rich_screen_3_journal_club.png');

  // -------------------------------------------------------------
  // TELA 4: Biblioteca de Exercícios com Calculadora 1RM Aberta e Calculada
  // -------------------------------------------------------------
  console.log('6. Navegando para /exercises e abrindo Calculadora 1RM...');
  await page.goto('https://www.moocafisio.com.br/exercises', { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);

  const calcBtn = page.locator('button:has-text("Calculadora 1RM")').first();
  if (await calcBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await calcBtn.click();
    await page.waitForTimeout(2000);

    const inputs = await page.locator('input[type="number"]').all();
    if (inputs.length >= 2) {
      await inputs[0].fill('30');
      await inputs[1].fill('8');
      await page.waitForTimeout(1000);
    } else if (inputs.length === 1) {
      await inputs[0].fill('30');
      await page.waitForTimeout(1000);
    }
  }
  await page.screenshot({ path: path.join(screenshotsDir, 'rich_screen_4_calc_1rm.png') });
  console.log('Salvo: rich_screen_4_calc_1rm.png');

  await browser.close();
  console.log('Todas as 4 capturas ricas foram concluídas com sucesso!');
}

capture().catch(err => {
  console.error('Erro na captura rica:', err);
  process.exit(1);
});
