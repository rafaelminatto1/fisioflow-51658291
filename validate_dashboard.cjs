const { chromium } = require('playwright');

(async () => {
  console.log("🚀 Iniciando validação no ambiente de produção https://moocafisio.com.br...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  try {
    console.log("1. Acessando https://moocafisio.com.br/auth...");
    await page.goto('https://moocafisio.com.br/auth', { waitUntil: 'networkidle', timeout: 30000 });

    console.log("2. Preenchendo credenciais de login...");
    await page.waitForSelector('[data-testid="auth-email-input"], input[type="email"]', { timeout: 10000 });
    await page.fill('[data-testid="auth-email-input"], input[type="email"]', 'rafael.minatto@yahoo.com.br');
    await page.fill('[data-testid="auth-password-input"], input[type="password"]', 'Yukari30@');
    
    console.log("3. Clicando em Entrar...");
    await page.click('[data-testid="auth-submit-button"], button[type="submit"]');

    console.log("4. Aguardando autenticação e redirecionamento...");
    await page.waitForTimeout(5000);

    console.log("5. Navegando para o Dashboard 360° (/dashboard)...");
    await page.goto('https://moocafisio.com.br/dashboard', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    console.log("6. Capturando screenshot da visão geral do Dashboard 360°...");
    await page.screenshot({ path: 'dashboard_production_overview.png', fullPage: false });

    console.log("7. Navegando na aba Desfechos Clínicos (?tab=outcomes)...");
    await page.goto('https://moocafisio.com.br/dashboard?tab=outcomes', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'dashboard_production_outcomes.png', fullPage: false });

    console.log("8. Navegando na aba Engajamento (?tab=engagement)...");
    await page.goto('https://moocafisio.com.br/dashboard?tab=engagement', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'dashboard_production_engagement.png', fullPage: false });

    console.log("9. Navegando na aba Saúde Operacional (?tab=operations)...");
    await page.goto('https://moocafisio.com.br/dashboard?tab=operations', { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'dashboard_production_operations.png', fullPage: false });

    console.log("✅ Validação concluída com sucesso no ambiente de produção!");
  } catch (err) {
    console.error("❌ Erro durante a validação:", err);
    await page.screenshot({ path: 'dashboard_production_error.png' }).catch(() => {});
  } finally {
    await browser.close();
  }
})();
