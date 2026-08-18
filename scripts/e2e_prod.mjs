import { chromium } from 'playwright';

(async () => {
  console.log("Iniciando validação visual em produção...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();
  
  const artifactDir = process.env.ARTIFACT_DIR || "/home/rafael/.gemini/antigravity/brain/d7d054c7-4c02-4675-a15f-bd2326cb9936/scratch";

  console.log("Navegando para a página de login...");
  await page.goto('https://www.moocafisio.com.br/login', { waitUntil: 'networkidle' });
  
  console.log("Preenchendo credenciais...");
  await page.fill('input[type="email"]', (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || ""));
  await page.fill('input[type="password"]', (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || ""));
  await page.click('button[type="submit"]');
  
  console.log("Aguardando login e redirecionamento...");
  await page.waitForNavigation({ waitUntil: 'networkidle' });
  
  console.log("Navegando para Testes Clínicos...");
  await page.goto('https://www.moocafisio.com.br/clinical-tests', { waitUntil: 'networkidle' });
  
  console.log("Aguardando os cards carregarem (remover skeleton)...");
  await page.waitForSelector('.group.flex.flex-col', { state: 'visible', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);
  
  console.log("Tirando screenshot da grid...");
  await page.screenshot({ path: `${artifactDir}/grid_producao.png` });
  
  console.log("Aplicando filtros/pesquisa...");
  await page.fill('input[placeholder*="Buscar"]', 'Cervical');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${artifactDir}/busca_producao.png` });
  
  console.log("Abrindo um card (Modal)...");
  // Clicar no primeiro card visível
  await page.click('button.group:has(h3)');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${artifactDir}/modal_producao.png` });
  
  console.log("Validação finalizada!");
  await browser.close();
})();
