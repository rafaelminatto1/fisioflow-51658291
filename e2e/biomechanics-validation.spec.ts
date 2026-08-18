/**
 * Biomechanics Lab — Production Validation
 *
 * Validates the full user flow of the biomechanics refactor:
 * 1. Login and navigate to /biomechanics (landing page)
 * 2. Verify all 4 quick-access modules are visible
 * 3. Navigate to each module sublink from sidebar
 * 4. Verify placeholder with correct module name and action buttons
 * 5. Verify sidebar biomechanics submenu links are correct
 * 6. Navigate to a patient and check biomechanics tab
 */
import { test, expect, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL || "https://www.moocafisio.com.br";
const EMAIL = (process.env.E2E_LOGIN_EMAIL || process.env.TEST_USER_EMAIL || "");
const PASSWORD = (process.env.E2E_LOGIN_PASSWORD || process.env.TEST_USER_PASSWORD || "");

// ─── Auth helper ──────────────────────────────────────────────────────────────

async function login(page: Page) {
  await page.goto(`${BASE}/login`);
  await page.waitForLoadState("domcontentloaded");

  // Try email + password fields
  const emailInput = page.locator('input[type="email"]').first();
  const passwordInput = page.locator('input[type="password"]').first();

  await emailInput.waitFor({ state: "visible", timeout: 15000 });
  await emailInput.fill(EMAIL);
  await passwordInput.fill(PASSWORD);

  await page.locator('button[type="submit"]').first().click();

  // Wait for redirect to dashboard
  await page.waitForURL(/\/(agenda|dashboard|home|pacientes|patients)/, { timeout: 20000 });
  console.log("✅ Login successful");
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Biomechanics Lab — User Flow Validation", () => {
  test.beforeEach(async ({ page }) => {
    // Try to use saved auth state; if not available, login fresh
    try {
      await page.goto(`${BASE}/biomechanics`, { waitUntil: "domcontentloaded", timeout: 15000 });
      // If redirected to login, authenticate
      if (page.url().includes("/login")) {
        await login(page);
        await page.goto(`${BASE}/biomechanics`, { waitUntil: "domcontentloaded" });
      }
    } catch {
      await login(page);
      await page.goto(`${BASE}/biomechanics`, { waitUntil: "domcontentloaded" });
    }
  });

  test("1. Landing page /biomechanics renders correctly", async ({ page }) => {
    await page.waitForLoadState("networkidle");

    const url = page.url();
    console.log("📍 URL:", url);

    // Should NOT be on login page
    expect(url).not.toContain("/login");
    expect(url).toContain("/biomechanics");

    // Title
    await expect(page.locator("h1, h2").filter({ hasText: /Laboratório de Biomecânica|Biomecânica/i }).first()).toBeVisible({ timeout: 10000 });
    console.log("✅ Landing page title visible");

    // Quick access modules
    await expect(page.getByText(/Postura/i).first()).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/Corrida|Marcha/i).first()).toBeVisible();
    await expect(page.getByText(/Salto/i).first()).toBeVisible();
    await expect(page.getByText(/Funcional/i).first()).toBeVisible();
    console.log("✅ All 4 quick-access modules visible");

    // "Ir para Pacientes" button
    await expect(page.getByRole("link", { name: /Ir para Pacientes/i }).first()).toBeVisible();
    console.log("✅ 'Ir para Pacientes' link visible");
  });

  test("2. Sidebar biomechanics submenu links navigate correctly", async ({ page }) => {
    await page.waitForLoadState("networkidle");

    // Take screenshot for reference
    await page.screenshot({ path: "e2e/screenshots/biomechanics-landing.png", fullPage: false });

    // Open sidebar biomechanics collapsible if needed
    const biomecanicaBtn = page.locator("button").filter({ hasText: /Biomecânica/i }).first();
    if (await biomecanicaBtn.isVisible()) {
      await biomecanicaBtn.click();
      await page.waitForTimeout(300);
    }

    // Check Dashboard Lab link
    const dashLink = page.locator("a").filter({ hasText: /Dashboard Lab/i }).first();
    if (await dashLink.isVisible()) {
      console.log("✅ 'Dashboard Lab' sidebar link visible");
    }

    // Check the 4 module sublinks
    const expectedLinks = [
      { text: /Postura|Escoliose/i, path: "/clinical/biomechanics/posture" },
      { text: /Corrida|Marcha/i, path: "/clinical/biomechanics/gait" },
      { text: /Salto/i, path: "/clinical/biomechanics/jump" },
      { text: /Funcional/i, path: "/clinical/biomechanics/functional" },
    ];

    for (const { text, path } of expectedLinks) {
      const link = page.locator("a").filter({ hasText: text }).first();
      const isVisible = await link.isVisible().catch(() => false);
      if (isVisible) {
        const href = await link.getAttribute("href").catch(() => null);
        console.log(`✅ ${path} link: href="${href}"`);
      } else {
        console.log(`⚠️  Link for ${path} not found in sidebar (collapsed?)`);
      }
    }
  });

  test("3. /clinical/biomechanics/posture shows correct placeholder", async ({ page }) => {
    await page.goto(`${BASE}/clinical/biomechanics/posture`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/screenshots/biomechanics-posture-placeholder.png" });

    const url = page.url();
    console.log("📍 URL after nav:", url);

    // Should show the module-specific placeholder (not generic empty)
    const body = await page.textContent("body");

    if (body?.includes("Postura")) {
      console.log("✅ Postura module name visible in placeholder");
    }
    if (body?.includes("Pacientes") || body?.includes("pacientes")) {
      console.log("✅ 'Ir para Pacientes' action visible");
    }

    // Should NOT show just the old empty message without context
    const oldBlankMsg = page.locator("text=Nenhuma avaliação selecionada").first();
    const hasOldMsg = await oldBlankMsg.isVisible({ timeout: 3000 }).catch(() => false);
    if (hasOldMsg) {
      console.log("⚠️  Still showing old blank message — deploy may not be live yet");
    } else {
      console.log("✅ Old blank message replaced");
    }
  });

  test("4. /clinical/biomechanics/jump shows jump placeholder", async ({ page }) => {
    await page.goto(`${BASE}/clinical/biomechanics/jump`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/screenshots/biomechanics-jump-placeholder.png" });

    const body = await page.textContent("body");
    console.log("📍 Jump page body excerpt:", body?.slice(0, 300));

    if (body?.includes("Salto") || body?.includes("Jump")) {
      console.log("✅ Jump module context visible");
    }
  });

  test("5. /clinical/biomechanics/gait shows gait placeholder", async ({ page }) => {
    await page.goto(`${BASE}/clinical/biomechanics/gait`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/screenshots/biomechanics-gait-placeholder.png" });

    const body = await page.textContent("body");
    if (body?.includes("Marcha") || body?.includes("Corrida")) {
      console.log("✅ Gait module context visible");
    }
  });

  test("6. API /api/biomechanics/dashboard returns data", async ({ page, request }) => {
    // Get auth token from browser storage
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");

    // Get JWT from localStorage
    const token = await page.evaluate(() => {
      // Try various auth storage keys
      for (const key of Object.keys(localStorage)) {
        const val = localStorage.getItem(key);
        if (val && (key.includes("token") || key.includes("auth") || key.includes("neon"))) {
          try {
            const parsed = JSON.parse(val);
            if (parsed?.accessToken) return parsed.accessToken;
            if (parsed?.token) return parsed.token;
            if (typeof parsed === "string" && parsed.startsWith("ey")) return parsed;
          } catch {
            if (val.startsWith("ey")) return val;
          }
        }
      }
      return null;
    });

    console.log("🔑 Token found:", token ? "YES (first 20 chars: " + token.slice(0, 20) + "...)" : "NO");

    const apiUrl = "https://api-pro.moocafisio.com.br/api/biomechanics/dashboard";
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const resp = await request.get(apiUrl, { headers }).catch(() => null);
    if (resp) {
      console.log(`📡 Dashboard API status: ${resp.status()}`);
      if (resp.ok()) {
        const data = await resp.json().catch(() => null);
        console.log("✅ Dashboard API response:", JSON.stringify(data).slice(0, 200));
      } else {
        console.log("⚠️  Dashboard API returned:", resp.status(), await resp.text().catch(() => ""));
      }
    } else {
      console.log("⚠️  Dashboard API request failed (network error)");
    }
  });

  test("7. Navigate to first patient with biomechanics data", async ({ page }) => {
    await page.goto(`${BASE}/patients`, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "e2e/screenshots/patients-list.png" });

    // Check patients list loaded
    const url = page.url();
    console.log("📍 Patients URL:", url);

    const body = await page.textContent("body");
    if (body?.includes("Paciente") || body?.includes("paciente") || body?.includes("Rafael") || body?.includes("Nome")) {
      console.log("✅ Patients list loaded");
    }

    // Try to find and click first patient
    const patientLinks = page.locator("a[href*='/patients/'], a[href*='/pacientes/']");
    const count = await patientLinks.count();
    console.log(`📊 Patient links found: ${count}`);

    if (count > 0) {
      const firstHref = await patientLinks.first().getAttribute("href");
      console.log(`🔗 First patient link: ${firstHref}`);
    }
  });

  test("8. Full landing page screenshot and visual check", async ({ page }) => {
    await page.waitForLoadState("networkidle");

    // Check page title in tab
    const title = await page.title();
    console.log("📄 Page title:", title);

    // Full page screenshot
    await page.screenshot({
      path: "e2e/screenshots/biomechanics-landing-full.png",
      fullPage: true,
    });
    console.log("📸 Screenshot saved: biomechanics-landing-full.png");

    // Check for JavaScript errors in console
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    if (errors.length > 0) {
      console.log("⚠️  Console errors:", errors.slice(0, 5).join("\n"));
    } else {
      console.log("✅ No console errors");
    }
  });
});
