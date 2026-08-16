const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function verify() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots/pdf_pages');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const screenshotsRoot = path.resolve(__dirname, '../screenshots');
  function getB64(file) {
    const p = path.join(screenshotsRoot, file);
    return fs.existsSync(p) ? `data:image/png;base64,${fs.readFileSync(p).toString('base64')}` : '';
  }

  const scriptContent = fs.readFileSync(path.resolve(__dirname, 'generate_mcp_clinical_pdf.cjs'), 'utf-8');
  const htmlMatch = scriptContent.match(/const htmlContent = `([\s\S]+?)`;/);
  if (!htmlMatch) {
    console.error('HTML não encontrado no script');
    return;
  }

  let html = htmlMatch[1]
    .replace('${imgExercises}', getB64('rich_screen_4_calc_1rm.png'))
    .replace('${imgWiki}', getB64('rich_screen_2_protocol_modal.png'))
    .replace('${imgJournalClub}', getB64('rich_screen_3_journal_club.png'))
    .replace('${imgIACentral}', getB64('rich_screen_1_ia.png'));

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  const pages = await page.$$('.page');
  console.log(`Encontradas ${pages.length} páginas para verificação.`);

  for (let i = 0; i < pages.length; i++) {
    const pageEl = pages[i];
    const outImg = path.join(screenshotsDir, `page_${i + 1}.png`);
    await pageEl.screenshot({ path: outImg });
    console.log(`Página ${i + 1} capturada em: ${outImg}`);
  }

  await browser.close();
  console.log('Verificação visual concluída com sucesso!');
}

verify().catch(console.error);
