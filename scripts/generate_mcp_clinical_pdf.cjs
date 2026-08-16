const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function getImageBase64(filePath) {
  if (fs.existsSync(filePath)) {
    const bitmap = fs.readFileSync(filePath);
    return `data:image/png;base64,${bitmap.toString('base64')}`;
  }
  return '';
}

async function generatePDF() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  const imgDashboard = getImageBase64(path.join(screenshotsDir, 'prod_01_dashboard.png')) || getImageBase64(path.join(screenshotsDir, '02_dashboard.png'));
  const imgExercises = getImageBase64(path.join(screenshotsDir, 'prod_02_exercises_with_quick_selector.png')) || getImageBase64(path.join(screenshotsDir, '03_exercises_library.png'));
  const imgWiki = getImageBase64(path.join(screenshotsDir, 'prod_04_wiki_evidence_workspace.png')) || getImageBase64(path.join(screenshotsDir, '05_wiki_evidence.png'));

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>FisioFlow — Guia Operacional do MCP Clínico</title>
  <style>
    @page {
      size: A4;
      margin: 15mm 15mm 15mm 15mm;
    }
    * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      color: #1e293b;
      line-height: 1.5;
      font-size: 11pt;
      margin: 0;
      padding: 0;
    }
    .header {
      border-bottom: 2px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 {
      margin: 0;
      color: #0369a1;
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    .header .subtitle {
      color: #64748b;
      font-size: 10pt;
      margin-top: 4px;
      font-weight: 500;
    }
    .badge {
      background: #e0f2fe;
      color: #0369a1;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 8pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border: 1px solid #bae6fd;
    }
    h2 {
      color: #0f172a;
      font-size: 14pt;
      font-weight: 700;
      margin-top: 24px;
      margin-bottom: 10px;
      border-left: 4px solid #0284c7;
      padding-left: 10px;
    }
    h3 {
      color: #1e293b;
      font-size: 12pt;
      font-weight: 600;
      margin-top: 16px;
      margin-bottom: 6px;
    }
    p {
      margin-top: 0;
      margin-bottom: 10px;
      text-align: justify;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 14px;
    }
    .tool-box {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #10b981;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 10px;
    }
    .tool-name {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #0f766e;
      font-size: 10.5pt;
    }
    .tool-desc {
      font-size: 9.5pt;
      color: #334155;
      margin-top: 4px;
      margin-bottom: 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 9.5pt;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 600;
    }
    .screenshot-container {
      margin: 14px 0;
      text-align: center;
      page-break-inside: avoid;
    }
    .screenshot-img {
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    }
    .screenshot-caption {
      font-size: 8.5pt;
      color: #64748b;
      margin-top: 4px;
      font-style: italic;
    }
    .page-break {
      page-break-after: always;
    }
    .flow-step {
      display: flex;
      margin-bottom: 10px;
    }
    .step-number {
      background: #0284c7;
      color: white;
      font-weight: 800;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 9pt;
      margin-right: 12px;
      flex-shrink: 0;
    }
    .step-content {
      flex: 1;
    }
    .step-title {
      font-weight: 700;
      color: #0f172a;
      font-size: 10pt;
      margin-bottom: 2px;
    }
    .footer {
      font-size: 8pt;
      color: #94a3b8;
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;
      margin-top: 20px;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>

  <!-- PÁGINA 1 -->
  <div class="header">
    <div>
      <h1>FisioFlow Intelligence</h1>
      <div class="subtitle">Guia Operacional: Servidor MCP Clínico & Prática Baseada em Evidências (EBP)</div>
    </div>
    <div>
      <span class="badge">Produção • São Paulo (GRU)</span>
    </div>
  </div>

  <h2>1. Visão Geral do Servidor MCP Clínico</h2>
  <p>
    O <strong>Servidor MCP Clínico do FisioFlow</strong> (<em>Model Context Protocol</em>) é uma camada de inteligência integrada diretamente ao backend Cloudflare Workers (<code>/api/mcp</code>) e ao banco Neon PostgreSQL (AWS <code>sa-east-1</code>). Ele padroniza a interoperabilidade entre prontuários eletrônicos, bases de dados científicos biomédicos (PubMed, CrossRef) e modelos de Linguagem Avançados (Llama 3.3 70B Fast via Cloudflare AI Gateway).
  </p>

  <div class="card">
    <strong>Arquitetura Serverless de Alta Performance:</strong>
    <ul>
      <li><strong>Localização e Latência:</strong> Infraestrutura 100% hospedada em São Paulo (GRU) com tempos de resposta inferiores a 25ms.</li>
      <li><strong>Isolamento LGPD & RLS:</strong> Row Level Security (RLS) por organização garantindo privacidade absoluta dos dados de saúde.</li>
      <li><strong>Acessibilidade Universal:</strong> Consumível pelo chat nativo do FisioFlow, agentes autônomos, IDEs e automações clínicas.</li>
    </ul>
  </div>

  <h2>2. Catálogo de Ferramentas (MCP Tools)</h2>

  <div class="tool-box">
    <div class="tool-name">1. fisioflow_search_clinical_evidence</div>
    <div class="tool-desc">
      Consulta a base de consensos institucionais da clínica e diretrizes de prática clínica (CPGs). Retorna níveis de evidência, dosagens terapêuticas recomendadas e contraindicações formais para tomada de decisão em tempo real.
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">2. fisioflow_translate_evidence_to_protocol</div>
    <div class="tool-desc">
      Motor de <em>Knowledge-to-Action</em> que sintetiza ensaios clínicos e revisões sistemáticas em protocolos de exercícios com 3 fases evolutivas (Ativação/Analgesia, Sobrecarga/HSR, Retorno Funcional ao Esporte).
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">3. fisioflow_generate_patient_education</div>
    <div class="tool-desc">
      Traduz conceitos complexos de neurociência e fisiopatologia em cartilhas e mensagens didáticas, empáticas e livres de termos que reforcem cinesiofobia, formatadas para envio via WhatsApp.
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">4. fisioflow_calculate_prom_score</div>
    <div class="tool-desc">
      Calcula índices validados de desfechos relatados pelo paciente (DASH, LEFS, Oswestry, Roland-Morris, SPADI, IKDC) e afere se a melhora atingiu a Diferença Mínima Clinicamente Importante (MCID).
    </div>
  </div>

  <div class="screenshot-container">
    ${imgDashboard ? `<img class="screenshot-img" src="${imgDashboard}" alt="Dashboard Produção FisioFlow" />` : ''}
    <div class="screenshot-caption">Figura 1: Dashboard Clínico do FisioFlow em Produção (moocafisio.com.br).</div>
  </div>

  <div class="page-break"></div>

  <!-- PÁGINA 2 -->
  <div class="header">
    <div>
      <h1>FisioFlow Intelligence</h1>
      <div class="subtitle">Fluxos de Trabalho Clínico no Dia a Dia</div>
    </div>
    <div>
      <span class="badge">Rotina Clínica</span>
    </div>
  </div>

  <h2>3. Como Funciona na Rotina do Fisioterapeuta</h2>

  <div class="flow-step">
    <div class="step-number">1</div>
    <div class="step-content">
      <div class="step-title">Avaliação & Consulta Rápida de Conduta</div>
      <p>
        Durante o atendimento a um paciente com tendinopatia patelar recalcitrante, o fisioterapeuta aciona a ferramenta <code>fisioflow_search_clinical_evidence</code> para resgatar os parâmetros validados pela equipe: carga em <em>Heavy Slow Resistance</em> (75-85% 1RM), 3 séries de 6 a 8 repetições e tempo sob tensão de 6 segundos por repetição.
      </p>
    </div>
  </div>

  <div class="flow-step">
    <div class="step-number">2</div>
    <div class="step-content">
      <div class="step-title">Prescrição e Dosagem Precisa de Carga (1RM)</div>
      <p>
        Utilizando a nova **Calculadora Clínica de 1RM** integrada à biblioteca de exercícios, o profissional insere a carga executada no teste submáximo e o esforço percebido (RIR/RPE). O sistema calcula instantaneamente as 4 zonas terapêuticas: Isometria Analgésica, HSR, Hipertrofia e Resistência com exportação para o prontuário.
      </p>
    </div>
  </div>

  <div class="flow-step">
    <div class="step-number">3</div>
    <div class="step-content">
      <div class="step-title">Desmistificação & Educação do Paciente (WhatsApp)</div>
      <p>
        Com 1 clique, o MCP aciona <code>fisioflow_generate_patient_education</code> e gera uma orientação acolhedora e fundamentada em neurociência da dor, desmistificando achados de imagem (como protrusões ou degenerações comuns) e enviando diretamente para o WhatsApp do paciente.
      </p>
    </div>
  </div>

  <div class="flow-step">
    <div class="step-number">4</div>
    <div class="step-content">
      <div class="step-title">Reuniões Clínicas & Journal Club Institucional</div>
      <p>
        Nas reuniões semanais de equipe, os fisioterapeutas utilizam o <strong>Journal Club</strong> na Wiki do sistema para revisar artigos, registrar votos de relevância e consolidar a síntese por IA na base de Diretrizes Institucionais da clínica.
      </p>
    </div>
  </div>

  <h2>4. Evidências Visuais do Sistema em Produção</h2>

  <div class="screenshot-container">
    ${imgExercises ? `<img class="screenshot-img" src="${imgExercises}" alt="Biblioteca de Exercícios com Seletor Anatômico" />` : ''}
    <div class="screenshot-caption">Figura 2: Biblioteca de Exercícios com Seletor Anatômico Rápido por Articulação e Ferramentas Clínicas.</div>
  </div>

  <div class="screenshot-container">
    ${imgWiki ? `<img class="screenshot-img" src="${imgWiki}" alt="Wiki e Workspace de Evidências Clínicas" />` : ''}
    <div class="screenshot-caption">Figura 3: Wiki Clínica com Motor de Evidências Científicas e Integração Journal Club.</div>
  </div>

  <div class="footer">
    <span>FisioFlow — Sistema de Gestão & Inteligência Clínica para Fisioterapia</span>
    <span>Gerado em: 16 de Agosto de 2026</span>
  </div>

</body>
</html>
  `;

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: 'load' });

  const outputPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico.pdf');
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '12mm',
      bottom: '12mm',
      left: '12mm',
      right: '12mm'
    }
  });

  await browser.close();
  console.log(`PDF gerado com sucesso em: ${outputPath}`);
}

generatePDF().catch(err => {
  console.error('Erro ao gerar PDF:', err);
  process.exit(1);
});
