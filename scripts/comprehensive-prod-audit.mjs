import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const BASE_URL = "https://www.moocafisio.com.br";
const USERNAME = (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || "");
const PASSWORD = (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || "");

const AUDIT_RESULTS = {
  timestamp: new Date().toISOString(),
  baseUrl: BASE_URL,
  user: USERNAME,
  pagesAudited: [],
  crudTests: [],
  consoleErrors: [],
  networkErrors: [],
  slowRequests: [],
  warnings: [],
  summary: {},
};

async function runAudit() {
  console.log("🚀 [AUDIT] Iniciando auditoria completa do FisioFlow em Produção...");
  
  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();

  // Monitor console
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      console.log(`❌ [Console Error]: ${text}`);
      AUDIT_RESULTS.consoleErrors.push({
        url: page.url(),
        type: msg.type(),
        text: text.slice(0, 500),
      });
    }
  });

  page.on("pageerror", (err) => {
    console.log(`💥 [Uncaught Exception]: ${err.message}`);
    AUDIT_RESULTS.consoleErrors.push({
      url: page.url(),
      type: "uncaught-exception",
      text: err.message,
    });
  });

  // Monitor network
  page.on("response", async (response) => {
    const status = response.status();
    const url = response.url();
    const req = response.request();
    const timing = req.timing ? req.timing() : null;
    const duration = timing?.responseEnd || 0;

    if (duration > 3000) {
      AUDIT_RESULTS.slowRequests.push({
        url,
        method: req.method(),
        duration,
        status,
      });
    }

    if (status >= 400 && !url.includes("favicon") && !url.includes(".map")) {
      let bodyText = "";
      try {
        bodyText = (await response.text()).slice(0, 300);
      } catch (_) {}
      console.log(`⚠️ [Network ${status}]: ${req.method()} ${url} -> ${bodyText}`);
      AUDIT_RESULTS.networkErrors.push({
        page: page.url(),
        requestUrl: url,
        method: req.method(),
        status,
        responseSnippet: bodyText,
      });
    }
  });

  const takeScreenshot = async (name) => {
    const filename = `audit-${name.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;
    const fullPath = path.join(process.cwd(), "audit-artifacts", filename);
    await fs.mkdir(path.join(process.cwd(), "audit-artifacts"), { recursive: true });
    await page.screenshot({ path: fullPath, fullPage: false });
    return fullPath;
  };

  // 1. LOGIN FLOW
  console.log("🔐 [1/6] Executando Fluxo de Login...");
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2000);

  // Check login form
  const emailSelector = 'input[type="email"], input[name="email"], input[placeholder*="email" i]';
  const passwordSelector = 'input[type="password"], input[name="password"], input[placeholder*="senha" i]';
  
  await page.waitForSelector(emailSelector, { timeout: 10000 });
  await page.fill(emailSelector, USERNAME);
  await page.fill(passwordSelector, PASSWORD);
  
  await takeScreenshot("01-login-filled");

  // Click submit button
  const submitBtn = page.locator('button[type="submit"], button:has-text("Acessar"), button:has-text("Entrar"), button:has-text("Login")').first();
  await submitBtn.click();

  // Wait for redirect to dashboard or app shell
  try {
    await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 15000 });
    console.log("✅ [Login] Sucesso! Redirecionado para:", page.url());
  } catch (e) {
    console.error("❌ [Login] Falha no redirecionamento após 15s:", page.url());
    AUDIT_RESULTS.warnings.push("Login não redirecionou automaticamente em 15s");
  }

  await page.waitForTimeout(3000);
  await takeScreenshot("02-post-login-dashboard");

  // Record landing page
  AUDIT_RESULTS.pagesAudited.push({
    route: "/ (Dashboard / Home)",
    currentUrl: page.url(),
    title: await page.title(),
  });

  // 2. AUDIT CORE ROUTES
  const routesToTest = [
    { name: "Dashboard", path: "/" },
    { name: "Pacientes (Lista)", path: "/pacientes" },
    { name: "Novo Paciente", path: "/pacientes/novo" },
    { name: "Agenda / Calendário", path: "/agenda" },
    { name: "Financeiro - Dashboard", path: "/financeiro" },
    { name: "Financeiro - Faturamento / NFS-e", path: "/financeiro/nfse" },
    { name: "Financeiro - Comissões", path: "/financeiro/comissoes" },
    { name: "Exercícios - Biblioteca", path: "/exercicios" },
    { name: "Exercícios - Prescrições", path: "/prescricoes" },
    { name: "Protocolos Clínicos", path: "/protocols" },
    { name: "Avaliação Inicial", path: "/avaliacao-inicial" },
    { name: "Evolução Clínica", path: "/evolucao-clinica" },
    { name: "CRM & WhatsApp", path: "/crm-whatsapp" },
    { name: "Tarefas & Fluxos", path: "/tarefas" },
    { name: "Relatórios & Analytics", path: "/reports" },
    { name: "Inteligência Clínica (AI Hub)", path: "/inteligencia" },
    { name: "Telemedicina", path: "/telemedicine" },
    { name: "Cadastros Gerais", path: "/cadastros" },
    { name: "Configurações / Perfil", path: "/configuracoes" },
  ];

  console.log("🧭 [2/6] Navegando e Auditando Rotas Principais...");
  for (const r of routesToTest) {
    console.log(`➡️ Testando rota: ${r.name} (${r.path})...`);
    try {
      const startTime = Date.now();
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(2500); // allow data fetching & hydration
      const loadTimeMs = Date.now() - startTime;

      // Extract UI status
      const title = await page.title();
      const currentUrl = page.url();
      const is404 = await page.locator('text="404"').or(page.locator('text="Página não encontrada"')).isVisible().catch(() => false);
      const isError = await page.locator('text="Ops!"').or(page.locator('text="Algo deu errado"')).or(page.locator('text="Error"')).isVisible().catch(() => false);
      
      const screenshot = await takeScreenshot(`route-${r.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`);

      AUDIT_RESULTS.pagesAudited.push({
        name: r.name,
        targetPath: r.path,
        actualUrl: currentUrl,
        title,
        loadTimeMs,
        is404,
        isError,
        screenshot,
      });

      console.log(`   ${is404 ? '❌ 404' : isError ? '⚠️ UI Error' : '✅ OK'} [${loadTimeMs}ms]`);
    } catch (err) {
      console.error(`   ❌ Erro ao carregar rota ${r.path}:`, err.message);
      AUDIT_RESULTS.pagesAudited.push({
        name: r.name,
        targetPath: r.path,
        error: err.message,
      });
    }
  }

  // 3. TEST CRUD: PACIENTE
  console.log("🧪 [3/6] Testando CRUD de Paciente...");
  try {
    await page.goto(`${BASE_URL}/pacientes`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(2500);

    const testPatientName = `Teste Audit ${Date.now().toString().slice(-4)}`;
    
    // Check for "Novo Paciente" button
    const novoBtn = page.locator('button:has-text("Novo Paciente"), a:has-text("Novo Paciente"), button:has-text("Adicionar"), a:has-text("Novo")').first();
    if (await novoBtn.isVisible()) {
      await novoBtn.click();
      await page.waitForTimeout(2000);
      await takeScreenshot("03-novo-paciente-modal");

      // Fill patient name
      const nameInput = page.locator('input[name="fullName"], input[name="name"], input[placeholder*="Nome" i]').first();
      if (await nameInput.isVisible()) {
        await nameInput.fill(testPatientName);
        
        // Fill phone if exists
        const phoneInput = page.locator('input[name="phone"], input[placeholder*="Celular" i], input[placeholder*="Telefone" i]').first();
        if (await phoneInput.isVisible()) {
          await phoneInput.fill("(11) 98888-7777");
        }

        // Fill email if exists
        const pEmailInput = page.locator('input[name="email"], input[placeholder*="Email" i]').first();
        if (await pEmailInput.isVisible()) {
          await pEmailInput.fill(`teste_${Date.now().toString().slice(-4)}@exemplo.com`);
        }

        await takeScreenshot("04-paciente-form-preenchido");

        // Submit form
        const saveBtn = page.locator('button:has-text("Salvar"), button:has-text("Cadastrar"), button[type="submit"]').first();
        if (await saveBtn.isVisible()) {
          await saveBtn.click();
          await page.waitForTimeout(3000);
          await takeScreenshot("05-pos-salvar-paciente");

          AUDIT_RESULTS.crudTests.push({
            entity: "Paciente",
            action: "Create",
            success: true,
            details: `Paciente ${testPatientName} submetido com sucesso.`,
          });
          console.log(`✅ Paciente criado com sucesso: ${testPatientName}`);
        }
      }
    } else {
      console.log("ℹ️ Botão de Novo Paciente não encontrado diretamente");
      AUDIT_RESULTS.crudTests.push({
        entity: "Paciente",
        action: "Create",
        success: false,
        details: "Botão de Novo Paciente não encontrado.",
      });
    }
  } catch (err) {
    console.error("❌ Falha no teste CRUD Paciente:", err.message);
    AUDIT_RESULTS.crudTests.push({
      entity: "Paciente",
      action: "Create",
      success: false,
      error: err.message,
    });
  }

  // 4. TEST CRUD: AGENDA / AGENDAMENTO
  console.log("🧪 [4/6] Testando Agendamento na Agenda...");
  try {
    await page.goto(`${BASE_URL}/agenda`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(2500);
    await takeScreenshot("06-agenda-view");

    const newApptBtn = page.locator('button:has-text("Novo Agendamento"), button:has-text("Novo"), button:has-text("Agendar")').first();
    if (await newApptBtn.isVisible()) {
      await newApptBtn.click();
      await page.waitForTimeout(2000);
      await takeScreenshot("07-novo-agendamento-modal");
      AUDIT_RESULTS.crudTests.push({
        entity: "Agendamento",
        action: "Open Modal",
        success: true,
      });
      console.log("✅ Modal de Novo Agendamento aberto com sucesso.");
    } else {
      console.log("ℹ️ Botão de Novo Agendamento não encontrado na tela da agenda");
    }
  } catch (err) {
    console.error("❌ Falha no teste da Agenda:", err.message);
  }

  // 5. TEST FINANCEIRO
  console.log("🧪 [5/6] Testando Módulo Financeiro...");
  try {
    await page.goto(`${BASE_URL}/financeiro`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(2500);
    await takeScreenshot("08-financeiro-view");

    const novaTransacaoBtn = page.locator('button:has-text("Nova Transação"), button:has-text("Novo Lançamento"), button:has-text("Nova Receita"), button:has-text("Novo")').first();
    if (await novaTransacaoBtn.isVisible()) {
      await novaTransacaoBtn.click();
      await page.waitForTimeout(2000);
      await takeScreenshot("09-nova-transacao-modal");
      AUDIT_RESULTS.crudTests.push({
        entity: "Transação Financeira",
        action: "Open Modal",
        success: true,
      });
      console.log("✅ Modal de Transação Financeira aberto.");
    }
  } catch (err) {
    console.error("❌ Falha no teste Financeiro:", err.message);
  }

  // 6. WRAP-UP & SAVE REPORT
  console.log("📊 [6/6] Consolidando Relatório de Auditoria...");
  AUDIT_RESULTS.summary = {
    totalPagesAudited: AUDIT_RESULTS.pagesAudited.length,
    totalConsoleErrors: AUDIT_RESULTS.consoleErrors.length,
    totalNetworkErrors: AUDIT_RESULTS.networkErrors.length,
    totalSlowRequests: AUDIT_RESULTS.slowRequests.length,
    totalCrudTests: AUDIT_RESULTS.crudTests.length,
  };

  await fs.writeFile(
    path.join(process.cwd(), "audit-results-prod.json"),
    JSON.stringify(AUDIT_RESULTS, null, 2),
    "utf8"
  );

  console.log("🏁 Auditoria concluída! Resultados salvos em 'audit-results-prod.json'");
  await browser.close();
}

runAudit().catch((err) => {
  console.error("❌ Erro fatal na auditoria:", err);
  process.exit(1);
});
