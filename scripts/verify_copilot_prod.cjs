const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log("1. Navegando para https://moocafisio.com.br/login...");
  await page.goto("https://moocafisio.com.br/login", { waitUntil: "networkidle", timeout: 45000 });

  console.log("2. Preenchendo credenciais...");
  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i], input[placeholder*="E-mail" i]').first();
  await emailInput.fill("rafael.minatto@yahoo.com.br");

  const passInput = page.locator('input[type="password"], input[name="password"]').first();
  await passInput.fill("Yukari30@");

  const submitButton = page.locator('button[type="submit"], button:has-text("Entrar"), button:has-text("Acessar")').first();
  await submitButton.click();

  console.log("3. Aguardando login...");
  await page.waitForTimeout(5000);
  await page.goto("https://moocafisio.com.br/agenda", { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(3000);

  console.log("4. Abrindo Copiloto IA...");
  // Se o chat já não estiver aberto, clica no botão flutuante
  const toggleBtn = page.locator('button[title*="Copiloto" i], button:has(svg.lucide-brain-circuit)').first();
  if (await toggleBtn.isVisible()) {
    await toggleBtn.click();
    await page.waitForTimeout(1500);
  }

  console.log("5. Enviando pergunta: Protocolo LCA (Semanas 1-4)...");
  const quickPromptBtn = page.locator('button:has-text("Protocolo LCA (Semanas 1-4)")').first();
  if (await quickPromptBtn.isVisible()) {
    await quickPromptBtn.click();
  } else {
    const chatInput = page.locator('input[placeholder*="Perguntar ao" i], input[placeholder*="@paciente" i]').first();
    await chatInput.fill("Protocolo LCA (Semanas 1-4)");
    const sendBtn = page.locator('button:has(svg.lucide-send)').first();
    await sendBtn.click();
  }

  console.log("6. Aguardando resposta do Copiloto...");
  try {
    await page.waitForSelector('text=Processando via', { state: 'attached', timeout: 5000 }).catch(() => {});
    await page.waitForSelector('text=Processando via', { state: 'detached', timeout: 50000 });
  } catch (e) {
    console.log("Timeout aguardando detached, esperando 10s adicionais...");
    await page.waitForTimeout(10000);
  }
  await page.waitForTimeout(3000);

  // Captura o texto exato da última mensagem da IA
  const aiMessageBubble = page.locator('.flex.flex-col.gap-1.items-start').last();
  const fullText = await aiMessageBubble.innerText().catch(() => "");
  console.log("=== RESPOSTA COMPLETA DA IA EM PRODUÇÃO ===");
  console.log(fullText);
  console.log("=========================================");

  // Scroll to the top of the chat messages container to see the start of the response
  await page.evaluate(() => {
    const scrollable = document.querySelector('.overflow-y-auto');
    if (scrollable) scrollable.scrollTop = 0;
  });
  await page.waitForTimeout(1000);
  const screenshotTopPath = path.resolve(__dirname, "../copilot_production_top.png");
  await page.screenshot({ path: screenshotTopPath, fullPage: false });

  await browser.close();
})().catch((err) => {
  console.error("Erro na verificação:", err);
  process.exit(1);
});
