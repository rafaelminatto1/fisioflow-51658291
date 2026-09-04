import { chromium } from "playwright";

const BASE_URL = "https://www.moocafisio.com.br";
const API_URL = "https://api-pro.moocafisio.com.br";
const EMAIL = "rafael.minatto@yahoo.com.br";
const PASSWORD = "Yukari30@";

async function run() {
  console.log("===============================================================");
  console.log("? TESTE DE VELOCIDADE E LATÊNCIA EM PRODUÇÃO (Edge São Paulo)");
  console.log("===============================================================\n");

  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  });

  const page = await context.newPage();

  // 1. Login
  console.log("?? Autenticando na sessão de produção...");
  const t0 = Date.now();
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[type="email"], input[name="email"], input[placeholder*="email" i]', EMAIL);
  await page.fill('input[type="password"], input[name="password"], input[placeholder*="senha" i]', PASSWORD);
  await page.click('button[type="submit"], button:has-text("Entrar")');
  await page.waitForURL((url) => !url.toString().includes("/login"), { timeout: 15000 });
  console.log(`? Autenticado com sucesso em ${(Date.now() - t0)}ms!\n`);

  const rotas = [
    { nome: "Agenda / Calendário", path: "/agenda" },
    { nome: "Prontuários & Pacientes", path: "/pacientes" },
    { nome: "Financeiro & DRE", path: "/financial" },
    { nome: "Biblioteca de Exercícios", path: "/exercises" },
    { nome: "CRM & WhatsApp Inbox", path: "/crm-whatsapp" },
    { nome: "Wiki / Evidências Científicas", path: "/wiki" },
    { nome: "Gestão de Tarefas", path: "/tarefas" },
    { nome: "Configurações da Clínica", path: "/settings" }
  ];

  console.log("--- VELOCIDADE DE CARREGAMENTO POR PÁGINA ---");
  const resultados = [];

  for (const rota of rotas) {
    const start = Date.now();
    const response = await page.goto(`${BASE_URL}${rota.path}`, { waitUntil: "domcontentloaded" });
    const domReady = Date.now() - start;

    // Aguarda o primeiro frame estável ou rede diminuir
    await page.waitForTimeout(1000);
    const totalTime = Date.now() - start;

    const status = response ? response.status() : 0;
    resultados.push({
      Pagina: rota.nome,
      Rota: rota.path,
      Status: status,
      "DOM Ready (ms)": domReady,
      "Tempo Total (ms)": totalTime
    });
  }

  console.table(resultados);

  // Testar latência dos endpoints da API
  console.log("\n--- LATÊNCIA DOS ENDPOINTS DA API WORKER ---");
  const endpoints = [
    { nome: "Healthcheck", url: `${API_URL}/api/health` },
    { nome: "Wiki Articles", url: `${API_URL}/api/wiki` },
    { nome: "Dicionário Clínico", url: `${API_URL}/api/wiki/dictionary` },
    { nome: "Testes Padronizados", url: `${API_URL}/api/standardized-tests` }
  ];

  const apiResultados = [];
  for (const ep of endpoints) {
    const start = Date.now();
    try {
      const res = await fetch(ep.url);
      const elapsed = Date.now() - start;
      apiResultados.push({
        Endpoint: ep.nome,
        URL: ep.url,
        Status: res.status,
        "Latência (ms)": elapsed
      });
    } catch (e) {
      apiResultados.push({
        Endpoint: ep.nome,
        URL: ep.url,
        Status: "ERR",
        "Latência (ms)": Date.now() - start
      });
    }
  }

  console.table(apiResultados);

  await browser.close();
}

run().catch((e) => {
  console.error("Erro fatal no benchmark:", e);
  process.exit(1);
});
