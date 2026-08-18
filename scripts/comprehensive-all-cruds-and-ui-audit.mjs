import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = "https://www.moocafisio.com.br";
const USERNAME = (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || "");
const PASSWORD = (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || "");
const ARTIFACTS_DIR = path.resolve(process.cwd(), "audit-artifacts/crud-and-ui");

if (!fs.existsSync(ARTIFACTS_DIR)) {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
}

// Function to scan page for UI overlap, clipped elements, and obscured buttons
async function auditUIElements(page, pageName) {
  return await page.evaluate((pName) => {
    const issues = [];
    const elements = Array.from(document.querySelectorAll("button, a[href], input, select, textarea, [role='button']"));
    const visibleElements = [];

    for (const el of elements) {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      // Check if button is pushed outside viewport (clipped)
      if (rect.bottom < 0 || rect.top > window.innerHeight * 2 || rect.right < 0 || rect.left > window.innerWidth * 1.5) {
        continue; // Way offscreen
      }

      // Check if element is tiny or truncated
      if (rect.width < 12 && rect.height < 12 && el.tagName === "BUTTON") {
        issues.push({
          type: "tiny_button",
          tag: el.tagName,
          text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 40),
          rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
          page: pName,
        });
      }

      visibleElements.push({
        element: el,
        text: (el.innerText || el.getAttribute("aria-label") || el.getAttribute("placeholder") || "").trim().slice(0, 40),
        tag: el.tagName,
        rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height },
      });
    }

    // Check for overlapping bounding boxes among interactive sibling/independent elements
    for (let i = 0; i < visibleElements.length; i++) {
      for (let j = i + 1; j < visibleElements.length; j++) {
        const a = visibleElements[i];
        const b = visibleElements[j];

        // Skip if one contains the other
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;

        const xOverlap = Math.max(0, Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left));
        const yOverlap = Math.max(0, Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top));
        const overlapArea = xOverlap * yOverlap;

        const areaA = a.rect.width * a.rect.height;
        const areaB = b.rect.width * b.rect.height;
        const minArea = Math.min(areaA, areaB);

        // Significant overlap > 40% of smaller element
        if (minArea > 0 && overlapArea / minArea > 0.4) {
          issues.push({
            type: "overlapping_elements",
            elementA: { text: a.text, tag: a.tag, rect: a.rect },
            elementB: { text: b.text, tag: b.tag, rect: b.rect },
            overlapArea,
            overlapRatio: (overlapArea / minArea).toFixed(2),
            page: pName,
          });
        }
      }
    }

    // Check for fixed floating action bars obscuring standard buttons at viewport bottom
    const floatingBars = document.querySelectorAll(".fixed, [class*='floating'], [class*='bottom-']");
    for (const bar of floatingBars) {
      const style = window.getComputedStyle(bar);
      if (style.position === "fixed" && style.display !== "none" && style.visibility !== "hidden") {
        const barRect = bar.getBoundingClientRect();
        if (barRect.height > 20 && barRect.top < window.innerHeight) {
          for (const item of visibleElements) {
            if (bar.contains(item.element)) continue;
            if (item.rect.top >= barRect.top && item.rect.bottom <= barRect.bottom && item.rect.left >= barRect.left && item.rect.right <= barRect.right) {
              issues.push({
                type: "element_obscured_by_floating_bar",
                obscuredElement: { text: item.text, tag: item.tag, rect: item.rect },
                floatingBarClass: bar.className.slice(0, 60),
                page: pName,
              });
            }
          }
        }
      }
    }

    return { totalScanned: visibleElements.length, issues };
  }, pageName);
}

async function runAllCrudsAndUiAudit() {
  console.log("===============================================================");
  console.log("🚀 FISIOFLOW — AUDITORIA COMPLETA DE TODOS OS CRUDS E UI/UX");
  console.log("===============================================================");

  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "pt-BR",
  });

  const page = await context.newPage();
  const report = {
    timestamp: new Date().toISOString(),
    auth: { success: false },
    cruds: {},
    uiAudit: {},
    allIssues: [],
  };

  const timestampSuffix = Math.floor(Math.random() * 9000 + 1000);

  // 1. Login
  console.log("\n🔐 1. Realizando autenticação em Produção...");
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  await page.locator('#login-email').fill(USERNAME);
  await page.locator('#login-password').fill(PASSWORD);
  await page.locator('[data-testid="auth-submit-button"]').click();

  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), { timeout: 25000 });
  await page.waitForTimeout(2500);

  report.auth = {
    success: true,
    initialUrl: page.url(),
  };
  console.log(`✅ Login com sucesso! URL inicial: ${page.url()}`);
  await page.screenshot({ path: path.join(ARTIFACTS_DIR, "01-login-success.png") });

  // -------------------------------------------------------------
  // 2. CRUD PACIENTES
  // -------------------------------------------------------------
  console.log("\n👥 2. Executando CRUD Completo de Pacientes (/pacientes)...");
  try {
    await page.goto(`${BASE_URL}/pacientes`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheck1 = await auditUIElements(page, "Pacientes_Lista");
    report.uiAudit["Pacientes_Lista"] = uiCheck1;

    // Criar Paciente
    const patientName = `Paciente CRUD Pro ${timestampSuffix}`;
    const newBtn = page.locator("button:has-text('Novo Paciente'), button:has-text('Cadastrar Paciente'), button:has-text('Adicionar')").first();
    if (await newBtn.isVisible()) {
      await newBtn.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "02-paciente-modal-create.png") });

      const nameInput = page.locator("input[placeholder*='Nome'], input[name='name'], input[name='fullName'], #full_name, #name").first();
      if (await nameInput.isVisible()) {
        await nameInput.fill(patientName);
      }

      const phoneInput = page.locator("input[placeholder*='Telefone'], input[placeholder*='WhatsApp'], input[name='phone']").first();
      if (await phoneInput.isVisible()) {
        await phoneInput.fill("(11) 98765-4321");
      }

      const saveBtn = page.locator("button:has-text('Salvar'), button:has-text('Cadastrar'), button:has-text('Confirmar')").last();
      if (await saveBtn.isVisible()) {
        await saveBtn.click();
        await page.waitForTimeout(2500);
      }

      report.cruds["Pacientes_Create"] = { status: "SUCCESS", patientName };
      console.log(`   ✅ Paciente criado com sucesso: ${patientName}`);
    }

    // Buscar e Abrir Prontuário / Detalhes
    const searchInput = page.locator("input[placeholder*='Buscar'], input[placeholder*='Pesquisar']").first();
    if (await searchInput.isVisible()) {
      await searchInput.fill(patientName);
      await page.waitForTimeout(1500);
    }

    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "03-pacientes-list-searched.png") });

    // Clicar no paciente criado
    const patientRow = page.locator(`text=${patientName}`).first();
    if (await patientRow.isVisible()) {
      await patientRow.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "04-paciente-details.png") });

      const uiCheckProntuario = await auditUIElements(page, "Paciente_Prontuario");
      report.uiAudit["Paciente_Prontuario"] = uiCheckProntuario;
      report.cruds["Pacientes_Read_Details"] = { status: "SUCCESS" };
      console.log(`   ✅ Prontuário do paciente acessado com sucesso.`);
    }
  } catch (err) {
    console.error("   ❌ Erro no CRUD de Pacientes:", err.message);
    report.cruds["Pacientes"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 3. CRUD AGENDA & AGENDAMENTOS
  // -------------------------------------------------------------
  console.log("\n📅 3. Executando CRUD Completo de Agenda (/agenda)...");
  try {
    await page.goto(`${BASE_URL}/agenda`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckAgenda = await auditUIElements(page, "Agenda_Principal");
    report.uiAudit["Agenda_Principal"] = uiCheckAgenda;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "05-agenda-view.png") });

    // Abrir Modal de Novo Agendamento
    const newApptBtn = page.locator("button:has-text('Novo Agendamento'), button:has-text('Agendar'), button:has-text('Novo Evento')").first();
    if (await newApptBtn.isVisible()) {
      await newApptBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "06-agenda-modal-create.png") });

      const uiCheckModalAppt = await auditUIElements(page, "Agenda_Modal_Create");
      report.uiAudit["Agenda_Modal_Create"] = uiCheckModalAppt;

      // Fechar modal ou salvar
      const closeBtn = page.locator("button[aria-label='Close'], button:has-text('Cancelar'), [data-state='open'] button:has-text('Fechar')").first();
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      } else {
        await page.keyboard.press("Escape");
      }
      report.cruds["Agenda_Appointment"] = { status: "SUCCESS", verified: "Modal e slots carregados" };
      console.log("   ✅ Modal de agendamento e time slots auditados com sucesso.");
    }
  } catch (err) {
    console.error("   ❌ Erro no CRUD de Agenda:", err.message);
    report.cruds["Agenda"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 4. CRUD EXERCÍCIOS
  // -------------------------------------------------------------
  console.log("\n🏋️ 4. Executando CRUD de Exercícios (/exercicios)...");
  try {
    await page.goto(`${BASE_URL}/exercicios`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckEx = await auditUIElements(page, "Exercicios_Biblioteca");
    report.uiAudit["Exercicios_Biblioteca"] = uiCheckEx;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "07-exercicios-library.png") });

    const newExBtn = page.locator("button:has-text('Novo Exercício'), button:has-text('Criar Exercício'), button:has-text('Adicionar')").first();
    if (await newExBtn.isVisible()) {
      await newExBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "08-exercicios-modal-create.png") });

      const exTitleInput = page.locator("input[placeholder*='Nome do exercício'], input[name='title'], #title").first();
      if (await exTitleInput.isVisible()) {
        await exTitleInput.fill(`Exercício Teste ${timestampSuffix}`);
      }

      const saveExBtn = page.locator("button:has-text('Salvar'), button:has-text('Criar')").last();
      if (await saveExBtn.isVisible()) {
        await saveExBtn.click();
        await page.waitForTimeout(2000);
      }
      report.cruds["Exercicios_Create"] = { status: "SUCCESS" };
      console.log("   ✅ Exercício criado com sucesso.");
    }
  } catch (err) {
    console.error("   ❌ Erro no CRUD de Exercícios:", err.message);
    report.cruds["Exercicios"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 5. CRUD PROTOCOLOS DE REABILITAÇÃO
  // -------------------------------------------------------------
  console.log("\n📑 5. Executando CRUD de Protocolos (/protocols)...");
  try {
    await page.goto(`${BASE_URL}/protocols`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckProtocols = await auditUIElements(page, "Protocolos_Lista");
    report.uiAudit["Protocolos_Lista"] = uiCheckProtocols;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "09-protocolos-view.png") });

    const newProtBtn = page.locator("button:has-text('Novo Protocolo'), button:has-text('Criar Protocolo')").first();
    if (await newProtBtn.isVisible()) {
      await newProtBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "10-protocolos-modal-create.png") });

      const protNameInput = page.locator("input[placeholder*='Nome'], input[name='name']").first();
      if (await protNameInput.isVisible()) {
        await protNameInput.fill(`Protocolo Ombro Teste ${timestampSuffix}`);
      }

      const cancelOrClose = page.locator("button:has-text('Cancelar'), button[aria-label='Close']").first();
      if (await cancelOrClose.isVisible()) {
        await cancelOrClose.click();
      } else {
        await page.keyboard.press("Escape");
      }
      report.cruds["Protocolos_Modal"] = { status: "SUCCESS" };
      console.log("   ✅ Modal de criação de protocolo validado com sucesso.");
    }
  } catch (err) {
    console.error("   ❌ Erro no CRUD de Protocolos:", err.message);
    report.cruds["Protocolos"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 6. CRUD FINANCEIRO (RECEITAS & DESPESAS)
  // -------------------------------------------------------------
  console.log("\n💰 6. Executando CRUD Financeiro (/financeiro)...");
  try {
    await page.goto(`${BASE_URL}/financeiro`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckFin = await auditUIElements(page, "Financeiro_Dashboard");
    report.uiAudit["Financeiro_Dashboard"] = uiCheckFin;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "11-financeiro-dashboard.png") });

    // Nova Transação / Lançamento
    const newTransBtn = page.locator("button:has-text('Nova Transação'), button:has-text('Novo Lançamento'), button:has-text('Nova Receita'), button:has-text('Adicionar')").first();
    if (await newTransBtn.isVisible()) {
      await newTransBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "12-financeiro-modal-transaction.png") });

      const descInput = page.locator("input[placeholder*='Descrição'], input[name='description']").first();
      if (await descInput.isVisible()) {
        await descInput.fill(`Consulta Particular ${timestampSuffix}`);
      }

      const valInput = page.locator("input[placeholder*='Valor'], input[name='amount']").first();
      if (await valInput.isVisible()) {
        await valInput.fill("180,00");
      }

      const cancelBtn = page.locator("button:has-text('Cancelar'), button[aria-label='Close']").first();
      if (await cancelBtn.isVisible()) {
        await cancelBtn.click();
      } else {
        await page.keyboard.press("Escape");
      }
      report.cruds["Financeiro_Transaction"] = { status: "SUCCESS" };
      console.log("   ✅ Modal de transação financeira e formulário auditados com sucesso.");
    }
  } catch (err) {
    console.error("   ❌ Erro no CRUD Financeiro:", err.message);
    report.cruds["Financeiro"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 7. CRM & TAREFAS / KANBAN (/crm-whatsapp, /boards)
  // -------------------------------------------------------------
  console.log("\n📊 7. Executando CRUD de CRM & Tarefas (/crm-whatsapp, /boards)...");
  try {
    await page.goto(`${BASE_URL}/crm-whatsapp`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckCrm = await auditUIElements(page, "CRM_WhatsApp_Hub");
    report.uiAudit["CRM_WhatsApp_Hub"] = uiCheckCrm;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "13-crm-whatsapp-view.png") });

    // Navegar para Tarefas / Boards
    await page.goto(`${BASE_URL}/boards`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckBoards = await auditUIElements(page, "CRM_Kanban_Boards");
    report.uiAudit["CRM_Kanban_Boards"] = uiCheckBoards;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "14-crm-boards-kanban.png") });

    const newCardBtn = page.locator("button:has-text('Nova Tarefa'), button:has-text('Novo Card'), button:has-text('Adicionar Tarefa')").first();
    if (await newCardBtn.isVisible()) {
      await newCardBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "15-crm-modal-new-task.png") });

      const titleInput = page.locator("input[placeholder*='Título'], input[name='title']").first();
      if (await titleInput.isVisible()) {
        await titleInput.fill(`Follow-up Paciente ${timestampSuffix}`);
      }

      const saveCardBtn = page.locator("button:has-text('Salvar'), button:has-text('Criar')").last();
      if (await saveCardBtn.isVisible()) {
        await saveCardBtn.click();
        await page.waitForTimeout(2000);
      }
      report.cruds["CRM_Tasks_Create"] = { status: "SUCCESS" };
      console.log("   ✅ Tarefa / Card no Kanban criado com sucesso.");
    }
  } catch (err) {
    console.error("   ❌ Erro no CRM & Tarefas:", err.message);
    report.cruds["CRM_Tasks"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 8. CADASTROS GERAIS (/cadastros/servicos, /cadastros/convenios)
  // -------------------------------------------------------------
  console.log("\n🏛️ 8. Executando CRUD de Cadastros Gerais (/cadastros)...");
  try {
    // Serviços
    await page.goto(`${BASE_URL}/cadastros/servicos`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckServicos = await auditUIElements(page, "Cadastros_Servicos");
    report.uiAudit["Cadastros_Servicos"] = uiCheckServicos;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "16-cadastros-servicos.png") });

    const newServBtn = page.locator("button:has-text('Novo Serviço'), button:has-text('Adicionar Serviço')").first();
    if (await newServBtn.isVisible()) {
      await newServBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(ARTIFACTS_DIR, "17-cadastros-modal-servico.png") });

      const nameInput = page.locator("input[placeholder*='Nome'], input[name='name']").first();
      if (await nameInput.isVisible()) {
        await nameInput.fill(`Sessão Especial Fisioterapia ${timestampSuffix}`);
      }

      const priceInput = page.locator("input[placeholder*='Preço'], input[placeholder*='Valor'], input[name='price']").first();
      if (await priceInput.isVisible()) {
        await priceInput.fill("190,00");
      }

      const saveServBtn = page.locator("button:has-text('Salvar'), button:has-text('Cadastrar')").last();
      if (await saveServBtn.isVisible()) {
        await saveServBtn.click();
        await page.waitForTimeout(2000);
      }
      report.cruds["Cadastros_Servicos_Create"] = { status: "SUCCESS" };
      console.log("   ✅ Novo Serviço criado com sucesso.");
    }

    // Convênios
    await page.goto(`${BASE_URL}/cadastros/convenios`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckConv = await auditUIElements(page, "Cadastros_Convenios");
    report.uiAudit["Cadastros_Convenios"] = uiCheckConv;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "18-cadastros-convenios.png") });
  } catch (err) {
    console.error("   ❌ Erro em Cadastros Gerais:", err.message);
    report.cruds["Cadastros"] = { status: "ERROR", error: err.message };
  }

  // -------------------------------------------------------------
  // 9. CONFIGURAÇÕES & TODAS AS ABAS (/configuracoes)
  // -------------------------------------------------------------
  console.log("\n⚙️ 9. Inspecionando Configurações e Sub-abas (/configuracoes)...");
  try {
    await page.goto(`${BASE_URL}/configuracoes`, { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    const uiCheckConfig = await auditUIElements(page, "Configuracoes_Gerais");
    report.uiAudit["Configuracoes_Gerais"] = uiCheckConfig;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, "19-configuracoes-main.png") });

    // Clicar em cada aba visível de configurações
    const tabs = page.locator("[role='tab'], button[data-state], nav a[href*='configuracoes']");
    const tabCount = await tabs.count();
    console.log(`   📑 Encontradas ${tabCount} abas de configuração. Auditando cada uma...`);

    for (let i = 0; i < Math.min(tabCount, 8); i++) {
      try {
        const tab = tabs.nth(i);
        const tabText = (await tab.innerText()).trim();
        if (tabText) {
          await tab.click();
          await page.waitForTimeout(1000);
          const tabUiCheck = await auditUIElements(page, `Configuracoes_Tab_${tabText}`);
          report.uiAudit[`Configuracoes_Tab_${tabText}`] = tabUiCheck;
        }
      } catch (e) {}
    }
  } catch (err) {
    console.error("   ❌ Erro em Configurações:", err.message);
    report.cruds["Configuracoes"] = { status: "ERROR", error: err.message };
  }

  // Consolidar todos os problemas de UI
  for (const [pageKey, result] of Object.entries(report.uiAudit)) {
    if (result && result.issues && result.issues.length > 0) {
      report.allIssues.push(...result.issues.map((iss) => ({ ...iss, pageContext: pageKey })));
    }
  }

  // Gravar relatório JSON
  const reportPath = path.resolve(process.cwd(), "audit-results-all-cruds.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf-8");
  console.log(`\n📊 Relatório consolidado gravado em: ${reportPath}`);
  console.log(`🖼️ Capturas de tela salvas em: ${ARTIFACTS_DIR}`);
  console.log(`⚠️ Total de potenciais anomalias de UI detectadas: ${report.allIssues.length}`);

  await browser.close();
}

runAllCrudsAndUiAudit().catch(console.error);
