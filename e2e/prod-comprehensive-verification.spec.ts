import { test, expect } from "@playwright/test";

const BASE_URL = "https://www.moocafisio.com.br";

const PUBLIC_AND_CORE_ROUTES = [
  { path: "/agenda", name: "Agenda" },
  { path: "/pacientes", name: "Pacientes" },
  { path: "/exercises", name: "Exercicios" },
  { path: "/protocols", name: "Protocolos" },
  { path: "/financeiro", name: "Financeiro" },
  { path: "/inteligencia", name: "Inteligencia Artificial" },
  { path: "/inteligencia?tab=studio", name: "IA Studio" },
  { path: "/inteligencia?tab=overview", name: "Smart Dashboard" },
  { path: "/inteligencia?tab=analytics", name: "BI Analytics" },
  { path: "/crm-whatsapp", name: "CRM WhatsApp" },
  { path: "/boards", name: "Boards Tarefas" },
  { path: "/clinical/biomechanics/posture", name: "Biomecanica Postura" },
  { path: "/clinical/biomechanics/gait", name: "Biomecanica Marcha" },
  { path: "/clinical/biomechanics/jump", name: "Biomecanica Salto" },
  { path: "/clinical/biomechanics/functional", name: "Biomecanica Funcional" },
  { path: "/biomecanica", name: "Redirect Biomecanica" },
  { path: "/settings", name: "Configuracoes" },
  { path: "/wiki", name: "Wiki Base" },
  { path: "/cadastros/medicos", name: "Medicos" },
  { path: "/cadastros/servicos", name: "Servicos" },
  { path: "/cadastros/fornecedores", name: "Fornecedores" },
  { path: "/cadastros/feriados", name: "Feriados" },
  { path: "/cadastros/atestados", name: "Atestados" },
  { path: "/cadastros/contratos", name: "Contratos" },
  { path: "/cadastros/templates-evolucao", name: "Templates Evolucao" },
  { path: "/cadastros/fichas-avaliacao", name: "Fichas Avaliacao" },
  { path: "/relatorios/comparecimento", name: "Relatorio Comparecimento" },
  { path: "/relatorios/aniversariantes", name: "Relatorio Aniversariantes" },
  { path: "/relatorios/convenio", name: "Relatorio Convenio" },
  { path: "/admin/gamification", name: "Gamificacao Admin" },
  { path: "/vouchers", name: "Vouchers" },
];

test.describe("Auditoria e Validacao em Producao (moocafisio.com.br)", () => {
  for (const route of PUBLIC_AND_CORE_ROUTES) {
    test(`Rota ${route.name} (${route.path}) deve carregar sem erros`, async ({ page }) => {
      const pageErrors: string[] = [];

      page.on("pageerror", (error) => {
        pageErrors.push(`[PageError] ${error.message}`);
      });

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          const text = msg.text();
          if (!text.includes("posthog") && !text.includes("sentry") && !text.includes("favicon") && !text.includes("401")) {
            pageErrors.push(`[ConsoleError] ${text}`);
          }
        }
      });

      const response = await page.goto(`${BASE_URL}${route.path}`, {
        waitUntil: "domcontentloaded",
        timeout: 25000,
      });

      expect(response?.status()).toBeLessThan(400);

      await page.waitForTimeout(1000);

      const bodyText = await page.textContent("body");
      expect(bodyText).toBeTruthy();
      expect(bodyText).not.toContain("Application Error");
      expect(bodyText).not.toContain("Cannot read properties of undefined (reading 'startTime')");
      expect(bodyText).not.toContain("ReferenceError: X is not defined");
      expect(bodyText).not.toContain("ReferenceError: PageLayout is not defined");

      const fatalErrors = pageErrors.filter(
        (err) =>
          err.includes("ReferenceError") ||
          err.includes("TypeError: Cannot read properties") ||
          err.includes("Uncaught Error")
      );

      expect(fatalErrors).toHaveLength(0);
    });
  }
});
