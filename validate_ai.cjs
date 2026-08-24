const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ 
    headless: true, 
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' 
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  let authToken = null;
  
  page.on('request', request => {
    const authHeader = request.headers()['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
       authToken = authHeader;
    }
  });
  
  console.log("Acessando moocafisio.com.br...");
  await page.goto('https://moocafisio.com.br/auth');
  
  console.log("Preenchendo credenciais...");
  await page.waitForTimeout(3000);
  await page.fill('[data-testid="auth-email-input"]', 'rafael.minatto@yahoo.com.br');
  await page.fill('[data-testid="auth-password-input"]', 'Yukari30@');
  await page.click('[data-testid="auth-submit-button"]');
  
  console.log("Aguardando login...");
  await page.waitForURL('**/agenda*');
  
  console.log("Navegando um pouco para garantir requisições API...");
  await page.goto('https://moocafisio.com.br/pacientes');
  await page.waitForTimeout(3000);
  
  console.log("Token capturado: " + (authToken ? "SIM" : "NAO"));
  
  const results = await page.evaluate(async (token) => {
    const logs = [];
    
    async function doFetch(path, body) {
       const url = "https://fisioflow-api.rafalegollas.workers.dev" + path;
       logs.push("Fetching " + url);
       
       try {
           const req = await fetch(url, {
               method: 'POST',
               headers: {
                 'Content-Type': 'application/json',
                 'Authorization': token
               },
               body: JSON.stringify(body)
           });
           
           if (!req.ok) {
              logs.push(path + " failed with " + req.status);
              return { error: 'HTTP ' + req.status };
           }
           
           return await req.json();
       } catch (e) {
           return { error: e.message };
       }
    }
    
    const results = {};
    
    if (!token) {
       return { logs, error: "No token captured" };
    }
    
    // 1. AI Search (Wiki Copilot)
    results.aiSearch = await doFetch('/api/ai-search/ask', { query: "Quais os critérios para progressão de carga em reabilitação de LCA?" });
    
    // 2. Patient Assistant
    results.patientAssistant = await doFetch('/api/patient/assistant', { query: "O que devo fazer se sentir dor após o exercício em casa?" });
    
    // 3. IA Studio Protocol Generation
    results.iaStudio = await doFetch('/api/ia-studio/generate-protocol', { condition: "Entorse de tornozelo grau 2", sessionCount: 5 });
    
    return { logs, results };
  }, authToken);
  
  console.log("Testes finalizados.");
  fs.writeFileSync('ai_test_results.json', JSON.stringify(results, null, 2));
  console.log("Salvo em ai_test_results.json");
  
  await browser.close();
})();
