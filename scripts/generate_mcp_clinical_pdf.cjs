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

  const imgExercises = getImageBase64(path.join(screenshotsDir, 'real_02_exercises_library.png'));
  const imgWiki = getImageBase64(path.join(screenshotsDir, 'real_04_wiki_evidence.png'));
  const imgJournalClub = getImageBase64(path.join(screenshotsDir, 'real_05_journal_club.png'));
  const imgIACentral = getImageBase64(path.join(screenshotsDir, 'real_06_ia_central.png'));

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>FisioFlow — Manual e Guia Visual do MCP Clínico</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
    }
    .page {
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      padding: 12mm 14mm 10mm 14mm;
      box-sizing: border-box;
      page-break-after: always;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .page:last-child {
      page-break-after: avoid;
    }
    .header {
      border-bottom: 2px solid #0284c7;
      padding-bottom: 6px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 {
      margin: 0;
      color: #0369a1;
      font-size: 15pt;
      font-weight: 800;
      letter-spacing: -0.4px;
    }
    .header .subtitle {
      color: #475569;
      font-size: 8.5pt;
      margin-top: 2px;
      font-weight: 600;
    }
    .badge-top {
      background: #0284c7;
      color: #ffffff;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    h2 {
      color: #0f172a;
      font-size: 11pt;
      font-weight: 700;
      margin-top: 8px;
      margin-bottom: 6px;
      border-left: 3.5px solid #0284c7;
      padding-left: 6px;
    }
    h3 {
      color: #1e293b;
      font-size: 9.5pt;
      font-weight: 700;
      margin-top: 6px;
      margin-bottom: 3px;
    }
    p {
      margin-top: 0;
      margin-bottom: 6px;
      text-align: justify;
      font-size: 8.8pt;
      line-height: 1.35;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 8px;
    }
    .card-highlight {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 3.5px solid #16a34a;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 8px;
    }
    .tool-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-bottom: 8px;
    }
    .tool-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #0284c7;
      border-radius: 4px;
      padding: 5px 8px;
    }
    .tool-name {
      font-family: ui-monospace, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #0369a1;
      font-size: 8.5pt;
    }
    .tool-desc {
      font-size: 7.8pt;
      color: #334155;
      margin-top: 2px;
      margin-bottom: 0;
      line-height: 1.25;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0;
      font-size: 8pt;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 4px 6px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      color: #1e293b;
      font-weight: 700;
    }
    .annotated-frame {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      overflow: hidden;
      margin-top: 4px;
      margin-bottom: 4px;
      background: #000;
    }
    .annotated-img {
      width: 100%;
      max-height: 160px;
      object-fit: cover;
      display: block;
    }
    .callout-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 6px;
      margin-bottom: 6px;
    }
    .callout-item {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 5px 7px;
      font-size: 7.8pt;
    }
    .callout-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #dc2626;
      color: white;
      font-weight: 800;
      font-size: 7pt;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      margin-right: 4px;
    }
    .callout-badge.blue { background: #0284c7; }
    .callout-badge.green { background: #16a34a; }
    .callout-badge.purple { background: #7c3aed; }
    .callout-title {
      font-weight: 700;
      color: #0f172a;
    }
    .footer {
      font-size: 7pt;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 4px;
      display: flex;
      justify-content: space-between;
    }
    .arrow-pointer {
      color: #dc2626;
      font-weight: 800;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
  </style>
</head>
<body>

  <!-- ==================== PÁGINA 1 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>FisioFlow Intelligence</h1>
          <div class="subtitle">Manual Operacional do MCP Clínico & Prática Baseada em Evidências (EBP)</div>
        </div>
        <div>
          <span class="badge-top">Produção • moocafisio.com.br</span>
        </div>
      </div>

      <h2>1. O que é o Nosso Servidor MCP Clínico?</h2>
      <p>
        O <strong>Servidor MCP Clínico do FisioFlow</strong> (<em>Model Context Protocol</em>) conecta os prontuários da clínica, as bases biomédicas (PubMed, CrossRef) e os modelos de IA clínica (Llama 3.3 70B Fast) de forma determinística e segura.
      </p>

      <div class="card-highlight">
        <strong>⚡ Arquitetura 100% Serverless Cloudflare + Neon (São Paulo - GRU):</strong>
        <div style="font-size: 8pt; margin-top: 2px;">
          • <strong>Latência Ultrabaixa:</strong> Respostas em menos de 25ms na edge de São Paulo.<br/>
          • <strong>Segurança & LGPD:</strong> Row Level Security (RLS) no Neon Postgres com total isolamento multi-tenant.<br/>
          • <strong>Integração:</strong> Disponível no web app, mobile e automações de WhatsApp.
        </div>
      </div>

      <h2>2. Catálogo de Ferramentas MCP Clínicas (/api/mcp)</h2>

      <div class="tool-grid">
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_search_clinical_evidence</div>
          <div class="tool-desc">Busca diretrizes clínicas (CPGs), consensos institucionais e ensaios clínicos da literatura.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_translate_evidence_to_protocol</div>
          <div class="tool-desc">Traduz artigos científicos em protocolos de exercícios com 3 fases evolutivas.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_generate_patient_education</div>
          <div class="tool-desc">Gera cartilhas empáticas (Neurociência da Dor) para WhatsApp com 1 clique.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_calculate_prom_score</div>
          <div class="tool-desc">Calcula índices validados (DASH, LEFS, Oswestry, Roland-Morris) e afere o MCID.</div>
        </div>
      </div>

      <h2>3. Central de Inteligência Clínica em Produção</h2>
      <div class="annotated-frame">
        ${imgIACentral ? `<img class="annotated-img" src="${imgIACentral}" alt="Central de Inteligência" style="max-height: 180px;" />` : ''}
      </div>
      <p style="font-size: 7.5pt; color: #64748b; margin-top: 2px;">
        <strong>Figura 1:</strong> Central de Inteligência Clínica integrada no FisioFlow em produção (moocafisio.com.br/inteligencia).
      </p>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 1 de 4</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 2 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Guia Visual Anotado: Wiki & Journal Club</h1>
          <div class="subtitle">Estudo em Equipe, Votação de Relevância e Síntese de Consensos Clínicos</div>
        </div>
        <div>
          <span class="badge-top">Rota /wiki</span>
        </div>
      </div>

      <h2>4. Workspace de Evidências & Discussão em Equipe</h2>
      <p>
        A tela da <strong>Wiki Clínica</strong> unifica a busca científica com o registro de consensos institucionais:
      </p>

      <div class="annotated-frame">
        ${imgWiki ? `<img class="annotated-img" src="${imgWiki}" alt="Wiki e Evidências" style="max-height: 155px;" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Busca Científica Integrada:</span>
          <p style="margin:1px 0 0 0;">Pesquisa direta conectada ao PubMed e CrossRef com filtros de CPGs e RCTs.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Traduzir em Protocolo:</span>
          <p style="margin:1px 0 0 0;">Transforma achados do artigo em protocolo com 3 fases de reabilitação.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Cartilha WhatsApp:</span>
          <p style="margin:1px 0 0 0;">Converte a evidência em texto educativo para envio ao paciente.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Aba Journal Club:</span>
          <p style="margin:1px 0 0 0;">Espaço onde os fisioterapeutas discutem artigos e votam sua relevância.</p>
        </div>
      </div>

      <h2>5. Painel de Votação e Consenso da Equipe (Journal Club)</h2>
      <div class="annotated-frame">
        ${imgJournalClub ? `<img class="annotated-img" src="${imgJournalClub}" alt="Journal Club" style="max-height: 155px;" />` : ''}
      </div>

      <div class="card" style="margin-top: 4px; font-size: 8pt;">
        <strong>Fluxo de Decisão em Equipe:</strong><br/>
        • <span class="arrow-pointer">➤</span> <strong>Votação Tátil:</strong> Cada profissional vota se o artigo deve ser adotado (<em>Relevante</em>, <em>Adaptar</em> ou <em>Não Aplicável</em>).<br/>
        • <span class="arrow-pointer">➤</span> <strong>Síntese por IA:</strong> O modelo Llama 3.3 70B consolida os comentários e gera a <em>Diretriz Institucional</em> no Neon DB.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 2 de 4</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 3 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Guia Visual Anotado: Biblioteca de Exercícios & 1RM</h1>
          <div class="subtitle">Seletor Anatômico Rápido, Calculadora Científica de Sobrecarga e Comparador</div>
        </div>
        <div>
          <span class="badge-top">Rota /exercises</span>
        </div>
      </div>

      <h2>6. Biblioteca de Exercícios com Filtro Anatômico Rápido</h2>
      <p>
        A tela da **Biblioteca de Exercícios** permite encontrar, comparar e dosar exercícios com precisão biomecânica:
      </p>

      <div class="annotated-frame">
        ${imgExercises ? `<img class="annotated-img" src="${imgExercises}" alt="Biblioteca de Exercícios" style="max-height: 165px;" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Seletor Anatômico Tátil:</span>
          <p style="margin:1px 0 0 0;">Filtro por articulação (Ombro, Joelho, Coluna, Quadril, Tornozelo) com contadores.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Calculadora Clínica 1RM:</span>
          <p style="margin:1px 0 0 0;">Cálculo de sobrecarga por Brzycki e Epley com definição de zonas de carga.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Comparador Lado a Lado:</span>
          <p style="margin:1px 0 0 0;">Compara até 3 exercícios com foco muscular e acessibilidade domiciliar.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Busca Semântica IA:</span>
          <p style="margin:1px 0 0 0;">Compreende termos em Português e Inglês e sinônimos de queixas clínicas.</p>
        </div>
      </div>

      <h2>7. Tabela de Zonas Terapêuticas de Sobrecarga (1RM)</h2>
      <table>
        <thead>
          <tr>
            <th>Zona Terapêutica</th>
            <th>Faixa de Carga (% 1RM)</th>
            <th>Volume Sugerido</th>
            <th>Objetivo Clínico Primário</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Isometria Analgésica</strong></td>
            <td>65% – 75% MVC</td>
            <td>4 a 5 séries de 45s sustentado</td>
            <td>Inibição cortical da dor e alívio imediato em tendinopatias.</td>
          </tr>
          <tr>
            <td><strong>Heavy Slow Resistance (HSR)</strong></td>
            <td>75% – 85% 1RM</td>
            <td>3 a 4 séries de 6 a 8 reps (3s/3s)</td>
            <td>Remodelamento de colágeno e rigidez tendínea.</td>
          </tr>
          <tr>
            <td><strong>Hipertrofia & Força Geral</strong></td>
            <td>65% – 80% 1RM</td>
            <td>3 a 4 séries de 8 a 12 reps</td>
            <td>Ganho de trofismo e torque articular pós-imobilização.</td>
          </tr>
          <tr>
            <td><strong>Resistência & Controle Motor</strong></td>
            <td>40% – 55% 1RM</td>
            <td>2 a 3 séries de 15 a 20 reps</td>
            <td>Estabilidade escapular, controle lombopélvico e reeducação.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 3 de 4</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 4 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Casos Clínicos Reais & Fluxo no Atendimento</h1>
          <div class="subtitle">Exemplos Práticos de Aplicação do MCP no Dia a Dia da Clínica</div>
        </div>
        <div>
          <span class="badge-top">Prática Clínica</span>
        </div>
      </div>

      <h2>8. Cenários Clínicos Passo a Passo</h2>

      <div class="card" style="margin-bottom: 8px;">
        <h3 style="color:#0369a1; margin-top:0;">Caso 1: Atleta de Vôlei com Tendinopatia Patelar Recalcitrante</h3>
        <p style="font-size: 8.2pt; margin-bottom: 0;">
          <strong>1. Consulta MCP:</strong> O fisioterapeuta aciona <code>fisioflow_search_clinical_evidence</code> e resgata o protocolo de analgesia isométrica antes do treino.<br/>
          <strong>2. Dosagem 1RM:</strong> Na <em>Calculadora de 1RM</em>, insere o Leg Press unilateral (80kg x 6 reps, RIR 1), gerando a carga exata de 78kg para HSR.<br/>
          <strong>3. Cartilha WhatsApp:</strong> A ferramenta <code>fisioflow_generate_patient_education</code> gera orientação para o atleta explicando que a dor leve é segura para o remodelamento tendíneo.
        </p>
      </div>

      <div class="card" style="margin-bottom: 8px;">
        <h3 style="color:#0369a1; margin-top:0;">Caso 2: Paciente com Lombalgia Crônica e Cinesiofobia</h3>
        <p style="font-size: 8.2pt; margin-bottom: 0;">
          <strong>1. Avaliação PROMs:</strong> A ferramenta <code>fisioflow_calculate_prom_score</code> calcula score Roland-Morris de 16/24 (incapacidade moderada a alta).<br/>
          <strong>2. Desmistificação:</strong> O paciente tem medo de dobrar a coluna. O MCP gera a cartilha educativa: <em>"A coluna humana é uma estrutura forte e segura. Desgastes no exame são como cabelos brancos da idade."</em><br/>
          <strong>3. Reavaliação:</strong> Após 8 semanas, novo escore cai para 5/24 (redução de 11 pontos, superando o MCID de 5 pontos com melhora significativa).
        </p>
      </div>

      <h2>9. Checklist de Conformidade & Boas Práticas da Clínica</h2>
      <div class="grid-2">
        <div class="card">
          <strong>🔒 Segurança e LGPD</strong>
          <ul style="font-size: 7.8pt; margin: 3px 0 0 0; padding-left: 12px;">
            <li>Multi-tenant estrito com RLS no Neon Postgres.</li>
            <li>Nenhum identificador do paciente é gravado em logs.</li>
            <li>Conexões criptografadas de ponta a ponta (TLS 1.3).</li>
          </ul>
        </div>
        <div class="card">
          <strong>📊 Excelência Clínica</strong>
          <ul style="font-size: 7.8pt; margin: 3px 0 0 0; padding-left: 12px;">
            <li>Padronização de condutas entre fisioterapeutas.</li>
            <li>Uso de instrumentos validados e cálculo de MCID.</li>
            <li>Comunicação empática centrada no paciente.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 4 de 4</span>
    </div>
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
      top: '0',
      bottom: '0',
      left: '0',
      right: '0'
    }
  });

  await browser.close();
  console.log(`PDF gerado com sucesso em: ${outputPath}`);
}

generatePDF().catch(err => {
  console.error('Erro ao gerar PDF:', err);
  process.exit(1);
});
