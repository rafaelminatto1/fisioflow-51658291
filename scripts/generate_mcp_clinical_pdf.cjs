const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generatePDF() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');

  function getImageBase64(filePath) {
    if (fs.existsSync(filePath)) {
      const bitmap = fs.readFileSync(filePath);
      return `data:image/png;base64,${bitmap.toString('base64')}`;
    }
    return '';
  }

  const imgIACentral = getImageBase64(path.join(screenshotsDir, 'rich_screen_1_ia.png'));
  const imgWiki = getImageBase64(path.join(screenshotsDir, 'rich_screen_2_protocol_modal.png'));
  const imgJournalClub = getImageBase64(path.join(screenshotsDir, 'rich_screen_3_journal_club.png'));
  const imgExercises = getImageBase64(path.join(screenshotsDir, 'rich_screen_4_calc_1rm.png'));

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>FisioFlow — Guia Clínico e Operacional para Fisioterapeutas</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      background-color: #F8FAFC;
      color: #0F172A;
      -webkit-font-smoothing: antialiased;
    }
    .page {
      width: 210mm;
      height: 297mm;
      position: relative;
      background: #FFFFFF;
      overflow: hidden;
      page-break-after: always;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 16mm 18mm 14mm 18mm;
    }

    /* Top Bar */
    .top-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #E2E8F0;
      padding-bottom: 6px;
      font-size: 8.5pt;
      font-weight: 600;
      color: #64748B;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .top-meta .badge {
      background: #0284C7;
      color: #FFFFFF;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 7.5pt;
      font-weight: 700;
    }

    /* Titles */
    .title-group {
      margin-top: 10px;
      margin-bottom: 12px;
    }
    .main-title {
      font-size: 16pt;
      font-weight: 800;
      color: #0369A1;
      line-height: 1.2;
      margin: 0 0 4px 0;
    }
    .subtitle {
      font-size: 9.5pt;
      color: #475569;
      margin: 0;
      line-height: 1.35;
    }

    /* Browser Window Wrapper */
    .browser-frame {
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      background: #F1F5F9;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
      overflow: hidden;
      margin-bottom: 14px;
    }
    .browser-header {
      display: flex;
      align-items: center;
      padding: 6px 10px;
      background: #E2E8F0;
      border-bottom: 1px solid #CBD5E1;
      gap: 6px;
    }
    .browser-dots {
      display: flex;
      gap: 4px;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .dot-red { background: #EF4444; }
    .dot-yellow { background: #F59E0B; }
    .dot-green { background: #10B981; }
    .browser-url {
      flex: 1;
      background: #FFFFFF;
      border-radius: 4px;
      padding: 2px 8px;
      font-size: 7.5pt;
      color: #475569;
      font-family: monospace;
      text-align: center;
      border: 1px solid #CBD5E1;
    }
    .annotated-img {
      width: 100%;
      height: auto;
      max-height: 122mm;
      object-fit: cover;
      object-position: top;
      display: block;
    }

    /* Explanation Grid 2x2 */
    .explanation-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }
    .feature-card {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 8px 10px;
      position: relative;
    }
    .feature-card-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 3px;
    }
    .feature-badge {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #0284C7;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 8pt;
      font-weight: 800;
      flex-shrink: 0;
    }
    .badge-green { background: #16A34A; }
    .badge-amber { background: #D97706; }
    .badge-navy { background: #0F172A; }

    .feature-card-title {
      font-size: 9pt;
      font-weight: 700;
      color: #0F172A;
      margin: 0;
    }
    .feature-card-text {
      font-size: 8pt;
      color: #475569;
      margin: 0;
      line-height: 1.35;
    }

    /* Clinical Tip Banner */
    .clinical-banner {
      background: #EFF6FF;
      border-left: 4px solid #0284C7;
      border-radius: 0 6px 6px 0;
      padding: 8px 12px;
      font-size: 8.5pt;
      color: #1E3A8A;
      line-height: 1.35;
      margin-top: 4px;
    }
    .clinical-banner strong {
      color: #0369A1;
    }
    .banner-green {
      background: #F0FDF4;
      border-left-color: #16A34A;
      color: #14532D;
    }
    .banner-green strong {
      color: #15803D;
    }

    /* Footer */
    .footer {
      border-top: 1px solid #E2E8F0;
      padding-top: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 8pt;
      color: #64748B;
    }

    /* Cover specific styling */
    .cover-page {
      background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%);
      color: #FFFFFF;
      justify-content: center;
      align-items: flex-start;
      padding: 30mm 24mm;
    }
    .cover-badge {
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid #38BDF8;
      color: #38BDF8;
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 9.5pt;
      font-weight: 700;
      margin-bottom: 20px;
      display: inline-block;
    }
    .cover-title {
      font-size: 28pt;
      font-weight: 900;
      color: #FFFFFF;
      line-height: 1.15;
      margin-bottom: 14px;
      letter-spacing: -0.02em;
    }
    .cover-title span {
      color: #38BDF8;
    }
    .cover-sub {
      font-size: 12.5pt;
      color: #94A3B8;
      line-height: 1.5;
      margin-bottom: 30px;
      max-width: 150mm;
    }
    .cover-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      width: 100%;
      margin-bottom: 35px;
    }
    .cover-card {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      padding: 12px 14px;
    }
    .cover-card-title {
      font-size: 10.5pt;
      font-weight: 700;
      color: #38BDF8;
      margin-bottom: 4px;
    }
    .cover-card-desc {
      font-size: 8.5pt;
      color: #CBD5E1;
      line-height: 1.35;
    }
    .cover-footer {
      width: 100%;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      padding-top: 15px;
      display: flex;
      justify-content: space-between;
      font-size: 8.5pt;
      color: #64748B;
    }

    /* Dosage Table */
    .dosage-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8pt;
      margin-top: 6px;
      margin-bottom: 6px;
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      overflow: hidden;
    }
    .dosage-table th {
      background: #1E293B;
      color: #FFFFFF;
      padding: 5px 8px;
      text-align: left;
      font-weight: 700;
      font-size: 7.5pt;
    }
    .dosage-table td {
      padding: 5px 8px;
      border-bottom: 1px solid #E2E8F0;
      color: #334155;
    }
    .dosage-table tr:last-child td {
      border-bottom: none;
    }
    .pill {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: 700;
      font-size: 7pt;
    }
    .pill-blue { background: #E0F2FE; color: #0369A1; }
    .pill-green { background: #DCFCE7; color: #15803D; }
    .pill-amber { background: #FEF3C7; color: #B45309; }

    /* WhatsApp Bubble Simulation */
    .whatsapp-box {
      background: #F0FDF4;
      border: 1px solid #22C55E;
      border-radius: 8px;
      padding: 8px 12px;
      margin-top: 6px;
      font-size: 8pt;
      color: #14532D;
      line-height: 1.35;
    }
    .whatsapp-box strong {
      color: #15803D;
    }
  </style>
</head>
<body>

  <!-- ========================================== -->
  <!-- PÁGINA 1: CAPA EXECUTIVA                    -->
  <!-- ========================================== -->
  <div class="page cover-page">
    <div>
      <div class="cover-badge">FISIOFLOW CLINICAL INTELLIGENCE PLATFORM</div>
      <div class="cover-title">Guia Prático & Operacional<br><span>para Fisioterapeutas</span></div>
      <div class="cover-sub">
        Como utilizar a busca científica, calculadoras de carga 1RM, consensos do Journal Club e a comunicação empática com o paciente no dia a dia do consultório.
      </div>

      <div class="cover-grid">
        <div class="cover-card">
          <div class="cover-card-title">01. Central de Inteligência</div>
          <div class="cover-card-desc">Visão rápida da agenda diária, alertas de pacientes sem retorno e Copiloto Clínico em tempo real.</div>
        </div>
        <div class="cover-card">
          <div class="cover-card-title">02. Busca Científica & Condutas</div>
          <div class="cover-card-desc">Evidências científicas no ponto de atendimento transformadas em protocolos em menos de 30 segundos.</div>
        </div>
        <div class="cover-card">
          <div class="cover-card-title">03. Journal Club & Equipe</div>
          <div class="cover-card-desc">Discussão em equipe e votação democrática para padronização de condutas clínicas de excelência.</div>
        </div>
        <div class="cover-card">
          <div class="cover-card-title">04. Prescrição & Dosagem 1RM</div>
          <div class="cover-card-desc">Biblioteca de 394 exercícios e cálculo de zonas terapêuticas exatas (Isometria, HSR e Força).</div>
        </div>
      </div>
    </div>

    <div class="cover-footer">
      <div>Clínica Mooca Fisio • São Paulo - SP</div>
      <div>Edição Clínica 2026 • Uso Exclusivo da Equipe</div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- PÁGINA 2: CENTRAL DE INTELIGÊNCIA CLÍNICA -->
  <!-- ========================================== -->
  <div class="page">
    <div class="top-meta">
      <div>FisioFlow • Central de IA & Inteligência</div>
      <div class="badge">Acesso Rápido</div>
    </div>

    <div class="title-group">
      <h1 class="main-title">01. Central de Inteligência Clínica: O Ponto de Partida do Dia</h1>
      <p class="subtitle">Como acompanhar seus atendimentos, evitar abandono de tratamento e consultar dúvidas com o Copiloto Clínico.</p>
    </div>

    <div class="browser-frame">
      <div class="browser-header">
        <div class="browser-dots">
          <div class="dot dot-red"></div>
          <div class="dot dot-yellow"></div>
          <div class="dot dot-green"></div>
        </div>
        <div class="browser-url">🔒 moocafisio.com.br/inteligencia</div>
      </div>
      <img class="annotated-img" src="${imgIACentral}" alt="Central de IA FisioFlow" />
    </div>

    <div class="explanation-grid">
      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge">1</div>
          <h4 class="feature-card-title">Briefing Diário da Agenda</h4>
        </div>
        <p class="feature-card-text">Exibe o volume de atendimentos agendados para o dia, taxa de ocupação dos boxes e pendências clínicas imediatas.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-amber">2</div>
          <h4 class="feature-card-title">Risco de Abandono de Tratamento</h4>
        </div>
        <p class="feature-card-text">Identifica automaticamente pacientes sem retorno há mais de 12 dias para envio de mensagem de reengajamento no WhatsApp.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-green">3</div>
          <h4 class="feature-card-title">Copiloto Clínico Instantâneo</h4>
        </div>
        <p class="feature-card-text">Assistente de IA treinado para responder dúvidas sobre diagnóstico diferencial, progressão de carga e testes ortopédicos.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-navy">4</div>
          <h4 class="feature-card-title">Atenção Financeira & Pacotes</h4>
        </div>
        <p class="feature-card-text">Alerta sobre sessões pendentes e botão de 1 clique para gerar e enviar a chave PIX do paciente no WhatsApp.</p>
      </div>
    </div>

    <div class="clinical-banner">
      💡 <strong>Dica Prática para o Fisioterapeuta:</strong> Ao chegar na clínica pela manhã, clique em <em>Visão Geral</em> para verificar se há pacientes com alta prevista na semana ou que precisam de reavaliação de metas funcionais.
    </div>

    <div class="footer">
      <div>FisioFlow — Manual Operacional de Atendimento Clínico</div>
      <div>Página 2 de 5</div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- PÁGINA 3: BUSCA DE EVIDÊNCIAS & PROTOCOLOS  -->
  <!-- ========================================== -->
  <div class="page">
    <div class="top-meta">
      <div>Prática Baseada em Evidências (PBE)</div>
      <div class="badge">Prescrição Rápida</div>
    </div>

    <div class="title-group">
      <h1 class="main-title">02. Da Evidência Científica ao Protocolo de Exercícios</h1>
      <p class="subtitle">Como consultar estudos clínicos de alto impacto e convertê-los em planos de reabilitação estruturados em 30 segundos.</p>
    </div>

    <div class="browser-frame">
      <div class="browser-header">
        <div class="browser-dots">
          <div class="dot dot-red"></div>
          <div class="dot dot-yellow"></div>
          <div class="dot dot-green"></div>
        </div>
        <div class="browser-url">🔒 moocafisio.com.br/wiki (Modal de Protocolo)</div>
      </div>
      <img class="annotated-img" src="${imgWiki}" alt="Wiki e Modal de Protocolo" />
    </div>

    <div class="explanation-grid">
      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge">1</div>
          <h4 class="feature-card-title">Busca por Articulação ou CID</h4>
        </div>
        <p class="feature-card-text">Digite a queixa do paciente (ex: <em>"Lombalgia Crônica"</em> ou <em>"Tendinopatia Patelar"</em>) para acessar ensaios clínicos randomizados.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-green">2</div>
          <h4 class="feature-card-title">Modal "Traduzir em Protocolo"</h4>
        </div>
        <p class="feature-card-text">Selecione o público-alvo (Sedentário, Atleta, Idoso) e o foco terapêutico (Fortalecimento & Carga ou Analgesia) e clique em Gerar.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-amber">3</div>
          <h4 class="feature-card-title">Estrutura em 3 Fases Clínicas</h4>
        </div>
        <p class="feature-card-text">O assistente divide o tratamento em: <strong>Fase 1 (Analgesia/Isometria)</strong>, <strong>Fase 2 (HSR/Força)</strong> e <strong>Fase 3 (Funcional/Esporte)</strong>.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-navy">4</div>
          <h4 class="feature-card-title">Cartilha Educativa do Paciente</h4>
        </div>
        <p class="feature-card-text">Gera texto educativo acolhedor desmistificando a dor e explicando por que o movimento é seguro para envio no WhatsApp.</p>
      </div>
    </div>

    <div class="clinical-banner banner-green">
      ✅ <strong>Benefício Clínico:</strong> O fisioterapeuta não perde tempo criando fichas do zero. O sistema já pré-seleciona os exercícios padrão-ouro validados pela literatura médica.
    </div>

    <div class="footer">
      <div>FisioFlow — Manual Operacional de Atendimento Clínico</div>
      <div>Página 3 de 5</div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- PÁGINA 4: JOURNAL CLUB & VOTAÇÃO EM EQUIPE -->
  <!-- ========================================== -->
  <div class="page">
    <div class="top-meta">
      <div>Governança Clínica & Alinhamento de Equipe</div>
      <div class="badge">Journal Club</div>
    </div>

    <div class="title-group">
      <h1 class="main-title">03. Reuniões Clínicas & Votação de Condutas</h1>
      <p class="subtitle">Como a equipe debate novos artigos científicos e padroniza as condutas de atendimento da clínica.</p>
    </div>

    <div class="browser-frame">
      <div class="browser-header">
        <div class="browser-dots">
          <div class="dot dot-red"></div>
          <div class="dot dot-yellow"></div>
          <div class="dot dot-green"></div>
        </div>
        <div class="browser-url">🔒 moocafisio.com.br/wiki?view=journal-club</div>
      </div>
      <img class="annotated-img" src="${imgJournalClub}" alt="Journal Club Ativo" />
    </div>

    <div class="explanation-grid">
      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge">1</div>
          <h4 class="feature-card-title">Sessões de Estudo em Pauta</h4>
        </div>
        <p class="feature-card-text">Artigos selecionados pela equipe para debate semanal (ex: <em>Heavy Slow Resistance vs Isometria em Tendinopatias</em>).</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-green">2</div>
          <h4 class="feature-card-title">Votação Democrática de Conduta</h4>
        </div>
        <p class="feature-card-text">Cada fisioterapeuta vota: <em>Adotar na Clínica</em>, <em>Adotar com Ressalvas</em> ou <em>Não Adotar</em>.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-amber">3</div>
          <h4 class="feature-card-title">Comentários & Experiência de Box</h4>
        </div>
        <p class="feature-card-text">Espaço para registrar a resposta clínica real dos pacientes com a técnica e sugestões de adaptação.</p>
      </div>

      <div class="feature-card">
        <div class="feature-card-header">
          <div class="feature-badge badge-navy">4</div>
          <h4 class="feature-card-title">Consenso & Diretriz Oficial</h4>
        </div>
        <p class="feature-card-text">Ao concluir a sessão, a decisão vira a <strong>Diretriz Oficial da Clínica</strong>, visível em todas as evoluções.</p>
      </div>
    </div>

    <div class="clinical-banner">
      🤝 <strong>Alinhamento Total:</strong> Mesmo se um paciente for atendido por outro fisioterapeuta na sexta-feira, os critérios de progressão e carga permanecem rigorosamente alinhados.
    </div>

    <div class="footer">
      <div>FisioFlow — Manual Operacional de Atendimento Clínico</div>
      <div>Página 4 de 5</div>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- PÁGINA 5: BIBLIOTECA, 1RM E COMUNICAÇÃO    -->
  <!-- ========================================== -->
  <div class="page">
    <div class="top-meta">
      <div>Prescrição de Exercícios & Comunicação</div>
      <div class="badge">Dosagem 1RM & WhatsApp</div>
    </div>

    <div class="title-group">
      <h1 class="main-title">04. Calculadora de Carga 1RM & Comunicação com o Paciente</h1>
      <p class="subtitle">Como calcular sobrecargas com precisão cirúrgica e engajar o paciente via WhatsApp com linguagem empática.</p>
    </div>

    <div class="browser-frame">
      <div class="browser-header">
        <div class="browser-dots">
          <div class="dot dot-red"></div>
          <div class="dot dot-yellow"></div>
          <div class="dot dot-green"></div>
        </div>
        <div class="browser-url">🔒 moocafisio.com.br/exercises (Calculadora 1RM)</div>
      </div>
      <img class="annotated-img" src="${imgExercises}" alt="Calculadora de Carga 1RM" />
    </div>

    <table class="dosage-table">
      <thead>
        <tr>
          <th>Objetivo Clínico</th>
          <th>% 1RM</th>
          <th>Dosagem Recomendada</th>
          <th>Indicação Fisioterapêutica</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><span class="pill pill-blue">Isometria Analgésica</span></td>
          <td><strong>65 - 75%</strong></td>
          <td>5 séries × 45 seg sustentado</td>
          <td>Alívio de dor e inibição cortical em tendinopatias agudas</td>
        </tr>
        <tr>
          <td><span class="pill pill-green">Heavy Slow Resistance (HSR)</span></td>
          <td><strong>75 - 85%</strong></td>
          <td>3 a 4 séries × 6 a 8 reps (3s/3s)</td>
          <td>Remodelamento da matriz de colágeno e rigidez tendínea</td>
        </tr>
        <tr>
          <td><span class="pill pill-amber">Hipertrofia & Força Geral</span></td>
          <td><strong>65 - 80%</strong></td>
          <td>3 séries × 8 a 12 repetições</td>
          <td>Ganho de força muscular e estabilização articular</td>
        </tr>
      </tbody>
    </table>

    <div class="whatsapp-box">
      💬 <strong>Exemplo de Mensagem Empática para Enviar no WhatsApp:</strong><br>
      <em>"Olá Carlos! Os exercícios de isometria que fizemos hoje no joelho servem para 'desligar' a dor. Faça 4 séries de 45 segundos antes de caminhar. Uma leve sensação de desconforto (até 3 de 10) é segura e esperada!"</em>
    </div>

    <div class="clinical-banner banner-green">
      📋 <strong>Checklist do Atendimento Perfeito:</strong> 1. Registrar a carga em kg na evolução | 2. Enviar o link do vídeo do exercício para casa | 3. Validar a compreensão do paciente sem termos assustadores.
    </div>

    <div class="footer">
      <div>FisioFlow — Manual Operacional de Atendimento Clínico</div>
      <div>Página 5 de 5</div>
    </div>
  </div>

</body>
</html>
  `;

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true
  });

  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const outputPath = path.resolve(__dirname, '../FisioFlow_Guia_Operacional_MCP_Clinico.pdf');
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
    preferCSSPageSize: true
  });

  await browser.close();
  console.log(`PDFs gerados com sucesso: ${outputPath}`);
}

generatePDF().catch(err => {
  console.error('Erro na geração do PDF:', err);
  process.exit(1);
});
