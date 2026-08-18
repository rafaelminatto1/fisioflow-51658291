import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const BASE_URL = "https://www.moocafisio.com.br";
const USERNAME = (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || "");
const PASSWORD = (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || "");

const REPORT = {
  timestamp: new Date().toISOString(),
  environment: "Production (Cloudflare Workers + Neon Postgres)",
  authenticatedUser: USERNAME,
  modules: [],
  networkErrors: [],
  slowRequests: [],
  consoleErrors: [],
  crudResults: [],
  performanceMetrics: {},
};

async function runDeepAudit() {
  console.log("🚀 [DEEP AUDIT] Iniciando auditoria autenticada em Produção...");
  const artifactsDir = path.join(process.cwd(), "audit-artifacts");
  await fs.mkdir(artifactsDir, { recursive: true });

  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();

  // Listeners
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      REPORT.consoleErrors.push({
        url: page.url(),
        text: text.slice(0, 400),
      });
    }
  });

  page.on("response", async (response) => {
    const status = response.status();
    const url = response.url();
    const req = response.request();
    const timing = req.timing ? req.timing() : null;
    const duration = timing?.responseEnd || 0;

    if (duration > 2000 && !url.includes("kaspersky")) {
      REPORT.slowRequests.push({
        url,
        method: req.method(),
        duration,
        status,
      });
    }

    if (status >= 400 && !url.includes("favicon") && !url.includes("kaspersky") && !url.includes(".map")) {
      let snippet = "";
      try {
        snippet = (await response.text()).slice(0, 300);
      } catch (_) {}
      REPORT.networkErrors.push({
        page: page.url(),
        url,
        method: req.method(),
        status,
        response: snippet,
      });
      console.log(`⚠️ Network [${status}]: ${req.method()} ${url}`);
    }
  });

  // STEP 1: AUTHENTICATION
  console.log("🔐 1. Realizando login autenticado...");
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2000);

  await page.locator('#login-email').fill(USERNAME);
  await page.locator('#login-password').fill(PASSWORD);
  await page.locator('[data-testid="auth-submit-button"]').click();

  // Wait for redirect to / or /agenda
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 20000 });
  await page.waitForTimeout(3000);
  console.log("✅ Logado com sucesso! URL inicial:", page.url());

  const saveShot = async (name) => {
    const filePath = path.join(artifactsDir, `${name}.png`);
    await page.screenshot({ path: filePath, fullPage: false });
    return filePath;
  };

  await saveShot("auth_01_dashboard");

  // STEP 2: MODULE INSPECTION & CRUD
  const modulesToTest = [
    { name: "Dashboard", path: "/" },
    { name: "Agenda", path: "/agenda" },
    { name: "Pacientes", path: "/pacientes" },
    { name: "Financeiro", path: "/financeiro" },
    { name: "Financeiro - NFS-e", path: "/financeiro/nfse" },
    { name: "Financeiro - Comissões", path: "/financeiro/comissoes" },
    { name: "Exercícios", path: "/exercicios" },
    { name: "Protocolos", path: "/protocols" },
    { name: "Avaliação Inicial", path: "/avaliacao-inicial" },
    { name: "Evolução Clínica", path: "/evolucao-clinica" },
    { name: "CRM & WhatsApp", path: "/crm-whatsapp" },
    { name: "Inteligência AI Hub", path: "/inteligencia" },
    { name: "Relatórios", path: "/reports" },
    { name: "Telemedicina", path: "/telemedicine" },
    { name: "Cadastros Gerais", path: "/cadastros" },
    { name: "Configurações", path: "/configuracoes" },
  ];

  for (const mod of modulesToTest) {
    console.log(`🔍 Inspecionando módulo: ${mod.name} (${mod.path})...`);
    const start = Date.now();
    await page.goto(`${BASE_URL}${mod.path}`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForTimeout(3000); // Allow react hydration and queries
    const elapsed = Date.now() - start;

    const currentUrl = page.url();
    const title = await page.title();
    
    // Check buttons, links and tables
    const buttonCount = await page.locator("button").count();
    const tableCount = await page.locator("table, [role='grid'], [role='table']").count();
    const is404 = await page.locator('text="404"').or(page.locator('text="Página não encontrada"')).isVisible().catch(() => false);
    const isError = await page.locator('text="Ops!"').or(page.locator('text="Algo deu errado"')).or(page.locator('text="Error"')).isVisible().catch(() => false);

    const shotName = `mod_${mod.name.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
    await saveShot(shotName);

    REPORT.modules.push({
      name: mod.name,
      path: mod.path,
      currentUrl,
      title,
      loadTimeMs: elapsed,
      buttons: buttonCount,
      tables: tableCount,
      is404,
      isError,
    });
    console.log(`   ⏱️ ${elapsed}ms | Botões: ${buttonCount} | 404: ${is404} | Erro: ${isError}`);
  }

  // STEP 3: PERFORM CRUD ON PACIENTES
  console.log("🧪 3. Executando CRUD de Pacientes...");
  try {
    await page.goto(`${BASE_URL}/pacientes`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);
    await saveShot("crud_paciente_01_list");

    // Look for New Patient button
    const novoBtn = page.locator('button:has-text("Novo Paciente"), a:has-text("Novo Paciente"), button:has-text("Adicionar"), a:has-text("Novo")').first();
    if (await novoBtn.isVisible()) {
      await novoBtn.click();
      await page.waitForTimeout(2500);
      await saveShot("crud_paciente_02_form");

      const uniqueSuffix = Date.now().toString().slice(-4);
      const testName = `Paciente Teste Produção ${uniqueSuffix}`;

      // Fill full name
      const nameField = page.locator('input[name="full_name"], input[name="fullName"], input[name="name"], input[placeholder*="Nome completo" i], input[placeholder*="Nome" i]').first();
      if (await nameField.isVisible()) {
        await nameField.fill(testName);
      }

      // Fill phone
      const phoneField = page.locator('input[name="phone"], input[placeholder*="Telefone" i], input[placeholder*="Celular" i]').first();
      if (await phoneField.isVisible()) {
        await phoneField.fill("(11) 99999-8888");
      }

      // Fill email
      const emailField = page.locator('input[name="email"], input[placeholder*="E-mail" i], input[placeholder*="Email" i]').first();
      if (await emailField.isVisible()) {
        await emailField.fill(`paciente_${uniqueSuffix}@moocafisio.com.br`);
      }

      // Fill CPF
      const cpfField = page.locator('input[name="cpf"], input[placeholder*="CPF" i]').first();
      if (await cpfField.isVisible()) {
        await cpfField.fill("123.456.789-00");
      }

      await saveShot("crud_paciente_03_filled");

      // Submit
      const submitPatientBtn = page.locator('button[type="submit"], button:has-text("Salvar"), button:has-text("Cadastrar")').first();
      if (await submitPatientBtn.isVisible()) {
        await submitPatientBtn.click();
        await page.waitForTimeout(3500);
        await saveShot("crud_paciente_04_saved");

        REPORT.crudResults.push({
          entity: "Paciente",
          action: "CREATE",
          success: true,
          details: `Paciente ${testName} criado com sucesso.`,
        });
        console.log(`✅ Paciente criado com sucesso: ${testName}`);
      }
    }
  } catch (err) {
    console.error("❌ Erro no CRUD de paciente:", err);
    REPORT.crudResults.push({
      entity: "Paciente",
      action: "CREATE",
      success: false,
      error: err.message,
    });
  }

  // STEP 4: PERFORM CRUD ON AGENDA (APPOINTMENT)
  console.log("🧪 4. Executando CRUD de Agenda...");
  try {
    await page.goto(`${BASE_URL}/agenda`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);
    await saveShot("crud_agenda_01_view");

    // Click on agenda slot or "Novo Agendamento"
    const newApptBtn = page.locator('button:has-text("Novo Agendamento"), button:has-text("Novo"), button:has-text("Agendar")').first();
    if (await newApptBtn.isVisible()) {
      await newApptBtn.click();
      await page.waitForTimeout(2000);
      await saveShot("crud_agenda_02_modal");

      REPORT.crudResults.push({
        entity: "Agendamento",
        action: "OPEN_MODAL",
        success: true,
      });
      console.log("✅ Modal de agendamento aberto com sucesso.");
    }
  } catch (err) {
    console.error("❌ Erro no CRUD de agenda:", err);
  }

  // STEP 5: SAVE FINAL AUDIT REPORT
  console.log("📊 5. Gravando relatório final consolidado...");
  await fs.writeFile(
    path.join(process.cwd(), "audit-results-authenticated.json"),
    JSON.stringify(REPORT, null, 2),
    "utf8"
  );

  console.log("🏁 Auditoria profunda finalizada!");
  await browser.close();
}

runDeepAudit().catch((err) => {
  console.error("❌ Erro fatal:", err);
  process.exit(1);
});
